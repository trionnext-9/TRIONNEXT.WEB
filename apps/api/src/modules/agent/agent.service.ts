import { Inject, Injectable } from '@nestjs/common';
import { nextDocumentNo, Prisma, type Showtime, type Tx, withTransaction, type Zone } from '@trionnext/db';
import {
  type AgentCreateRequest,
  type AgentCreateResponse,
  type AgentQuoteRequest,
  type AgentQuoteResponse,
  assertTransition,
  bookingRequestMachine,
  type Clock,
  ErrorCode,
  eventListingMachine,
  orderMachine,
  quoteAgentRequest,
  settleFailed,
  settleSecured,
} from '@trionnext/shared';

import { ApiException } from '../../common/api-exception';
import { CLOCK } from '../../common/clock';
import { PrismaService } from '../../infra/prisma.service';
import { SettingsService } from '../settings/settings.service';

/**
 * รับคำขอได้เฉพาะงาน OPEN / FULL ที่ยังไม่ถึง requestCloseAt (FULL → ตรวจ capacity ต่อ)
 * งานประกาศล่วงหน้า (COMING_SOON) ตอบ REQUESTS_NOT_OPEN ให้หน้าเว็บบอกว่า "ยังไม่เปิดรับ" ไม่ใช่ "ปิดรับแล้ว"
 */
function assertAccepting(listing: { status: string; requestCloseAt: Date }, now: Date) {
  if (listing.requestCloseAt <= now) throw new ApiException(ErrorCode.REQUESTS_CLOSED);
  if (listing.status === 'COMING_SOON') throw new ApiException(ErrorCode.REQUESTS_NOT_OPEN);
  if (listing.status !== 'OPEN' && listing.status !== 'FULL') {
    throw new ApiException(ErrorCode.REQUESTS_CLOSED);
  }
}

@Injectable()
export class AgentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /**
   * POST /agent/quote — คำนวณยอดชำระที่ server (docs/05 §1.3) จาก ID + จำนวน ที่ client ส่งมาเท่านั้น
   * ราคาหน้าบัตรและค่าธรรมเนียมแพลตฟอร์มอ่านจาก DB
   */
  async quote(input: AgentQuoteRequest): Promise<AgentQuoteResponse> {
    const listing = await this.prisma.db.eventListing.findFirst({
      where: { id: input.listingId, deletedAt: null },
      include: { zones: true, showtimes: true },
    });
    if (!listing) throw new ApiException(ErrorCode.NOT_FOUND);

    assertAccepting(listing, this.clock.now());
    return this.price(listing, input);
  }

  /** ตรวจเงื่อนไข + คำนวณยอดจากราคาใน DB (ใช้ร่วม quote และสร้างคำขอ — ยอดจาก client ไม่ถูกใช้) */
  private async price(
    listing: {
      allowedMethods: string[];
      platformLimitPerAccount: number;
      feePercent: number | null;
      zones: Zone[];
      showtimes: Showtime[];
    },
    input: AgentQuoteRequest,
  ): Promise<AgentQuoteResponse> {
    if (!listing.allowedMethods.includes(input.bookingMethod)) {
      throw new ApiException(ErrorCode.PREFERENCE_INVALID, 'งานนี้ไม่รองรับวิธีกดที่เลือก', {
        allowedMethods: listing.allowedMethods,
      });
    }

    const maxPreferences = await this.settings.get('agent.maxPreferences');
    if (input.preferences.length > maxPreferences) {
      throw new ApiException(
        ErrorCode.PREFERENCE_INVALID,
        `ระบุเงื่อนไขได้สูงสุด ${maxPreferences} ข้อ`,
      );
    }

    const cheapestFace = Math.min(...listing.zones.map((z) => z.faceValueSatang));
    // "โซนใดก็ได้" ประมาณค่าธรรมเนียมแพลตฟอร์มด้วยค่าสูงสุดของงาน (ไม่เก็บขาด)
    const maxPlatformFee = Math.max(0, ...listing.zones.map((z) => z.platformFeeSatang));

    const prefs = input.preferences.map((p) => {
      const issue = (message: string) =>
        new ApiException(ErrorCode.PREFERENCE_INVALID, `เงื่อนไขที่ ${p.rank}: ${message}`, {
          rank: p.rank,
        });
      const showtime = listing.showtimes.find((s) => s.id === p.showtimeId);
      if (!showtime) throw issue('ไม่พบรอบที่เลือก');
      const zone = p.zoneId ? listing.zones.find((z) => z.id === p.zoneId) : null;
      if (p.zoneId && !zone) throw issue('ไม่พบโซนที่เลือก');
      if (p.quantity > listing.platformLimitPerAccount) {
        throw issue(`จำนวนเกินที่แพลตฟอร์มอนุญาต (${listing.platformLimitPerAccount} ใบ)`);
      }
      const minFace = zone ? zone.faceValueSatang : cheapestFace;
      if (p.maxPricePerTicketSatang < minFace) throw issue('ราคาสูงสุดต่อใบต่ำกว่าราคาหน้าบัตร');
      return {
        rank: p.rank,
        label: `${showtime.label ?? 'รอบ'} · ${zone ? zone.name : 'โซนใดก็ได้'}`,
        quantity: p.quantity,
        maxPricePerTicketSatang: p.maxPricePerTicketSatang,
        platformFeePerTicketSatang: zone ? zone.platformFeeSatang : maxPlatformFee,
      };
    });

    return quoteAgentRequest(prefs, {
      feePercent: listing.feePercent ?? (await this.settings.get('agent.feePercent')),
      minFeeSatang: await this.settings.get('agent.minFeeSatang'),
    });
  }

  /**
   * POST /agent/requests (Curated) — docs/04 Booking Agent, docs/05 §1.7, Prompt 06 task 4
   * ต้องยืนยันเบอร์แล้ว · lock แถวงาน (FOR UPDATE) แล้วนับ capacity = CONFIRMED + คำขอรอชำระที่ยังไม่หมดเวลา
   * สร้าง request (PENDING_PAYMENT) + เงื่อนไข + Order AGENT_REQUEST (hold `agent.paymentHoldMinutes`) ใน transaction เดียว
   * คีย์ Idempotency-Key ผูกกับ Order (unique userId + key) — ยิงซ้ำ/พร้อมกันด้วยคีย์เดิมได้คำขอเดิม
   */
  async createRequest(userId: string, input: AgentCreateRequest, idempotencyKey: string): Promise<AgentCreateResponse> {
    const user = await this.prisma.db.user.findUnique({ where: { id: userId }, select: { phoneVerifiedAt: true } });
    if (!user) throw new ApiException(ErrorCode.UNAUTHENTICATED);
    if (!user.phoneVerifiedAt) throw new ApiException(ErrorCode.PHONE_NOT_VERIFIED);

    const prior = await this.findByIdempotencyKey(userId, idempotencyKey);
    if (prior) return prior;

    const holdMinutes = await this.settings.get('agent.paymentHoldMinutes');
    try {
      return await withTransaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM event_listings WHERE id = ${input.listingId} FOR UPDATE`;
        const listing = await tx.eventListing.findFirst({
          where: { id: input.listingId, deletedAt: null, kind: 'CURATED' },
          include: { zones: true, showtimes: true },
        });
        if (!listing) throw new ApiException(ErrorCode.NOT_FOUND);

        const now = this.clock.now();
        await this.expireStaleHolds(tx, listing.id, now);
        assertAccepting(listing, now);
        const pricing = await this.price(listing, input);

        const pendingWhere = {
          status: 'PENDING_PAYMENT' as const,
          purpose: 'AGENT_REQUEST',
          holdExpiresAt: { gt: now },
          bookingRequest: { listingId: listing.id },
        };
        // ผู้ใช้มีคำขอรอชำระของงานนี้ได้ไม่เกิน 1 (Prompt 06 task 4) — ส่งเลข order ไปให้หน้าเว็บพาไปชำระต่อ
        const mine = await tx.order.findFirst({ where: { ...pendingWhere, userId }, select: { id: true, orderNo: true } });
        if (mine) {
          throw new ApiException(ErrorCode.REQUEST_LIMIT_REACHED, 'คุณมีคำขอของงานนี้ที่รอชำระเงินอยู่แล้ว', {
            orderId: mine.id,
            orderNo: mine.orderNo,
          });
        }

        const pending = await tx.order.count({ where: pendingWhere });
        const used = listing.confirmedCount + pending;
        if (used >= listing.capacity) {
          throw new ApiException(ErrorCode.LISTING_FULL, undefined, { waitlistAvailable: true });
        }
        // คิวที่หมดเวลาคืน capacity แล้ว → งานที่เคยเต็มกลับมาเปิดรับ
        if (listing.status === 'FULL') {
          assertTransition(eventListingMachine, 'FULL', 'OPEN');
          await tx.eventListing.update({ where: { id: listing.id }, data: { status: 'OPEN', version: { increment: 1 } } });
        }

        assertTransition(bookingRequestMachine, 'DRAFT', 'PENDING_PAYMENT');
        const request = await tx.bookingRequest.create({
          data: {
            requestNo: await nextDocumentNo(tx, 'BOOKING_REQUEST', now),
            userId,
            listingId: listing.id,
            status: 'PENDING_PAYMENT',
            bookingMethod: input.bookingMethod,
            maxTicketSatang: pricing.maxTicketSatang,
            feePercent: pricing.feePercent,
            estFeeSatang: pricing.estFeeSatang,
            refundTo: input.refundTo,
            preferences: {
              create: input.preferences.map((p) => ({
                rank: p.rank,
                showtimeId: p.showtimeId,
                zoneId: p.zoneId,
                quantity: p.quantity,
                maxPricePerTicketSatang: p.maxPricePerTicketSatang,
                seatsTogether: p.seatsTogether,
                allowPartial: p.allowPartial,
                minQuantity: p.allowPartial ? (p.minQuantity ?? 1) : null,
              })),
            },
          },
        });
        const holdExpiresAt = new Date(now.getTime() + holdMinutes * 60_000);
        const order = await tx.order.create({
          data: {
            orderNo: await nextDocumentNo(tx, 'ORDER', now),
            userId,
            type: 'AGENT',
            purpose: 'AGENT_REQUEST',
            status: 'PENDING_PAYMENT',
            subtotalSatang: pricing.maxTicketSatang,
            feeSatang: pricing.estFeeSatang,
            totalSatang: pricing.totalSatang,
            holdExpiresAt,
            idempotencyKey,
            bookingRequestId: request.id,
            items: {
              create: [
                {
                  kind: 'AGENT_TICKET_BUDGET',
                  description: 'ค่าบัตรสูงสุด (เงื่อนไขที่แพงที่สุด)',
                  unitPriceSatang: pricing.maxTicketSatang,
                  totalSatang: pricing.maxTicketSatang,
                },
                {
                  kind: 'AGENT_FEE',
                  description: `ค่าบริการ ${pricing.feePercent}%`,
                  unitPriceSatang: pricing.estFeeSatang,
                  totalSatang: pricing.estFeeSatang,
                },
              ],
            },
          },
        });
        // FULL เมื่อ CONFIRMED + PENDING_PAYMENT = capacity (Prompt 06 task 4)
        if (used + 1 >= listing.capacity) {
          assertTransition(eventListingMachine, 'OPEN', 'FULL');
          await tx.eventListing.update({ where: { id: listing.id }, data: { status: 'FULL', version: { increment: 1 } } });
        }
        await tx.outboxEvent.create({
          data: {
            type: 'agent.request.created',
            aggregateId: request.id,
            payload: { requestId: request.id, orderId: order.id, userId, listingId: listing.id },
          },
        });
        return {
          requestId: request.id,
          requestNo: request.requestNo,
          orderId: order.id,
          orderNo: order.orderNo,
          holdExpiresAt: holdExpiresAt.toISOString(),
          totalSatang: order.totalSatang,
        };
      });
    } catch (err) {
      // ยิงพร้อมกันด้วยคีย์เดิม: ตัวที่สองชน unique (userId, idempotencyKey) → คืนคำขอที่ตัวแรกสร้าง
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        const again = await this.findByIdempotencyKey(userId, idempotencyKey);
        if (again) return again;
      }
      throw err;
    }
  }

  private async findByIdempotencyKey(userId: string, idempotencyKey: string): Promise<AgentCreateResponse | null> {
    const o = await this.prisma.db.order.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey } },
      include: { bookingRequest: { select: { id: true, requestNo: true } } },
    });
    if (!o?.bookingRequest) return null;
    return {
      requestId: o.bookingRequest.id,
      requestNo: o.bookingRequest.requestNo,
      orderId: o.id,
      orderNo: o.orderNo,
      holdExpiresAt: o.holdExpiresAt.toISOString(),
      totalSatang: o.totalSatang,
    };
  }

  /**
   * คืน capacity ของคิวที่ไม่จ่ายภายในเวลา (docs/05 §1.7 PENDING_PAYMENT → EXPIRED) — เรียกตอนถือ lock แถวงานอยู่
   * worker `expire-holds` (Prompt 06 task 8) ยังไม่มี จึงเคลียร์ตอนมีคนสร้างคำขอใหม่/ชำระเงินแทน
   */
  async expireStaleHolds(tx: Tx, listingId: string, now: Date) {
    const stale = await tx.order.findMany({
      where: {
        status: 'PENDING_PAYMENT',
        purpose: 'AGENT_REQUEST',
        holdExpiresAt: { lte: now },
        bookingRequest: { listingId },
      },
      select: { id: true, bookingRequestId: true },
    });
    for (const o of stale) {
      assertTransition(orderMachine, 'PENDING_PAYMENT', 'EXPIRED');
      await tx.order.update({ where: { id: o.id }, data: { status: 'EXPIRED', version: { increment: 1 } } });
      if (o.bookingRequestId) {
        assertTransition(bookingRequestMachine, 'PENDING_PAYMENT', 'EXPIRED');
        await tx.bookingRequest.updateMany({
          where: { id: o.bookingRequestId, status: 'PENDING_PAYMENT' },
          data: { status: 'EXPIRED', version: { increment: 1 } },
        });
      }
      await tx.outboxEvent.create({
        data: { type: 'order.expired', aggregateId: o.id, payload: { orderId: o.id, requestId: o.bookingRequestId } },
      });
    }
    return stale.length;
  }

  async listMine(userId: string) {
    const rows = await this.prisma.db.bookingRequest.findMany({
      where: { userId },
      include: {
        listing: {
          select: {
            slug: true,
            title: true,
            onSaleAt: true,
            venueName: true,
            artists: true,
            showtimes: { select: { startsAt: true }, orderBy: { startsAt: 'asc' }, take: 1 },
          },
        },
        orders: { where: { purpose: 'AGENT_REQUEST' }, select: { totalSatang: true } },
        preferences: { select: { showtime: { select: { startsAt: true } } } },
        tickets: { select: { showtime: { select: { startsAt: true } } }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
    });
    return {
      data: rows.map((r) => {
        // วันแสดงบนการ์ดตั๋ว: รอบของบัตรที่ได้ → รอบแรกสุดในเงื่อนไขที่ลูกค้าเลือก → รอบแรกของงาน
        const prefShows = r.preferences
          .map((p) => p.showtime?.startsAt.getTime())
          .filter((t): t is number => t != null);
        const showAt =
          r.tickets[0]?.showtime?.startsAt ??
          (prefShows.length ? new Date(Math.min(...prefShows)) : null) ??
          r.listing?.showtimes[0]?.startsAt ??
          null;
        return {
          requestNo: r.requestNo,
          status: r.status,
          listing: r.listing
            ? {
                slug: r.listing.slug,
                title: r.listing.title,
                venueName: r.listing.venueName,
                artist: r.listing.artists[0] ?? null,
                onSaleAt: r.listing.onSaleAt.toISOString(),
              }
            : null,
          showAt: showAt?.toISOString() ?? null,
          paidSatang: r.orders[0]?.totalSatang ?? null,
          createdAt: r.createdAt.toISOString(),
        };
      }),
      nextCursor: null,
    };
  }

  /** รายละเอียดคำขอของเจ้าของเท่านั้น (ownership ตรวจใน where) */
  async getMine(userId: string, requestNo: string) {
    const r = await this.prisma.db.bookingRequest.findFirst({
      where: { requestNo, userId },
      include: {
        listing: { include: { platform: { select: { name: true } } } },
        preferences: { include: { showtime: true, zone: true }, orderBy: { rank: 'asc' } },
        attempts: { orderBy: { createdAt: 'asc' } },
        orders: { orderBy: { createdAt: 'asc' } },
        tickets: true,
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!r) throw new ApiException(ErrorCode.NOT_FOUND);

    const paidTicketSatang = r.orders.reduce(
      (s, o) => s + (o.status === 'PENDING_PAYMENT' ? 0 : o.subtotalSatang),
      0,
    );
    const paidFeeSatang = r.orders.reduce(
      (s, o) => s + (o.status === 'PENDING_PAYMENT' ? 0 : o.feeSatang),
      0,
    );
    const policy = {
      feePercent: r.feePercent ?? (await this.settings.get('agent.feePercent')),
      minFeeSatang: await this.settings.get('agent.minFeeSatang'),
    };

    const secured = r.attempts.find(
      (a) => a.outcome === 'SECURED_RANK' && a.reviewStatus === 'APPROVED',
    );
    let settlement: {
      kind: 'SECURED' | 'FAILED';
      refundSatang: number;
      feeSatang: number;
      ticketSatang?: number;
    } | null = null;
    if (secured && secured.ticketPriceSatang != null && secured.quantity != null) {
      const actualTicketSatang =
        secured.ticketPriceSatang * secured.quantity + (secured.platformFeeSatang ?? 0);
      const s = settleSecured({ paidTicketSatang, paidFeeSatang, actualTicketSatang }, policy);
      settlement = {
        kind: 'SECURED',
        refundSatang: s.refundSatang,
        feeSatang: s.actualFeeSatang,
        ticketSatang: actualTicketSatang,
      };
    } else if (r.status === 'FAILED' || (r.status === 'REFUNDED' && !secured)) {
      const s = settleFailed({ paidTicketSatang, paidFeeSatang });
      settlement = { kind: 'FAILED', refundSatang: s.refundSatang, feeSatang: s.keptFeeSatang };
    }

    return {
      requestNo: r.requestNo,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      bookingMethod: r.bookingMethod,
      deliveryMethod: r.deliveryMethod,
      refundTo: r.refundTo,
      queuePosition: r.queuePosition,
      securedAt: r.securedAt?.toISOString() ?? null,
      deliveredAt: r.deliveredAt?.toISOString() ?? null,
      listing: r.listing
        ? {
            slug: r.listing.slug,
            title: r.listing.title,
            venueName: r.listing.venueName,
            platformName: r.listing.platform.name,
            onSaleAt: r.listing.onSaleAt.toISOString(),
            requestCloseAt: r.listing.requestCloseAt.toISOString(),
          }
        : null,
      preferences: r.preferences.map((p) => ({
        rank: p.rank,
        showtimeLabel: p.showtime?.label ?? null,
        showtimeStartsAt: p.showtime?.startsAt.toISOString() ?? null,
        zoneName: p.zone?.name ?? null,
        quantity: p.quantity,
        maxPricePerTicketSatang: p.maxPricePerTicketSatang,
        seatsTogether: p.seatsTogether,
        allowPartial: p.allowPartial,
        minQuantity: p.minQuantity,
      })),
      payment: {
        paidTicketSatang,
        paidFeeSatang,
        paidTotalSatang: paidTicketSatang + paidFeeSatang,
      },
      result: secured
        ? {
            matchedRank: secured.matchedRank,
            showtimeLabel: secured.showtimeLabel,
            zoneLabel: secured.zoneLabel,
            seatsInfo: secured.seatsInfo,
            quantity: secured.quantity,
            ticketPriceSatang: secured.ticketPriceSatang,
            platformFeeSatang: secured.platformFeeSatang,
            platformOrderRef: secured.platformOrderRef,
            evidenceCount: secured.evidenceKeys.length,
          }
        : null,
      settlement,
      tickets: r.tickets.map((t) => ({
        id: t.id,
        zoneLabel: t.zoneLabel,
        seatLabel: t.seatLabel,
        status: t.status,
      })),
      messages: r.messages.map((m) => ({
        id: m.id,
        senderType: m.senderType,
        body: m.body,
        createdAt: m.createdAt.toISOString(),
      })),
    };
  }
}
