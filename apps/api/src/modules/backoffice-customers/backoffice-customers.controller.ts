import { Controller, Get, Inject, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  DisputeStatus,
  KycStatus,
  type Prisma,
  RentalStatus,
  ResaleStatus,
  UnitStatus,
} from '@trionnext/db';
import { type Clock, ErrorCode } from '@trionnext/shared';

import { ApiException } from '../../common/api-exception';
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

/** เลขโทรศัพท์แสดงแค่ 4 ตัวท้าย (PDPA — ทีมงานไม่ต้องเห็นเต็มในรายการ) */
const maskPhone = (p: string | null) => (p ? `•••• ${p.slice(-4)}` : null);

const iso = (d: Date | null | undefined) => d?.toISOString() ?? null;

/** รับค่า ?status= เฉพาะที่อยู่ใน enum — ค่าอื่นถือว่าไม่กรอง */
function pickEnum<T extends string>(values: Record<string, T>, v?: string): T | undefined {
  return v && (Object.values(values) as string[]).includes(v) ? (v as T) : undefined;
}

/** groupBy(status) → { STATUS: count } ครบทุกค่าใน enum (ไม่มีแถว = 0) */
function countBy<T extends string>(
  values: Record<string, T>,
  rows: { status: T; _count: { _all: number } }[],
): Record<T, number> {
  const out = Object.fromEntries(Object.values(values).map((v) => [v, 0])) as Record<T, number>;
  for (const r of rows) out[r.status] = r._count._all;
  return out;
}

/** RentalProduct.pricing เป็น Json: [{ days, priceSatang }] — อ่านแบบป้องกันข้อมูลเพี้ยน */
function priceTiers(json: Prisma.JsonValue): { days: number; priceSatang: number }[] {
  if (!Array.isArray(json)) return [];
  return json
    .flatMap((t) => {
      if (!t || typeof t !== 'object' || Array.isArray(t)) return [];
      const { days, priceSatang } = t as Record<string, unknown>;
      return typeof days === 'number' && typeof priceSatang === 'number'
        ? [{ days, priceSatang }]
        : [];
    })
    .sort((a, b) => a.days - b.days);
}

/** ที่มาของข้อพิพาท (ผูกกับ resale / rental / คำขอกดแทน อย่างใดอย่างหนึ่ง) */
const disputeKind = (d: {
  listingId: string | null;
  rentalBookingId: string | null;
  bookingRequestId: string | null;
}) =>
  d.listingId ? 'RESALE' : d.rentalBookingId ? 'RENTAL' : d.bookingRequestId ? 'BOOKING' : 'OTHER';

/** การจองที่ยังกันเครื่องอยู่ (ใช้หา "การจองถัดไป" ของเครื่อง) */
const ACTIVE_RENTAL: RentalStatus[] = [
  'CONFIRMED',
  'READY_FOR_PICKUP',
  'ACTIVE',
  'OVERDUE',
  'RETURNED',
  'INSPECTED',
  'DAMAGE_CLAIM',
];

/** SLA ตรวจ resale ภายนอก (docs/05 §3.2: Admin ตรวจภายใน 24 ชม.) */
const REVIEW_SLA_HOURS = 24;
const DAY_MS = 24 * 3_600_000;

/**
 * หลังบ้าน (อ่านอย่างเดียว): ลูกค้า, KYC, เช่ากล้อง, ฝากขาย, ข้อพิพาท
 * ทุก endpoint ต้องมี @RequirePermission(...) — guard ตรวจสิทธิ์จาก DB ทุก request; ขอบเขตแบบจำกัดกรองใน query
 */
@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(AdminAuthGuard)
@Controller('admin')
export class BackofficeCustomersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  // ───────── ผู้ใช้ (ตัวอย่างอ้างอิงสำหรับหน้าอื่น) ─────────
  @Get('users')
  @RequireModule('users')
  @RequirePermission('users')
  async users(@Query('q') q?: string) {
    const where = {
      deletedAt: null,
      ...(q
        ? {
            OR: [
              { email: { contains: q, mode: 'insensitive' as const } },
              { displayName: { contains: q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };
    const [rows, total, kycApproved, suspended] = await Promise.all([
      this.prisma.db.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          _count: {
            select: {
              orders: true,
              bookingRequests: true,
              rentalBookings: true,
              resaleListings: true,
            },
          },
        },
      }),
      this.prisma.db.user.count({ where: { deletedAt: null } }),
      this.prisma.db.user.count({ where: { deletedAt: null, kycStatus: 'APPROVED' } }),
      this.prisma.db.user.count({ where: { deletedAt: null, status: { not: 'ACTIVE' } } }),
    ]);
    return {
      stats: { total, kycApproved, suspended },
      data: rows.map((u) => ({
        id: u.id,
        displayName: u.displayName,
        email: u.email,
        phone: maskPhone(u.phone),
        phoneVerified: u.phoneVerifiedAt != null,
        kycStatus: u.kycStatus,
        status: u.status,
        createdAt: u.createdAt.toISOString(),
        lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
        counts: {
          orders: u._count.orders,
          requests: u._count.bookingRequests,
          rentals: u._count.rentalBookings,
          resales: u._count.resaleListings,
        },
      })),
    };
  }

  @Get('users/:id')
  @RequireModule('users')
  @RequirePermission('users')
  async user(@Param('id') id: string) {
    const u = await this.prisma.db.user.findFirst({
      where: { id, deletedAt: null },
      include: {
        authAccounts: { select: { provider: true, createdAt: true } },
        orders: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: { id: true, orderNo: true, status: true, totalSatang: true, createdAt: true },
        },
        bookingRequests: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: { id: true, requestNo: true, status: true, createdAt: true },
        },
      },
    });
    if (!u) throw new ApiException(ErrorCode.NOT_FOUND);
    return {
      id: u.id,
      displayName: u.displayName,
      email: u.email,
      phone: maskPhone(u.phone),
      phoneVerified: u.phoneVerifiedAt != null,
      emailVerified: u.emailVerifiedAt != null,
      kycStatus: u.kycStatus,
      status: u.status,
      locale: u.locale,
      createdAt: u.createdAt.toISOString(),
      lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
      logins: u.authAccounts.map((a) => a.provider),
      orders: u.orders.map((o) => ({ ...o, createdAt: o.createdAt.toISOString() })),
      requests: u.bookingRequests.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
    };
  }

  // ───────── KYC (P03 จะเพิ่มอนุมัติ/ปฏิเสธ + signed URL ดูรูป) ─────────
  // ห้ามคืน nationalIdEnc / idCardImageKey / selfieImageKey — ใช้ select แบบระบุ field เท่านั้น
  @Get('kyc')
  @RequireModule('kyc')
  @RequirePermission('kyc')
  async kycQueue(@Query('status') status?: string) {
    const s = pickEnum(KycStatus, status);
    const [rows, grouped] = await Promise.all([
      this.prisma.db.kycSubmission.findMany({
        where: s ? { status: s } : {},
        // คิวรอตรวจ: เก่าสุดก่อน · สถานะอื่น: ล่าสุดก่อน
        orderBy: { createdAt: s === 'PENDING' ? 'asc' : 'desc' },
        take: 100,
        select: {
          id: true,
          status: true,
          nationalIdLast4: true,
          createdAt: true,
          reviewedAt: true,
          user: { select: { id: true, displayName: true, email: true } },
          reviewedBy: { select: { name: true } },
        },
      }),
      this.prisma.db.kycSubmission.groupBy({ by: ['status'], _count: { _all: true } }),
    ]);
    return {
      stats: countBy(KycStatus, grouped),
      data: rows.map((k) => ({
        id: k.id,
        status: k.status,
        documentType: 'NATIONAL_ID_SELFIE' as const,
        nationalIdLast4: k.nationalIdLast4,
        submittedAt: k.createdAt.toISOString(),
        reviewedAt: iso(k.reviewedAt),
        reviewedBy: k.reviewedBy?.name ?? null,
        customer: k.user,
      })),
    };
  }

  @Get('kyc/:id')
  @RequireModule('kyc')
  @RequirePermission('kyc')
  async kycDetail(@Param('id') id: string) {
    const k = await this.prisma.db.kycSubmission.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
        status: true,
        fullNameTh: true,
        fullNameEn: true,
        nationalIdLast4: true,
        dateOfBirth: true,
        rejectReason: true,
        reviewedAt: true,
        retainUntil: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            displayName: true,
            email: true,
            phone: true,
            kycStatus: true,
            createdAt: true,
          },
        },
        reviewedBy: { select: { name: true } },
      },
    });
    if (!k) throw new ApiException(ErrorCode.NOT_FOUND);
    const history = await this.prisma.db.kycSubmission.findMany({
      where: { userId: k.userId, id: { not: k.id } },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: { id: true, status: true, createdAt: true, rejectReason: true },
    });
    return {
      id: k.id,
      status: k.status,
      documentType: 'NATIONAL_ID_SELFIE' as const,
      fullNameTh: k.fullNameTh,
      fullNameEn: k.fullNameEn,
      nationalIdLast4: k.nationalIdLast4,
      dateOfBirth: k.dateOfBirth.toISOString(),
      rejectReason: k.rejectReason,
      submittedAt: k.createdAt.toISOString(),
      reviewedAt: iso(k.reviewedAt),
      reviewedBy: k.reviewedBy?.name ?? null,
      retainUntil: iso(k.retainUntil),
      // รูปบัตร/เซลฟี่อยู่ private bucket — เปิดดูผ่าน signed URL ≤ 5 นาที + audit (P03); ที่นี่บอกแค่ว่ามีไฟล์
      documents: [
        { kind: 'ID_CARD', available: true },
        { kind: 'SELFIE', available: true },
      ],
      customer: {
        id: k.user.id,
        displayName: k.user.displayName,
        email: k.user.email,
        phone: maskPhone(k.user.phone),
        kycStatus: k.user.kycStatus,
        createdAt: k.user.createdAt.toISOString(),
      },
      history: history.map((h) => ({
        id: h.id,
        status: h.status,
        submittedAt: h.createdAt.toISOString(),
        rejectReason: h.rejectReason,
      })),
    };
  }

  // ───────── เช่ากล้อง: แคตตาล็อก (สิทธิ์จำกัด CATALOG_ONLY เข้าได้) ─────────
  @Get('rental-products')
  @RequireModule('rental-products')
  @RequirePermission('rentals')
  async rentalProducts(@Query('type') type?: string) {
    const where = { deletedAt: null, ...(type ? { type } : {}) };
    const [rows, unitGroups, types] = await Promise.all([
      this.prisma.db.rentalProduct.findMany({
        where,
        orderBy: [{ type: 'asc' }, { brand: 'asc' }, { name: 'asc' }],
        take: 100,
        select: {
          id: true,
          slug: true,
          name: true,
          brand: true,
          type: true,
          pricing: true,
          extraDaySatang: true,
          depositSatang: true,
          replacementValueSatang: true,
          isActive: true,
          imageKeys: true,
          updatedAt: true,
          compatibleAccessories: {
            select: { id: true, name: true, pricePerDaySatang: true },
            orderBy: { name: 'asc' },
          },
        },
      }),
      this.prisma.db.rentalUnit.groupBy({
        by: ['productId', 'status'],
        where: { product: { deletedAt: null } },
        _count: { _all: true },
      }),
      this.prisma.db.rentalProduct.groupBy({
        by: ['type'],
        where: { deletedAt: null },
        _count: { _all: true },
      }),
    ]);
    const units = new Map<string, { available: number; total: number }>();
    let unitsTotal = 0;
    let unitsAvailable = 0;
    for (const g of unitGroups) {
      const u = units.get(g.productId) ?? { available: 0, total: 0 };
      // เครื่องที่ปลดระวางไม่นับในสต็อก
      if (g.status !== 'RETIRED') {
        u.total += g._count._all;
        unitsTotal += g._count._all;
      }
      if (g.status === 'AVAILABLE') {
        u.available += g._count._all;
        unitsAvailable += g._count._all;
      }
      units.set(g.productId, u);
    }
    return {
      stats: {
        products: types.reduce((n, t) => n + t._count._all, 0),
        active: await this.prisma.db.rentalProduct.count({
          where: { deletedAt: null, isActive: true },
        }),
        unitsTotal,
        unitsAvailable,
        byType: Object.fromEntries(types.map((t) => [t.type, t._count._all])),
      },
      data: rows.map((p) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        brand: p.brand,
        type: p.type,
        tiers: priceTiers(p.pricing),
        extraDaySatang: p.extraDaySatang,
        depositSatang: p.depositSatang,
        replacementValueSatang: p.replacementValueSatang,
        isActive: p.isActive,
        imageCount: p.imageKeys.length,
        updatedAt: p.updatedAt.toISOString(),
        units: units.get(p.id) ?? { available: 0, total: 0 },
        accessories: p.compatibleAccessories,
      })),
    };
  }

  // ───────── เช่ากล้อง: เครื่องในสต็อก (สิทธิ์จำกัด CATALOG_ONLY ห้าม) ─────────
  @Get('rental-units')
  @RequireModule('rental-units')
  @RequirePermission('rentals')
  async rentalUnits(@CurrentAdmin() admin: AuthAdmin, @Query('status') status?: string) {
    requireAccess(admin, 'rentals', { deny: ['CATALOG_ONLY'] });
    const s = pickEnum(UnitStatus, status);
    const now = this.clock.now();
    const [rows, grouped] = await Promise.all([
      this.prisma.db.rentalUnit.findMany({
        where: s ? { status: s } : {},
        orderBy: [{ product: { name: 'asc' } }, { serialNo: 'asc' }],
        take: 100,
        select: {
          id: true,
          serialNo: true,
          condition: true,
          status: true,
          notes: true,
          product: { select: { id: true, name: true, brand: true, type: true } },
          branch: { select: { id: true, name: true } },
          bookings: {
            where: { status: { in: ACTIVE_RENTAL }, bufferEndAt: { gte: now } },
            orderBy: { startAt: 'asc' },
            take: 1,
            select: { bookingNo: true, status: true, startAt: true, endAt: true },
          },
          _count: { select: { bookings: true } },
        },
      }),
      this.prisma.db.rentalUnit.groupBy({ by: ['status'], _count: { _all: true } }),
    ]);
    const onRent = await this.prisma.db.rentalUnit.count({
      where: { bookings: { some: { status: { in: ['ACTIVE', 'OVERDUE'] } } } },
    });
    return {
      stats: { ...countBy(UnitStatus, grouped), onRent },
      data: rows.map((u) => {
        const next = u.bookings[0];
        return {
          id: u.id,
          serialNo: u.serialNo,
          condition: u.condition,
          status: u.status,
          notes: u.notes,
          product: u.product,
          branch: u.branch,
          totalBookings: u._count.bookings,
          nextBooking: next
            ? {
                bookingNo: next.bookingNo,
                status: next.status,
                startAt: next.startAt.toISOString(),
                endAt: next.endAt.toISOString(),
              }
            : null,
        };
      }),
    };
  }

  // ───────── เช่ากล้อง: การจอง + ปฏิทินรับ-คืน (สิทธิ์จำกัด CATALOG_ONLY ห้าม) ─────────
  @Get('rental-bookings')
  @RequireModule('rental-bookings')
  @RequirePermission('rentals')
  async rentalBookings(@CurrentAdmin() admin: AuthAdmin, @Query('status') status?: string) {
    requireAccess(admin, 'rentals', { deny: ['CATALOG_ONLY'] });
    const s = pickEnum(RentalStatus, status);
    const now = this.clock.now();
    const horizon = new Date(now.getTime() + 14 * DAY_MS);
    const select = {
      id: true,
      bookingNo: true,
      status: true,
      startAt: true,
      endAt: true,
      deliveryMethod: true,
      pickedUpAt: true,
      returnedAt: true,
      lateFeeSatang: true,
      damageFeeSatang: true,
      createdAt: true,
      user: { select: { id: true, displayName: true } },
      unit: { select: { serialNo: true, product: { select: { name: true, brand: true } } } },
      branch: { select: { name: true } },
      _count: { select: { inspections: true } },
    } satisfies Prisma.RentalBookingSelect;
    type Row = Prisma.RentalBookingGetPayload<{ select: typeof select }>;
    const [rows, grouped, pickups, returns] = await Promise.all([
      this.prisma.db.rentalBooking.findMany({
        where: s ? { status: s } : {},
        orderBy: { startAt: 'desc' },
        take: 100,
        select,
      }),
      this.prisma.db.rentalBooking.groupBy({ by: ['status'], _count: { _all: true } }),
      // ปฏิทิน 14 วันข้างหน้า: นัดรับเครื่อง (ยังไม่รับ) + กำหนดคืน (ยังไม่คืน)
      this.prisma.db.rentalBooking.findMany({
        where: {
          status: { in: ['CONFIRMED', 'READY_FOR_PICKUP'] },
          startAt: { gte: new Date(now.getTime() - DAY_MS), lte: horizon },
        },
        orderBy: { startAt: 'asc' },
        take: 100,
        select,
      }),
      this.prisma.db.rentalBooking.findMany({
        where: { status: { in: ['ACTIVE', 'OVERDUE'] }, endAt: { lte: horizon } },
        orderBy: { endAt: 'asc' },
        take: 100,
        select,
      }),
    ]);
    const map = (b: Row) => ({
      id: b.id,
      bookingNo: b.bookingNo,
      status: b.status,
      startAt: b.startAt.toISOString(),
      endAt: b.endAt.toISOString(),
      deliveryMethod: b.deliveryMethod,
      pickedUpAt: iso(b.pickedUpAt),
      returnedAt: iso(b.returnedAt),
      lateFeeSatang: b.lateFeeSatang,
      damageFeeSatang: b.damageFeeSatang,
      createdAt: b.createdAt.toISOString(),
      customer: b.user,
      product: `${b.unit.product.brand} ${b.unit.product.name}`,
      serialNo: b.unit.serialNo,
      branch: b.branch.name,
      inspections: b._count.inspections,
    });
    const calendar = [
      ...pickups.map((b) => ({ kind: 'PICKUP' as const, at: b.startAt.toISOString(), ...map(b) })),
      ...returns.map((b) => ({ kind: 'RETURN' as const, at: b.endAt.toISOString(), ...map(b) })),
    ].sort((a, b) => a.at.localeCompare(b.at));
    const byStatus = countBy(RentalStatus, grouped);
    return {
      stats: {
        byStatus,
        total: Object.values<number>(byStatus).reduce((a, b) => a + b, 0),
        upcomingPickups: pickups.length,
        returnsDue: returns.length,
        overdue: returns.filter((b) => b.status === 'OVERDUE' || b.endAt < now).length,
      },
      calendar,
      data: rows.map(map),
    };
  }

  // ───────── ฝากขาย (สิทธิ์จำกัด DISPUTES_ONLY ห้ามดูรายการ/คิวตรวจ) ─────────
  private async resaleCapPct() {
    return Number(await this.settings.get('resale.priceCapPercent'));
  }

  private readonly resaleSelect = {
    id: true,
    source: true,
    status: true,
    sectionLabel: true,
    rowLabel: true,
    seatLabel: true,
    quantity: true,
    faceValueSatang: true,
    askPriceSatang: true,
    sellerFeeSatang: true,
    buyerFeeSatang: true,
    payoutSatang: true,
    purchasedFrom: true,
    rejectReason: true,
    cancelledBy: true,
    reviewedAt: true,
    createdAt: true,
    updatedAt: true,
    seller: { select: { id: true, displayName: true, kycStatus: true } },
    eventListing: { select: { id: true, title: true, venueName: true, resalePriceCapPct: true } },
    showtime: { select: { id: true, startsAt: true, label: true } },
    _count: { select: { evidence: true } },
  } satisfies Prisma.ResaleListingSelect;

  private mapResale(
    r: Prisma.ResaleListingGetPayload<{ select: BackofficeCustomersController['resaleSelect'] }>,
    defaultCap: number,
  ) {
    const capPct = r.eventListing.resalePriceCapPct ?? defaultCap;
    return {
      id: r.id,
      source: r.source,
      verified: r.source === 'VIA_TRION',
      status: r.status,
      event: {
        id: r.eventListing.id,
        title: r.eventListing.title,
        venue: r.eventListing.venueName,
      },
      showtime: {
        id: r.showtime.id,
        startsAt: r.showtime.startsAt.toISOString(),
        label: r.showtime.label,
      },
      section: r.sectionLabel,
      row: r.rowLabel,
      seat: r.seatLabel,
      quantity: r.quantity,
      faceValueSatang: r.faceValueSatang,
      askPriceSatang: r.askPriceSatang,
      sellerFeeSatang: r.sellerFeeSatang,
      buyerFeeSatang: r.buyerFeeSatang,
      payoutSatang: r.payoutSatang,
      // % ของราคาหน้าบัตร (ปัดลง) เทียบเพดาน capPct
      pricePct:
        r.faceValueSatang > 0 ? Math.floor((r.askPriceSatang * 100) / r.faceValueSatang) : 0,
      capPct,
      overCap: r.askPriceSatang * 100 > r.faceValueSatang * capPct,
      purchasedFrom: r.purchasedFrom,
      rejectReason: r.rejectReason,
      cancelledBy: r.cancelledBy,
      reviewedAt: iso(r.reviewedAt),
      createdAt: r.createdAt.toISOString(),
      seller: r.seller,
      evidenceCount: r._count.evidence,
    };
  }

  @Get('resale-listings')
  @RequireModule('resale-listings')
  @RequirePermission('resale')
  async resaleListings(
    @CurrentAdmin() admin: AuthAdmin,
    @Query('status') status?: string,
    @Query('source') source?: string,
  ) {
    requireAccess(admin, 'resale', { deny: ['DISPUTES_ONLY'] });
    const s = pickEnum(ResaleStatus, status);
    const src = source === 'VIA_TRION' || source === 'EXTERNAL' ? source : undefined;
    const [rows, grouped, bySource, cap] = await Promise.all([
      this.prisma.db.resaleListing.findMany({
        where: { ...(s ? { status: s } : {}), ...(src ? { source: src } : {}) },
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: this.resaleSelect,
      }),
      this.prisma.db.resaleListing.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.db.resaleListing.groupBy({ by: ['source'], _count: { _all: true } }),
      this.resaleCapPct(),
    ]);
    return {
      stats: {
        byStatus: countBy(ResaleStatus, grouped),
        verified: bySource.find((g) => g.source === 'VIA_TRION')?._count._all ?? 0,
        external: bySource.find((g) => g.source === 'EXTERNAL')?._count._all ?? 0,
        defaultCapPct: cap,
      },
      data: rows.map((r) => this.mapResale(r, cap)),
    };
  }

  @Get('resale-review')
  @RequireModule('resale-review')
  @RequirePermission('resale')
  async resaleReview(@CurrentAdmin() admin: AuthAdmin) {
    requireAccess(admin, 'resale', { deny: ['DISPUTES_ONLY'] });
    const now = this.clock.now();
    const since = new Date(now.getTime() - 30 * DAY_MS);
    const [rows, cap, approved30d, rejected30d] = await Promise.all([
      this.prisma.db.resaleListing.findMany({
        where: { status: 'PENDING_REVIEW' },
        orderBy: { createdAt: 'asc' },
        take: 100,
        select: {
          ...this.resaleSelect,
          // หลักฐาน: บอกแค่ประเภท/ผู้อัปโหลด/เวลา — fileKey อยู่ private bucket เปิดผ่าน signed URL (P13)
          evidence: {
            orderBy: { createdAt: 'asc' },
            select: { id: true, kind: true, uploadedBy: true, createdAt: true },
          },
        },
      }),
      this.resaleCapPct(),
      this.prisma.db.resaleListing.count({
        where: { reviewedAt: { gte: since }, status: { not: 'REJECTED' } },
      }),
      this.prisma.db.resaleListing.count({
        where: { reviewedAt: { gte: since }, status: 'REJECTED' },
      }),
    ]);
    const data = rows.map((r) => {
      const waitingHours = Math.floor((now.getTime() - r.createdAt.getTime()) / 3_600_000);
      return {
        ...this.mapResale(r, cap),
        waitingHours,
        slaBreached: waitingHours >= REVIEW_SLA_HOURS,
        evidence: r.evidence.map((e) => ({
          id: e.id,
          kind: e.kind,
          uploadedBy: e.uploadedBy,
          createdAt: e.createdAt.toISOString(),
        })),
      };
    });
    return {
      stats: {
        pending: data.length,
        slaBreached: data.filter((d) => d.slaBreached).length,
        overCap: data.filter((d) => d.overCap).length,
        approved30d,
        rejected30d,
        slaHours: REVIEW_SLA_HOURS,
      },
      data,
    };
  }

  // ───────── ข้อพิพาท ─────────
  @Get('disputes')
  @RequireModule('disputes')
  @RequirePermission('resale')
  async disputes(@Query('status') status?: string, @Query('kind') kind?: string) {
    const s = pickEnum(DisputeStatus, status);
    const kindWhere: Prisma.DisputeWhereInput =
      kind === 'RESALE'
        ? { listingId: { not: null } }
        : kind === 'RENTAL'
          ? { rentalBookingId: { not: null } }
          : kind === 'BOOKING'
            ? { bookingRequestId: { not: null } }
            : {};
    const [rows, grouped] = await Promise.all([
      this.prisma.db.dispute.findMany({
        where: { ...(s ? { status: s } : {}), ...kindWhere },
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: {
          id: true,
          listingId: true,
          rentalBookingId: true,
          bookingRequestId: true,
          openedById: true,
          reason: true,
          details: true,
          status: true,
          resolution: true,
          createdAt: true,
          resolvedAt: true,
          listing: { select: { id: true, eventListing: { select: { title: true } } } },
          rentalBooking: { select: { bookingNo: true } },
          bookingRequest: { select: { requestNo: true } },
        },
      }),
      this.prisma.db.dispute.groupBy({ by: ['status'], _count: { _all: true } }),
    ]);
    const openers = await this.prisma.db.user.findMany({
      where: { id: { in: [...new Set(rows.map((r) => r.openedById))] } },
      select: { id: true, displayName: true },
    });
    const name = new Map(openers.map((u) => [u.id, u.displayName]));
    const byStatus = countBy(DisputeStatus, grouped);
    return {
      stats: {
        byStatus,
        open: byStatus.OPEN + byStatus.UNDER_REVIEW,
        total: Object.values<number>(byStatus).reduce((a, b) => a + b, 0),
      },
      data: rows.map((d) => ({
        id: d.id,
        kind: disputeKind(d),
        reference:
          d.listing?.eventListing.title ??
          d.rentalBooking?.bookingNo ??
          d.bookingRequest?.requestNo ??
          null,
        listingId: d.listingId,
        reason: d.reason,
        details: d.details,
        status: d.status,
        resolution: d.resolution,
        openedBy: { id: d.openedById, displayName: name.get(d.openedById) ?? null },
        createdAt: d.createdAt.toISOString(),
        resolvedAt: iso(d.resolvedAt),
      })),
    };
  }
}
