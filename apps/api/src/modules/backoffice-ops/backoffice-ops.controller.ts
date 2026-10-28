import { Controller, Get, Inject, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  BookingRequestStatus,
  ListingStatus,
  type Prisma,
  TicketStatus,
  withTransaction,
} from '@trionnext/db';
import { assertTransition, type Clock, ErrorCode, eventListingMachine } from '@trionnext/shared';
import { type Request } from 'express';

import { ApiException } from '../../common/api-exception';
import { AuditService } from '../../common/audit';
import {
  AdminAuthGuard,
  type AuthAdmin,
  CurrentAdmin,
  RequireModule,
  RequirePermission,
  requireAccess,
} from '../../common/auth';
import { CLOCK } from '../../common/clock';
import { PrismaService } from '../../infra/prisma.service';
import { SettingsService } from '../settings/settings.service';

/** เลขโทรศัพท์แสดงแค่ 4 ตัวท้าย (PDPA) */
const maskPhone = (p: string | null) => (p ? `•••• ${p.slice(-4)}` : null);
const iso = (d: Date | null | undefined) => d?.toISOString() ?? null;

/** สถานะที่ทีมงานต้องลงมือ (มอบหมายแล้ว → รอตรวจผล) */
const WORKING: BookingRequestStatus[] = [
  'ASSIGNED',
  'IN_PROGRESS',
  'RESULT_SUBMITTED',
];
/** คำขอที่ชำระแล้วและยังต้องกดในวันเปิดขาย (ใช้ใน planner) */
const PLANNABLE: BookingRequestStatus[] = ['CONFIRMED', ...WORKING];
/** คำขอที่ยังนับเป็นความต้องการของงาน (ไม่รวมร่าง/หมดเวลา/ยกเลิก/ปฏิเสธ) */
const NOT_DEMAND: BookingRequestStatus[] = ['DRAFT', 'EXPIRED', 'CANCELLED', 'REJECTED'];

const REQUEST_STATUSES = Object.values(BookingRequestStatus);
const LISTING_STATUSES = Object.values(ListingStatus);
const TICKET_STATUSES = Object.values(TicketStatus);
const REVIEW_STATUSES = ['PENDING', 'APPROVED', 'RETURNED'] as const;

const pick = <T extends string>(all: readonly T[], v: string | undefined): T | undefined =>
  v && (all as readonly string[]).includes(v) ? (v as T) : undefined;

const preferenceInclude = {
  showtime: { select: { id: true, label: true, startsAt: true } },
  zone: { select: { id: true, name: true, faceValueSatang: true } },
} satisfies Prisma.BookingPreferenceInclude;

type PreferenceRow = Prisma.BookingPreferenceGetPayload<{ include: typeof preferenceInclude }>;

const mapPreference = (p: PreferenceRow) => ({
  rank: p.rank,
  showtime: p.showtime
    ? { id: p.showtime.id, label: p.showtime.label, startsAt: p.showtime.startsAt.toISOString() }
    : null,
  zone: p.zone
    ? { id: p.zone.id, name: p.zone.name, faceValueSatang: p.zone.faceValueSatang }
    : null,
  quantity: p.quantity,
  maxPricePerTicketSatang: p.maxPricePerTicketSatang,
  seatsTogether: p.seatsTogether,
  allowPartial: p.allowPartial,
  minQuantity: p.minQuantity,
  note: p.note,
});

/** ชื่องานของคำขอ: Curated ใช้ชื่องาน, Custom ใช้ชื่อที่ลูกค้ากรอก */
const customTitle = (info: Prisma.JsonValue | null): string | null =>
  info && typeof info === 'object' && !Array.isArray(info) && typeof info.title === 'string'
    ? info.title
    : null;

/**
 * หลังบ้าน: งานกดบัตร (คำขอ, planner, console, ตรวจผล, บัญชีที่ใช้กด, ส่งมอบ, บัตร, งาน, แพลตฟอร์ม) — อ่านอย่างเดียว
 * ยกเว้นเปลี่ยนสถานะงาน: ประกาศล่วงหน้า / เปิดรับฝากกด (ลง Audit log) — แก้ไขงาน/capacity/ยกเลิก อยู่ใน Prompt 04
 * ทุก endpoint ต้องมี @RequirePermission(...) — guard ตรวจสิทธิ์จาก DB ทุก request; ขอบเขตแบบจำกัด (เช่น Agent เห็นเฉพาะงานที่ได้รับมอบหมาย) กรองใน query
 * ห้ามคืน credential/secret ใดๆ (loginEnc, secretEnc ของ BookingAccount / CustomerCredential) — select เฉพาะ field ที่แสดงได้เสมอ
 */
@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(AdminAuthGuard)
@Controller('admin')
export class BackofficeOpsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly audit: AuditService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  private async adminNames(ids: (string | null | undefined)[]) {
    const unique = [...new Set(ids.filter((x): x is string => !!x))];
    if (unique.length === 0) return new Map<string, string>();
    const rows = await this.prisma.db.adminUser.findMany({
      where: { id: { in: unique } },
      select: { id: true, name: true },
    });
    return new Map(rows.map((r) => [r.id, r.name]));
  }

  // ───────── คำขอฝากกด ─────────
  @Get('requests')
  @RequireModule('requests')
  @RequirePermission('requests')
  async requests(
    @CurrentAdmin() admin: AuthAdmin,
    @Query('status') statusQ?: string,
    @Query('listingId') listingId?: string,
    @Query('q') q?: string,
  ) {
    const access = requireAccess(admin, 'requests');
    const assignedOnly = access.level === 'limited' && access.scope === 'ASSIGNED_ONLY';
    const scope: Prisma.BookingRequestWhereInput = assignedOnly
      ? { assignedAgentId: admin.id }
      : {};
    const status = pick(REQUEST_STATUSES, statusQ);
    const where: Prisma.BookingRequestWhereInput = {
      ...scope,
      ...(status ? { status } : {}),
      ...(listingId ? { listingId } : {}),
      ...(q
        ? {
            OR: [
              { requestNo: { contains: q, mode: 'insensitive' } },
              { user: { displayName: { contains: q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const [rows, byStatus, byListing] = await Promise.all([
      this.prisma.db.bookingRequest.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: {
          id: true,
          requestNo: true,
          status: true,
          category: true,
          bookingMethod: true,
          deliveryMethod: true,
          maxTicketSatang: true,
          queuePosition: true,
          customEventInfo: true,
          createdAt: true,
          user: { select: { id: true, displayName: true } },
          listing: { select: { id: true, title: true, onSaleAt: true } },
          assignedAgent: { select: { id: true, name: true } },
          _count: { select: { preferences: true, messages: true } },
        },
      }),
      this.prisma.db.bookingRequest.groupBy({
        by: ['status'],
        where: { ...scope, ...(listingId ? { listingId } : {}) },
        _count: { _all: true },
      }),
      this.prisma.db.bookingRequest.groupBy({
        by: ['listingId'],
        where: scope,
        _count: { _all: true },
      }),
    ]);
    const listingIds = byListing.map((l) => l.listingId).filter((x): x is string => !!x);
    const listings = await this.prisma.db.eventListing.findMany({
      where: { id: { in: listingIds } },
      select: { id: true, title: true, onSaleAt: true },
      orderBy: { onSaleAt: 'asc' },
    });
    const listingCount = new Map(byListing.map((l) => [l.listingId, l._count._all]));
    const counts = Object.fromEntries(byStatus.map((s) => [s.status, s._count._all]));
    const sum = (ss: BookingRequestStatus[]) => ss.reduce((a, s) => a + (counts[s] ?? 0), 0);
    return {
      scope: assignedOnly ? 'ASSIGNED_ONLY' : 'ALL',
      stats: {
        total: byStatus.reduce((a, s) => a + s._count._all, 0),
        byStatus: counts,
        waitingAssign: counts.CONFIRMED ?? 0,
        working: sum(WORKING),
        secured: sum(['SECURED', 'DELIVERED', 'COMPLETED']),
        failed: sum(['FAILED', 'REFUNDED', 'DISPUTED']),
        quotePending: counts.QUOTE_PENDING ?? 0,
      },
      listings: listings.map((l) => ({
        id: l.id,
        title: l.title,
        onSaleAt: l.onSaleAt.toISOString(),
        count: listingCount.get(l.id) ?? 0,
      })),
      customCount: listingCount.get(null) ?? 0,
      data: rows.map((r) => ({
        id: r.id,
        requestNo: r.requestNo,
        status: r.status,
        category: r.category,
        bookingMethod: r.bookingMethod,
        deliveryMethod: r.deliveryMethod,
        maxTicketSatang: r.maxTicketSatang,
        queuePosition: r.queuePosition,
        customer: { id: r.user.id, displayName: r.user.displayName },
        listing: r.listing
          ? { id: r.listing.id, title: r.listing.title, onSaleAt: r.listing.onSaleAt.toISOString() }
          : null,
        customTitle: r.listing ? null : customTitle(r.customEventInfo),
        preferencesCount: r._count.preferences,
        messagesCount: r._count.messages,
        assignedAgent: r.assignedAgent,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }

  @Get('requests/:id')
  @RequireModule('requests')
  @RequirePermission('requests')
  async request(@CurrentAdmin() admin: AuthAdmin, @Param('id') id: string) {
    const access = requireAccess(admin, 'requests');
    const assignedOnly = access.level === 'limited' && access.scope === 'ASSIGNED_ONLY';
    const r = await this.prisma.db.bookingRequest.findFirst({
      where: { id, ...(assignedOnly ? { assignedAgentId: admin.id } : {}) },
      select: {
        id: true,
        requestNo: true,
        status: true,
        category: true,
        customEventInfo: true,
        bookingMethod: true,
        deliveryMethod: true,
        maxTicketSatang: true,
        feePercent: true,
        estFeeSatang: true,
        quoteNote: true,
        quotedById: true,
        refundTo: true,
        attendeeNames: true,
        queuePosition: true,
        securedAt: true,
        deliveredAt: true,
        completedAt: true,
        createdAt: true,
        updatedAt: true,
        user: { select: { id: true, displayName: true, email: true, phone: true } },
        listing: {
          select: {
            id: true,
            title: true,
            onSaleAt: true,
            requestCloseAt: true,
            sourceUrl: true,
            platform: { select: { name: true } },
          },
        },
        assignedAgent: { select: { id: true, name: true } },
        bookingAccount: { select: { id: true, label: true } },
        // credential: เฉพาะช่วงเวลา/สถานะ — ห้าม select loginEnc/secretEnc
        credential: {
          select: { revealFrom: true, revealUntil: true, purgeAt: true, purgedAt: true },
        },
        preferences: { orderBy: { rank: 'asc' }, include: preferenceInclude },
        messages: {
          orderBy: { createdAt: 'asc' },
          take: 100,
          select: {
            id: true,
            senderType: true,
            senderId: true,
            body: true,
            attachmentKeys: true,
            createdAt: true,
          },
        },
        attempts: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            agentId: true,
            outcome: true,
            matchedRank: true,
            showtimeLabel: true,
            zoneLabel: true,
            seatsInfo: true,
            quantity: true,
            ticketPriceSatang: true,
            platformFeeSatang: true,
            platformOrderRef: true,
            evidenceKeys: true,
            reviewStatus: true,
            reviewedById: true,
            reviewNote: true,
            createdAt: true,
            reviewedAt: true,
          },
        },
        orders: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            orderNo: true,
            purpose: true,
            status: true,
            totalSatang: true,
            paidAt: true,
            createdAt: true,
          },
        },
        tickets: {
          select: { id: true, zoneLabel: true, seatLabel: true, status: true, deliveredAt: true },
        },
      },
    });
    if (!r) throw new ApiException(ErrorCode.NOT_FOUND);

    const names = await this.adminNames([
      ...r.attempts.flatMap((a) => [a.agentId, a.reviewedById]),
      ...r.messages.filter((m) => m.senderType === 'ADMIN').map((m) => m.senderId),
      r.quotedById,
    ]);

    const timeline: {
      at: string;
      label: string;
      tone: 'neutral' | 'primary' | 'success' | 'danger';
    }[] = [{ at: r.createdAt.toISOString(), label: 'ลูกค้าสร้างคำขอ', tone: 'neutral' }];
    for (const o of r.orders) {
      if (o.paidAt)
        timeline.push({
          at: o.paidAt.toISOString(),
          label: `ชำระเงิน ${o.orderNo}`,
          tone: 'primary',
        });
    }
    for (const a of r.attempts) {
      const outcome =
        a.outcome === 'SECURED_RANK'
          ? `กดได้ตามเงื่อนไขที่ ${a.matchedRank ?? '–'}`
          : 'กดไม่สำเร็จ';
      timeline.push({
        at: a.createdAt.toISOString(),
        label: `${names.get(a.agentId) ?? 'ทีมงาน'} บันทึกผล: ${outcome}`,
        tone: a.outcome === 'FAILED' ? 'danger' : 'primary',
      });
      if (a.reviewedAt)
        timeline.push({
          at: a.reviewedAt.toISOString(),
          label: `${names.get(a.reviewedById ?? '') ?? 'Supervisor'} ${a.reviewStatus === 'APPROVED' ? 'ตรวจผ่าน' : 'ตีกลับ'}`,
          tone: a.reviewStatus === 'APPROVED' ? 'success' : 'danger',
        });
    }
    if (r.securedAt)
      timeline.push({ at: r.securedAt.toISOString(), label: 'ได้บัตรแล้ว', tone: 'success' });
    if (r.deliveredAt)
      timeline.push({ at: r.deliveredAt.toISOString(), label: 'ส่งมอบบัตรแล้ว', tone: 'success' });
    if (r.completedAt)
      timeline.push({
        at: r.completedAt.toISOString(),
        label: 'ลูกค้ายืนยัน / ปิดงาน',
        tone: 'success',
      });
    timeline.sort((a, b) => a.at.localeCompare(b.at));

    return {
      scope: assignedOnly ? 'ASSIGNED_ONLY' : 'ALL',
      id: r.id,
      requestNo: r.requestNo,
      status: r.status,
      category: r.category,
      customEvent: r.listing ? null : r.customEventInfo,
      bookingMethod: r.bookingMethod,
      deliveryMethod: r.deliveryMethod,
      maxTicketSatang: r.maxTicketSatang,
      feePercent: r.feePercent,
      estFeeSatang: r.estFeeSatang,
      quoteNote: r.quoteNote,
      quotedBy: r.quotedById ? (names.get(r.quotedById) ?? null) : null,
      refundTo: r.refundTo,
      attendeeCount: r.attendeeNames.length,
      queuePosition: r.queuePosition,
      securedAt: iso(r.securedAt),
      deliveredAt: iso(r.deliveredAt),
      completedAt: iso(r.completedAt),
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      customer: {
        id: r.user.id,
        displayName: r.user.displayName,
        // Agent ไม่ต้องเห็นช่องทางติดต่อของลูกค้า (คุยผ่านแชตในคำขอ)
        email: assignedOnly ? null : r.user.email,
        phone: assignedOnly ? null : maskPhone(r.user.phone),
      },
      listing: r.listing
        ? {
            id: r.listing.id,
            title: r.listing.title,
            onSaleAt: r.listing.onSaleAt.toISOString(),
            requestCloseAt: r.listing.requestCloseAt.toISOString(),
            sourceUrl: r.listing.sourceUrl,
            platform: r.listing.platform.name,
          }
        : null,
      assignedAgent: r.assignedAgent,
      bookingAccount: r.bookingAccount,
      credential: r.credential
        ? {
            revealFrom: r.credential.revealFrom.toISOString(),
            revealUntil: r.credential.revealUntil.toISOString(),
            purgeAt: r.credential.purgeAt.toISOString(),
            purgedAt: iso(r.credential.purgedAt),
          }
        : null,
      preferences: r.preferences.map(mapPreference),
      messages: r.messages.map((m) => ({
        id: m.id,
        senderType: m.senderType,
        senderName:
          m.senderType === 'USER'
            ? r.user.displayName
            : m.senderType === 'ADMIN'
              ? (names.get(m.senderId ?? '') ?? 'ทีมงาน')
              : 'ระบบ',
        body: m.body,
        attachmentCount: m.attachmentKeys.length,
        createdAt: m.createdAt.toISOString(),
      })),
      attempts: r.attempts.map((a) => ({
        id: a.id,
        agentName: names.get(a.agentId) ?? null,
        outcome: a.outcome,
        matchedRank: a.matchedRank,
        showtimeLabel: a.showtimeLabel,
        zoneLabel: a.zoneLabel,
        seatsInfo: a.seatsInfo,
        quantity: a.quantity,
        ticketPriceSatang: a.ticketPriceSatang,
        platformFeeSatang: a.platformFeeSatang,
        platformOrderRef: a.platformOrderRef,
        evidenceCount: a.evidenceKeys.length,
        reviewStatus: a.reviewStatus,
        reviewerName: a.reviewedById ? (names.get(a.reviewedById) ?? null) : null,
        reviewNote: a.reviewNote,
        createdAt: a.createdAt.toISOString(),
        reviewedAt: iso(a.reviewedAt),
      })),
      orders: r.orders.map((o) => ({
        id: o.id,
        orderNo: o.orderNo,
        purpose: o.purpose,
        status: o.status,
        totalSatang: o.totalSatang,
        paidAt: iso(o.paidAt),
        createdAt: o.createdAt.toISOString(),
      })),
      tickets: r.tickets.map((t) => ({ ...t, deliveredAt: iso(t.deliveredAt) })),
      timeline,
    };
  }

  // ───────── On-sale Planner ─────────
  @Get('onsale')
  @RequireModule('onsale')
  @RequirePermission('planner')
  async onsale() {
    const [listings, agents, maxPerAgent, leadHours] = await Promise.all([
      this.prisma.db.eventListing.findMany({
        where: { deletedAt: null, status: { notIn: ['DRAFT', 'CANCELLED'] } },
        orderBy: { onSaleAt: 'asc' },
        take: 100,
        select: {
          id: true,
          title: true,
          status: true,
          onSaleAt: true,
          requestCloseAt: true,
          capacity: true,
          confirmedCount: true,
          platformLimitPerAccount: true,
          platform: {
            select: {
              id: true,
              name: true,
              bookingAccounts: {
                select: { id: true, isActive: true, maxRequestsPerOnSale: true },
              },
            },
          },
          requests: {
            where: { status: { notIn: NOT_DEMAND } },
            select: {
              status: true,
              assignedAgentId: true,
              bookingMethod: true,
              bookingAccountId: true,
              credential: { select: { purgedAt: true } },
            },
          },
        },
      }),
      // ทีมงานที่มอบหมายงานกดบัตรได้ = ADMIN ทุกคน (เดิม role AGENT — รวมเป็น ADMIN 2026-10-24)
      this.prisma.db.adminUser.findMany({
        where: { isActive: true, roles: { has: 'ADMIN' } },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      this.settings.get('agent.maxRequestsPerAgent'),
      this.settings.get('agent.assignLeadHours'),
    ]);
    const workingByAgent = await this.prisma.db.bookingRequest.groupBy({
      by: ['assignedAgentId'],
      where: { status: { in: WORKING }, assignedAgentId: { not: null } },
      _count: { _all: true },
    });
    const agentLoad = new Map(workingByAgent.map((a) => [a.assignedAgentId, a._count._all]));
    const names = await this.adminNames(
      listings.flatMap((l) => l.requests.map((r) => r.assignedAgentId)),
    );

    const data = listings.map((l) => {
      const plannable = l.requests.filter((r) => PLANNABLE.includes(r.status));
      const waitingAssign = plannable.filter((r) => !r.assignedAgentId).length;
      const assigned = plannable.filter((r) => !!r.assignedAgentId).length;
      const perAgent = new Map<string, number>();
      for (const r of plannable)
        if (r.assignedAgentId)
          perAgent.set(r.assignedAgentId, (perAgent.get(r.assignedAgentId) ?? 0) + 1);
      const company = plannable.filter((r) => r.bookingMethod === 'COMPANY_ACCOUNT');
      const customer = plannable.filter((r) => r.bookingMethod === 'CUSTOMER_ACCOUNT');
      const activeAccounts = l.platform.bookingAccounts.filter((a) => a.isActive);
      return {
        id: l.id,
        title: l.title,
        status: l.status,
        onSaleAt: l.onSaleAt.toISOString(),
        requestCloseAt: l.requestCloseAt.toISOString(),
        assignBy: new Date(l.onSaleAt.getTime() - leadHours * 3_600_000).toISOString(),
        capacity: l.capacity,
        confirmedCount: l.confirmedCount,
        platform: { id: l.platform.id, name: l.platform.name },
        requests: {
          plannable: plannable.length,
          waitingAssign,
          assigned,
          secured: l.requests.filter((r) =>
            ['SECURED', 'DELIVERED', 'COMPLETED'].includes(r.status),
          ).length,
          failed: l.requests.filter((r) => ['FAILED', 'REFUNDED'].includes(r.status)).length,
        },
        agents: [...perAgent].map(([id, count]) => ({ id, name: names.get(id) ?? id, count })),
        readiness: {
          companyAccountRequests: company.length,
          companyAccountLinked: company.filter((r) => !!r.bookingAccountId).length,
          accountsActive: activeAccounts.length,
          accountsTotal: l.platform.bookingAccounts.length,
          accountSlots: activeAccounts.reduce((a, b) => a + b.maxRequestsPerOnSale, 0),
          customerAccountRequests: customer.length,
          credentialsReady: customer.filter((r) => r.credential && !r.credential.purgedAt).length,
          physicalRequests: plannable.filter((r) => r.bookingMethod === 'PHYSICAL').length,
        },
      };
    });
    return {
      settings: { maxRequestsPerAgent: maxPerAgent, assignLeadHours: leadHours },
      stats: {
        listings: data.length,
        waitingAssign: data.reduce((a, l) => a + l.requests.waitingAssign, 0),
        assigned: data.reduce((a, l) => a + l.requests.assigned, 0),
        agents: agents.length,
      },
      agents: agents.map((a) => ({ id: a.id, name: a.name, working: agentLoad.get(a.id) ?? 0 })),
      data,
    };
  }

  // ───────── Agent Console ─────────
  @Get('agent-console')
  @RequireModule('agent-console')
  @RequirePermission('agentConsole')
  async agentConsole(@CurrentAdmin() admin: AuthAdmin, @Query('view') view?: string) {
    const access = requireAccess(admin, 'agentConsole');
    const assignedOnly = access.level === 'limited';
    const all = view === 'all';
    const where: Prisma.BookingRequestWhereInput = {
      assignedAgentId: assignedOnly ? admin.id : { not: null },
      ...(all ? {} : { status: { in: WORKING } }),
    };
    const [rows, byStatus] = await Promise.all([
      this.prisma.db.bookingRequest.findMany({
        where,
        orderBy: [{ queuePosition: 'asc' }, { createdAt: 'asc' }],
        take: 100,
        select: {
          id: true,
          requestNo: true,
          status: true,
          bookingMethod: true,
          deliveryMethod: true,
          maxTicketSatang: true,
          queuePosition: true,
          attendeeNames: true,
          customEventInfo: true,
          user: { select: { displayName: true } },
          assignedAgent: { select: { id: true, name: true } },
          bookingAccount: { select: { label: true } },
          // เฉพาะช่วงเวลาเปิดดู — ห้าม select loginEnc/secretEnc
          credential: { select: { revealFrom: true, revealUntil: true, purgedAt: true } },
          listing: {
            select: {
              id: true,
              title: true,
              onSaleAt: true,
              sourceUrl: true,
              platformLimitPerAccount: true,
              platform: { select: { name: true } },
            },
          },
          preferences: { orderBy: { rank: 'asc' }, include: preferenceInclude },
          attempts: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { outcome: true, matchedRank: true, reviewStatus: true, createdAt: true },
          },
        },
      }),
      this.prisma.db.bookingRequest.groupBy({
        by: ['status'],
        where: { assignedAgentId: assignedOnly ? admin.id : { not: null } },
        _count: { _all: true },
      }),
    ]);
    const counts = Object.fromEntries(byStatus.map((s) => [s.status, s._count._all]));
    const groups = new Map<
      string,
      {
        listing: {
          id: string | null;
          title: string;
          onSaleAt: string | null;
          sourceUrl: string | null;
          platform: string | null;
          platformLimitPerAccount: number | null;
        };
        requests: unknown[];
      }
    >();
    for (const r of rows) {
      const key = r.listing?.id ?? 'custom';
      if (!groups.has(key))
        groups.set(key, {
          listing: r.listing
            ? {
                id: r.listing.id,
                title: r.listing.title,
                onSaleAt: r.listing.onSaleAt.toISOString(),
                sourceUrl: r.listing.sourceUrl,
                platform: r.listing.platform.name,
                platformLimitPerAccount: r.listing.platformLimitPerAccount,
              }
            : {
                id: null,
                title: 'คำขอ Custom',
                onSaleAt: null,
                sourceUrl: null,
                platform: null,
                platformLimitPerAccount: null,
              },
          requests: [],
        });
      const last = r.attempts[0];
      groups.get(key)!.requests.push({
        id: r.id,
        requestNo: r.requestNo,
        status: r.status,
        customTitle: r.listing ? null : customTitle(r.customEventInfo),
        customerName: r.user.displayName,
        bookingMethod: r.bookingMethod,
        deliveryMethod: r.deliveryMethod,
        maxTicketSatang: r.maxTicketSatang,
        queuePosition: r.queuePosition,
        attendeeCount: r.attendeeNames.length,
        agent: r.assignedAgent,
        bookingAccount: r.bookingAccount?.label ?? null,
        credential: r.credential
          ? {
              revealFrom: r.credential.revealFrom.toISOString(),
              revealUntil: r.credential.revealUntil.toISOString(),
              purged: r.credential.purgedAt != null,
            }
          : null,
        preferences: r.preferences.map(mapPreference),
        lastAttempt: last
          ? {
              outcome: last.outcome,
              matchedRank: last.matchedRank,
              reviewStatus: last.reviewStatus,
              createdAt: last.createdAt.toISOString(),
            }
          : null,
      });
    }
    const data = [...groups.values()].sort((a, b) =>
      (a.listing.onSaleAt ?? '9').localeCompare(b.listing.onSaleAt ?? '9'),
    );
    return {
      scope: assignedOnly ? 'ASSIGNED_ONLY' : 'ALL',
      view: all ? 'all' : 'active',
      stats: {
        working: WORKING.reduce((a, s) => a + (counts[s] ?? 0), 0),
        assigned: counts.ASSIGNED ?? 0,
        resultSubmitted: counts.RESULT_SUBMITTED ?? 0,
        total: byStatus.reduce((a, s) => a + s._count._all, 0),
      },
      data,
    };
  }

  // ───────── ตรวจผลการกดบัตร ─────────
  @Get('result-review')
  @RequireModule('result-review')
  @RequirePermission('resultReview')
  async resultReview(@CurrentAdmin() admin: AuthAdmin, @Query('status') statusQ?: string) {
    const status = statusQ === 'ALL' ? undefined : (pick(REVIEW_STATUSES, statusQ) ?? 'PENDING');
    const [rows, byStatus] = await Promise.all([
      this.prisma.db.bookingAttempt.findMany({
        where: status ? { reviewStatus: status } : {},
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: {
          id: true,
          agentId: true,
          outcome: true,
          matchedRank: true,
          showtimeLabel: true,
          zoneLabel: true,
          seatsInfo: true,
          quantity: true,
          ticketPriceSatang: true,
          platformFeeSatang: true,
          platformOrderRef: true,
          evidenceKeys: true,
          reviewStatus: true,
          reviewedById: true,
          reviewNote: true,
          createdAt: true,
          reviewedAt: true,
          request: {
            select: {
              id: true,
              requestNo: true,
              status: true,
              maxTicketSatang: true,
              listing: { select: { title: true } },
              customEventInfo: true,
              preferences: {
                select: { rank: true, quantity: true, maxPricePerTicketSatang: true },
              },
            },
          },
        },
      }),
      this.prisma.db.bookingAttempt.groupBy({ by: ['reviewStatus'], _count: { _all: true } }),
    ]);
    const names = await this.adminNames(rows.flatMap((a) => [a.agentId, a.reviewedById]));
    const counts = Object.fromEntries(byStatus.map((s) => [s.reviewStatus, s._count._all]));
    return {
      filter: status ?? 'ALL',
      stats: {
        pending: counts.PENDING ?? 0,
        approved: counts.APPROVED ?? 0,
        returned: counts.RETURNED ?? 0,
        total: byStatus.reduce((a, s) => a + s._count._all, 0),
      },
      data: rows.map((a) => {
        const pref = a.request.preferences.find((p) => p.rank === a.matchedRank) ?? null;
        const actualTotal =
          a.ticketPriceSatang != null && a.quantity != null
            ? a.ticketPriceSatang * a.quantity + (a.platformFeeSatang ?? 0)
            : null;
        return {
          id: a.id,
          request: {
            id: a.request.id,
            requestNo: a.request.requestNo,
            status: a.request.status,
            title:
              a.request.listing?.title ?? customTitle(a.request.customEventInfo) ?? 'คำขอ Custom',
            maxTicketSatang: a.request.maxTicketSatang,
          },
          agent: { id: a.agentId, name: names.get(a.agentId) ?? null },
          /** ผู้ตรวจต้องไม่ใช่คนบันทึกผล (maker ≠ checker) */
          isOwnWork: a.agentId === admin.id,
          outcome: a.outcome,
          matchedRank: a.matchedRank,
          showtimeLabel: a.showtimeLabel,
          zoneLabel: a.zoneLabel,
          seatsInfo: a.seatsInfo,
          quantity: a.quantity,
          ticketPriceSatang: a.ticketPriceSatang,
          platformFeeSatang: a.platformFeeSatang,
          platformOrderRef: a.platformOrderRef,
          maxPricePerTicketSatang: pref?.maxPricePerTicketSatang ?? null,
          actualTotalSatang: actualTotal,
          withinMax:
            pref && a.ticketPriceSatang != null
              ? a.ticketPriceSatang <= pref.maxPricePerTicketSatang
              : null,
          evidenceCount: a.evidenceKeys.length,
          reviewStatus: a.reviewStatus,
          reviewer: a.reviewedById ? (names.get(a.reviewedById) ?? null) : null,
          reviewNote: a.reviewNote,
          createdAt: a.createdAt.toISOString(),
          reviewedAt: iso(a.reviewedAt),
        };
      }),
    };
  }

  // ───────── บัญชีที่ใช้กด (ไม่มี secret ใน response ทุกกรณี) ─────────
  @Get('booking-accounts')
  @RequireModule('booking-accounts')
  @RequirePermission('bookingAccounts')
  async bookingAccounts(@CurrentAdmin() admin: AuthAdmin) {
    const access = requireAccess(admin, 'bookingAccounts');
    // Agent (VIA_CONSOLE): เห็นเฉพาะบัญชีที่ผูกกับงานที่ตัวเองได้รับมอบหมาย
    const viaConsole = access.level === 'limited' && access.scope === 'VIA_CONSOLE';
    const rows = await this.prisma.db.bookingAccount.findMany({
      where: viaConsole ? { requests: { some: { assignedAgentId: admin.id } } } : {},
      orderBy: [{ platformId: 'asc' }, { label: 'asc' }],
      take: 100,
      // select แบบระบุ field — ห้ามใช้ include/คืนทั้งแถว เพราะมี loginEnc/secretEnc
      select: {
        id: true,
        label: true,
        ownerNote: true,
        maxRequestsPerOnSale: true,
        isActive: true,
        platform: { select: { id: true, name: true } },
        _count: { select: { requests: true } },
      },
    });
    const working = await this.prisma.db.bookingRequest.groupBy({
      by: ['bookingAccountId'],
      where: {
        bookingAccountId: { in: rows.map((r) => r.id) },
        status: { in: WORKING },
        ...(viaConsole ? { assignedAgentId: admin.id } : {}),
      },
      _count: { _all: true },
    });
    const workingMap = new Map(working.map((w) => [w.bookingAccountId, w._count._all]));
    return {
      scope: viaConsole ? 'VIA_CONSOLE' : 'ALL',
      stats: {
        total: rows.length,
        active: rows.filter((r) => r.isActive).length,
        platforms: new Set(rows.map((r) => r.platform.id)).size,
        working: working.reduce((a, w) => a + w._count._all, 0),
      },
      data: rows.map((r) => ({
        id: r.id,
        label: r.label,
        platform: r.platform,
        ownerNote: viaConsole ? null : r.ownerNote,
        maxRequestsPerOnSale: r.maxRequestsPerOnSale,
        isActive: r.isActive,
        credentialStored: true,
        jobsTotal: r._count.requests,
        jobsWorking: workingMap.get(r.id) ?? 0,
      })),
    };
  }

  // ───────── ส่งมอบบัตร ─────────
  @Get('deliveries')
  @RequireModule('deliveries')
  @RequirePermission('deliveries')
  async deliveries(@Query('status') statusQ?: string) {
    const DELIVERY: BookingRequestStatus[] = ['SECURED', 'DELIVERED', 'COMPLETED', 'DISPUTED'];
    const status = pick(DELIVERY, statusQ);
    const [rows, byStatus] = await Promise.all([
      this.prisma.db.bookingRequest.findMany({
        where: { status: status ? status : { in: DELIVERY } },
        orderBy: [{ securedAt: 'desc' }, { createdAt: 'desc' }],
        take: 100,
        select: {
          id: true,
          requestNo: true,
          status: true,
          deliveryMethod: true,
          securedAt: true,
          deliveredAt: true,
          completedAt: true,
          customEventInfo: true,
          user: { select: { displayName: true } },
          listing: { select: { title: true } },
          assignedAgent: { select: { name: true } },
          tickets: {
            select: {
              id: true,
              zoneLabel: true,
              seatLabel: true,
              status: true,
              deliveryMethod: true,
              deliveryRef: true,
              fileKey: true,
              deliveredAt: true,
              showtime: { select: { label: true, startsAt: true } },
            },
          },
        },
      }),
      this.prisma.db.bookingRequest.groupBy({
        by: ['status'],
        where: { status: { in: DELIVERY } },
        _count: { _all: true },
      }),
    ]);
    const counts = Object.fromEntries(byStatus.map((s) => [s.status, s._count._all]));
    return {
      filter: status ?? '',
      stats: {
        pending: counts.SECURED ?? 0,
        delivered: counts.DELIVERED ?? 0,
        completed: counts.COMPLETED ?? 0,
        disputed: counts.DISPUTED ?? 0,
      },
      data: rows.map((r) => {
        const showtime = r.tickets.find((t) => t.showtime)?.showtime ?? null;
        return {
          id: r.id,
          requestNo: r.requestNo,
          status: r.status,
          title: r.listing?.title ?? customTitle(r.customEventInfo) ?? 'คำขอ Custom',
          showtime: showtime
            ? { label: showtime.label, startsAt: showtime.startsAt.toISOString() }
            : null,
          customerName: r.user.displayName,
          agentName: r.assignedAgent?.name ?? null,
          deliveryMethod: r.deliveryMethod,
          securedAt: iso(r.securedAt),
          deliveredAt: iso(r.deliveredAt),
          completedAt: iso(r.completedAt),
          tickets: r.tickets.map((t) => ({
            id: t.id,
            zoneLabel: t.zoneLabel,
            seatLabel: t.seatLabel,
            status: t.status,
            deliveryMethod: t.deliveryMethod,
            deliveryRef: t.deliveryRef,
            // file key เป็น path ใน private bucket — บอกแค่ว่ามีไฟล์
            hasFile: t.fileKey != null,
            deliveredAt: iso(t.deliveredAt),
          })),
        };
      }),
    };
  }

  // ───────── บัตรทั้งหมด ─────────
  @Get('tickets')
  @RequireModule('tickets')
  @RequirePermission('tickets')
  async tickets(@Query('status') statusQ?: string) {
    const status = pick(TICKET_STATUSES, statusQ);
    const [rows, byStatus] = await Promise.all([
      this.prisma.db.ticket.findMany({
        where: status ? { status } : {},
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: {
          id: true,
          zoneLabel: true,
          seatLabel: true,
          faceValueSatang: true,
          deliveryMethod: true,
          deliveryRef: true,
          fileKey: true,
          status: true,
          deliveredAt: true,
          createdAt: true,
          owner: { select: { id: true, displayName: true } },
          showtime: { select: { label: true, startsAt: true } },
          request: {
            select: {
              id: true,
              requestNo: true,
              customEventInfo: true,
              listing: { select: { id: true, title: true } },
            },
          },
        },
      }),
      this.prisma.db.ticket.groupBy({ by: ['status'], _count: { _all: true } }),
    ]);
    const counts = Object.fromEntries(byStatus.map((s) => [s.status, s._count._all]));
    return {
      filter: status ?? '',
      stats: {
        total: byStatus.reduce((a, s) => a + s._count._all, 0),
        byStatus: counts,
      },
      data: rows.map((t) => ({
        id: t.id,
        event: t.request.listing?.title ?? customTitle(t.request.customEventInfo) ?? 'คำขอ Custom',
        listingId: t.request.listing?.id ?? null,
        request: { id: t.request.id, requestNo: t.request.requestNo },
        showtime: t.showtime
          ? { label: t.showtime.label, startsAt: t.showtime.startsAt.toISOString() }
          : null,
        zoneLabel: t.zoneLabel,
        seatLabel: t.seatLabel,
        faceValueSatang: t.faceValueSatang,
        owner: t.owner,
        status: t.status,
        deliveryMethod: t.deliveryMethod,
        deliveryRef: t.deliveryRef,
        hasFile: t.fileKey != null,
        deliveredAt: iso(t.deliveredAt),
        createdAt: t.createdAt.toISOString(),
      })),
    };
  }

  // ───────── งาน (Listings) ─────────
  @Get('events')
  @RequireModule('events')
  @RequirePermission('listings')
  async events(@Query('status') statusQ?: string) {
    const status = pick(LISTING_STATUSES, statusQ);
    const [rows, byStatus] = await Promise.all([
      this.prisma.db.eventListing.findMany({
        where: { deletedAt: null, ...(status ? { status } : {}) },
        orderBy: { onSaleAt: 'desc' },
        take: 100,
        select: {
          id: true,
          slug: true,
          kind: true,
          title: true,
          eventType: true,
          venueName: true,
          province: true,
          status: true,
          onSaleAt: true,
          requestCloseAt: true,
          capacity: true,
          confirmedCount: true,
          feePercent: true,
          platform: { select: { id: true, name: true } },
          zones: { select: { faceValueSatang: true } },
          showtimes: { select: { startsAt: true }, orderBy: { startsAt: 'asc' } },
          _count: { select: { requests: true } },
        },
      }),
      this.prisma.db.eventListing.groupBy({
        by: ['status'],
        where: { deletedAt: null },
        _count: { _all: true },
      }),
    ]);
    const counts = Object.fromEntries(byStatus.map((s) => [s.status, s._count._all]));
    const now = this.clock.now();
    const defaultFee = await this.settings.get('agent.feePercent');
    return {
      filter: status ?? '',
      stats: {
        total: byStatus.reduce((a, s) => a + s._count._all, 0),
        byStatus: counts,
        upcomingOnSale: rows.filter((r) => r.onSaleAt > now).length,
      },
      data: rows.map((l) => {
        const faces = l.zones.map((z) => z.faceValueSatang);
        return {
          id: l.id,
          slug: l.slug,
          kind: l.kind,
          title: l.title,
          eventType: l.eventType,
          venue: `${l.venueName}, ${l.province}`,
          status: l.status,
          platform: l.platform,
          onSaleAt: l.onSaleAt.toISOString(),
          requestCloseAt: l.requestCloseAt.toISOString(),
          firstShowAt: iso(l.showtimes[0]?.startsAt),
          capacity: l.capacity,
          confirmedCount: l.confirmedCount,
          remaining: Math.max(0, l.capacity - l.confirmedCount),
          feePercent: l.feePercent ?? defaultFee,
          showtimesCount: l.showtimes.length,
          zonesCount: l.zones.length,
          minFaceSatang: faces.length ? Math.min(...faces) : null,
          maxFaceSatang: faces.length ? Math.max(...faces) : null,
          requestsCount: l._count.requests,
        };
      }),
    };
  }

  @Get('events/:id')
  @RequireModule('events')
  @RequirePermission('listings')
  async event(@Param('id') id: string) {
    const l = await this.prisma.db.eventListing.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        slug: true,
        kind: true,
        title: true,
        titleEn: true,
        eventType: true,
        artists: true,
        venueName: true,
        province: true,
        sourceUrl: true,
        onSaleAt: true,
        requestCloseAt: true,
        platformLimitPerAccount: true,
        capacity: true,
        confirmedCount: true,
        feePercent: true,
        allowedMethods: true,
        resaleEnabled: true,
        resalePriceCapPct: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        platform: { select: { id: true, name: true, deliveryMethods: true } },
        showtimes: {
          orderBy: { startsAt: 'asc' },
          select: { id: true, label: true, startsAt: true },
        },
        zones: {
          orderBy: [{ sortOrder: 'asc' }, { faceValueSatang: 'desc' }],
          select: {
            id: true,
            name: true,
            faceValueSatang: true,
            platformFeeSatang: true,
            isSeated: true,
          },
        },
      },
    });
    if (!l) throw new ApiException(ErrorCode.NOT_FOUND);
    const [prefs, byStatus, waitlist, defaultFee] = await Promise.all([
      this.prisma.db.bookingPreference.groupBy({
        by: ['showtimeId', 'zoneId'],
        where: { request: { listingId: l.id, status: { notIn: NOT_DEMAND } } },
        _count: { _all: true },
        _sum: { quantity: true },
      }),
      this.prisma.db.bookingRequest.groupBy({
        by: ['status'],
        where: { listingId: l.id },
        _count: { _all: true },
      }),
      this.prisma.db.waitlistEntry.count({ where: { listingId: l.id } }),
      this.settings.get('agent.feePercent'),
    ]);
    const cell = (showtimeId: string, zoneId: string | null) => {
      const p = prefs.find((x) => x.showtimeId === showtimeId && x.zoneId === zoneId);
      return { preferences: p?._count._all ?? 0, quantity: p?._sum.quantity ?? 0 };
    };
    return {
      id: l.id,
      slug: l.slug,
      kind: l.kind,
      title: l.title,
      titleEn: l.titleEn,
      eventType: l.eventType,
      artists: l.artists,
      venue: `${l.venueName}, ${l.province}`,
      sourceUrl: l.sourceUrl,
      status: l.status,
      onSaleAt: l.onSaleAt.toISOString(),
      requestCloseAt: l.requestCloseAt.toISOString(),
      platformLimitPerAccount: l.platformLimitPerAccount,
      capacity: l.capacity,
      confirmedCount: l.confirmedCount,
      remaining: Math.max(0, l.capacity - l.confirmedCount),
      feePercent: l.feePercent ?? defaultFee,
      feePercentIsDefault: l.feePercent == null,
      allowedMethods: l.allowedMethods,
      resaleEnabled: l.resaleEnabled,
      resalePriceCapPct: l.resalePriceCapPct,
      platform: l.platform,
      createdAt: l.createdAt.toISOString(),
      updatedAt: l.updatedAt.toISOString(),
      waitlist,
      requestsByStatus: Object.fromEntries(byStatus.map((s) => [s.status, s._count._all])),
      showtimes: l.showtimes.map((s) => ({
        id: s.id,
        label: s.label,
        startsAt: s.startsAt.toISOString(),
      })),
      zones: l.zones,
      /** ความต้องการ (จำนวนเงื่อนไข/ใบ ที่ลูกค้าเลือก) ต่อ รอบ × โซน — zoneId null = "โซนใดก็ได้" */
      matrix: l.showtimes.map((s) => ({
        showtimeId: s.id,
        cells: [
          ...l.zones.map((z) => ({ zoneId: z.id, ...cell(s.id, z.id) })),
          { zoneId: null, ...cell(s.id, null) },
        ],
      })),
    };
  }

  /** ประกาศล่วงหน้า "เร็วๆ นี้" (DRAFT → COMING_SOON): ลูกค้าเห็นงาน แต่ยังส่งคำขอไม่ได้ (ผู้ใช้ขอ 2026-10-26) */
  @Post('events/:id/announce')
  @RequireModule('events')
  @RequirePermission('listings')
  announceEvent(@CurrentAdmin() admin: AuthAdmin, @Param('id') id: string, @Req() req: Request) {
    return this.changeListingStatus(admin, req, id, 'COMING_SOON', 'listing.announce');
  }

  /** เปิดรับฝากกด (DRAFT / COMING_SOON → OPEN) */
  @Post('events/:id/open')
  @RequireModule('events')
  @RequirePermission('listings')
  openEvent(@CurrentAdmin() admin: AuthAdmin, @Param('id') id: string, @Req() req: Request) {
    return this.changeListingStatus(admin, req, id, 'OPEN', 'listing.open');
  }

  private async changeListingStatus(
    admin: AuthAdmin,
    req: Request,
    id: string,
    to: 'COMING_SOON' | 'OPEN',
    action: string,
  ) {
    requireAccess(admin, 'listings', { deny: ['VIEW_ONLY', 'READ_ONLY'] });
    await withTransaction(async (tx) => {
      const l = await tx.eventListing.findFirst({
        where: { id, deletedAt: null },
        select: { id: true, status: true, version: true, requestCloseAt: true },
      });
      if (!l) throw new ApiException(ErrorCode.NOT_FOUND);
      assertTransition(eventListingMachine, l.status, to);
      // เลยเวลาปิดรับคำขอแล้ว ประกาศ/เปิดรับไม่ได้ — worker listing-close จะปิดงานเอง
      if (l.requestCloseAt <= this.clock.now()) throw new ApiException(ErrorCode.REQUESTS_CLOSED);
      // optimistic lock กันชนกับ worker ที่ปิดงาน หรือ admin อีกคนที่กดพร้อมกัน
      const res = await tx.eventListing.updateMany({
        where: { id: l.id, version: l.version, status: l.status },
        data: { status: to, version: { increment: 1 } },
      });
      if (res.count === 0) throw new ApiException(ErrorCode.INVALID_STATE_TRANSITION);
      await this.audit.record(tx, admin, req, {
        action,
        entityType: 'EventListing',
        entityId: l.id,
        before: { status: l.status },
        after: { status: to },
      });
    });
    return this.event(id);
  }

  // ───────── แพลตฟอร์มต้นทาง ─────────
  @Get('platforms')
  @RequireModule('platforms')
  @RequirePermission('listings')
  async platforms() {
    const rows = await this.prisma.db.sourcePlatform.findMany({
      orderBy: { name: 'asc' },
      take: 100,
      select: {
        id: true,
        name: true,
        website: true,
        supportsTransfer: true,
        allowedMethods: true,
        deliveryMethods: true,
        termsNote: true,
        isActive: true,
        eventListings: {
          where: { deletedAt: null },
          select: { status: true, platformLimitPerAccount: true },
        },
        // นับบัญชีเท่านั้น — ไม่แตะ field ที่เข้ารหัส
        bookingAccounts: { select: { isActive: true } },
      },
    });
    return {
      stats: {
        total: rows.length,
        active: rows.filter((p) => p.isActive).length,
        transferable: rows.filter((p) => p.supportsTransfer).length,
      },
      data: rows.map((p) => {
        const limits = p.eventListings.map((l) => l.platformLimitPerAccount);
        return {
          id: p.id,
          name: p.name,
          website: p.website,
          supportsTransfer: p.supportsTransfer,
          allowedMethods: p.allowedMethods,
          deliveryMethods: p.deliveryMethods,
          termsNote: p.termsNote,
          isActive: p.isActive,
          listings: p.eventListings.length,
          openListings: p.eventListings.filter((l) => l.status === 'OPEN').length,
          limitPerAccount: limits.length
            ? { min: Math.min(...limits), max: Math.max(...limits) }
            : null,
          bookingAccounts: p.bookingAccounts.length,
          activeBookingAccounts: p.bookingAccounts.filter((a) => a.isActive).length,
        };
      }),
    };
  }
}
