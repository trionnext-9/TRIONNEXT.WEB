import { Controller, Get, Inject, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { type Clock, ErrorCode } from '@trionnext/shared';

import { ApiException } from '../../common/api-exception';
import { AuthGuard, type AuthUser, CurrentUser } from '../../common/auth';
import { CLOCK } from '../../common/clock';
import { PrismaService } from '../../infra/prisma.service';

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);
/** เบอร์โทร: แสดงแค่ 4 ตัวท้าย (PDPA — กันข้อมูลหลุดเวลาแชร์หน้าจอ) */
const maskPhone = (p: string | null) => (p ? `•••• ${p.slice(-4)}` : null);
/** IP ของอุปกรณ์: ซ่อนส่วนท้าย (พอให้จำได้ว่าเครือข่ายไหน) */
const maskIp = (ip: string | null) => {
  if (!ip) return null;
  if (ip.includes('.')) return ip.split('.').slice(0, 3).concat('x').join('.');
  return `${ip.split(':').slice(0, 3).join(':')}:…`;
};
/** ledger ของผู้ใช้เป็นบัญชีหนี้สิน (credit-normal): ยอด = ΣCREDIT − ΣDEBIT */
const WALLET_TYPES = ['USER_AVAILABLE', 'USER_PENDING', 'USER_DEPOSIT_HELD'] as const;

/**
 * หน้าบัญชีลูกค้า (อ่านอย่างเดียว): ข้อมูลของ "ผู้ใช้ที่ล็อกอิน" เท่านั้น — กรอง userId ทุก query (กัน IDOR)
 * ไม่คืน *Enc, token ของ gateway, hash ของ refresh token หรือ key ไฟล์ KYC
 * (GET /me, /me/tickets อยู่ใน account module; /me/requests อยู่ใน agent module)
 */
@ApiTags('account')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('me')
export class MePortalController {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  // ───────── การเช่า ─────────
  @Get('rentals')
  async rentals(@CurrentUser() user: AuthUser) {
    const rows = await this.prisma.db.rentalBooking.findMany({
      where: { userId: user.id },
      orderBy: { startAt: 'desc' },
      take: 100,
      include: {
        unit: { select: { product: { select: { slug: true, name: true, brand: true, type: true } } } },
        branch: { select: { name: true } },
        order: { select: { orderNo: true, totalSatang: true, depositSatang: true, status: true } },
      },
    });
    return {
      data: rows.map((b) => ({
        bookingNo: b.bookingNo,
        status: b.status,
        product: b.unit.product,
        branchName: b.branch.name,
        deliveryMethod: b.deliveryMethod,
        startAt: b.startAt.toISOString(),
        endAt: b.endAt.toISOString(),
        pickedUpAt: iso(b.pickedUpAt),
        returnedAt: iso(b.returnedAt),
        lateFeeSatang: b.lateFeeSatang,
        damageFeeSatang: b.damageFeeSatang,
        depositRefundSatang: b.depositRefundSatang,
        depositRefundTo: b.depositRefundTo,
        order: b.order,
        createdAt: b.createdAt.toISOString(),
      })),
    };
  }

  // ───────── ฝากขาย (ผู้ขาย) ─────────
  @Get('resales')
  async resales(@CurrentUser() user: AuthUser) {
    const rows = await this.prisma.db.resaleListing.findMany({
      where: { sellerId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        eventListing: { select: { slug: true, title: true, venueName: true } },
        showtime: { select: { label: true, startsAt: true } },
      },
    });
    return {
      data: rows.map((r) => ({
        id: r.id,
        status: r.status,
        source: r.source,
        event: r.eventListing,
        showtime: { label: r.showtime.label, startsAt: r.showtime.startsAt.toISOString() },
        sectionLabel: r.sectionLabel,
        rowLabel: r.rowLabel,
        seatLabel: r.seatLabel,
        quantity: r.quantity,
        faceValueSatang: r.faceValueSatang,
        askPriceSatang: r.askPriceSatang,
        sellerFeeSatang: r.sellerFeeSatang,
        payoutSatang: r.payoutSatang,
        rejectReason: r.rejectReason,
        // ผู้ซื้อ: บอกแค่สถานะ ไม่เปิดเผยตัวตนผู้ซื้อให้ผู้ขาย
        hasBuyer: r.buyerId != null,
        deliverBy: iso(r.deliverBy),
        deliveredAt: iso(r.deliveredAt),
        buyerConfirmedAt: iso(r.buyerConfirmedAt),
        completedAt: iso(r.completedAt),
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }

  // ───────── ออเดอร์ & ใบเสร็จ ─────────
  @Get('orders')
  async orders(@CurrentUser() user: AuthUser) {
    const rows = await this.prisma.db.order.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        bookingRequest: { select: { requestNo: true, listing: { select: { title: true } } } },
        payments: { select: { status: true, refunds: { select: { status: true, amountSatang: true } } } },
        _count: { select: { items: true } },
      },
    });
    return {
      data: rows.map((o) => {
        const refunds = o.payments.flatMap((p) => p.refunds);
        return {
          orderNo: o.orderNo,
          type: o.type,
          purpose: o.purpose,
          status: o.status,
          totalSatang: o.totalSatang,
          createdAt: o.createdAt.toISOString(),
          paidAt: iso(o.paidAt),
          itemCount: o._count.items,
          title: o.bookingRequest?.listing?.title ?? null,
          requestNo: o.bookingRequest?.requestNo ?? null,
          refund: refunds.length
            ? {
                count: refunds.length,
                latestStatus: refunds[refunds.length - 1]!.status,
                amountSatang: refunds.reduce((s, r) => s + r.amountSatang, 0),
              }
            : null,
        };
      }),
    };
  }

  @Get('orders/:orderNo')
  async order(@CurrentUser() user: AuthUser, @Param('orderNo') orderNo: string) {
    // findFirst + userId: order ของคนอื่นตอบ 404 เหมือนไม่มีอยู่ (ไม่บอกว่ามีเลขนี้)
    const o = await this.prisma.db.order.findFirst({
      where: { orderNo, userId: user.id },
      include: {
        items: { orderBy: { id: 'asc' } },
        payments: { orderBy: { createdAt: 'asc' }, include: { refunds: { orderBy: { createdAt: 'asc' } } } },
        coupon: { select: { code: true } },
        bookingRequest: { select: { requestNo: true, listing: { select: { title: true } } } },
        rentalBooking: { select: { bookingNo: true } },
      },
    });
    if (!o) throw new ApiException(ErrorCode.NOT_FOUND);
    return {
      orderNo: o.orderNo,
      type: o.type,
      purpose: o.purpose,
      status: o.status,
      subtotalSatang: o.subtotalSatang,
      feeSatang: o.feeSatang,
      discountSatang: o.discountSatang,
      depositSatang: o.depositSatang,
      shippingSatang: o.shippingSatang,
      walletUsedSatang: o.walletUsedSatang,
      totalSatang: o.totalSatang,
      couponCode: o.coupon?.code ?? null,
      hasTaxInvoiceInfo: o.taxInvoiceInfo != null,
      createdAt: o.createdAt.toISOString(),
      paidAt: iso(o.paidAt),
      holdExpiresAt: o.holdExpiresAt.toISOString(),
      title: o.bookingRequest?.listing?.title ?? null,
      requestNo: o.bookingRequest?.requestNo ?? null,
      rentalBookingNo: o.rentalBooking?.bookingNo ?? null,
      items: o.items.map((i) => ({
        id: i.id,
        kind: i.kind,
        description: i.description,
        quantity: i.quantity,
        unitPriceSatang: i.unitPriceSatang,
        feeSatang: i.feeSatang,
        totalSatang: i.totalSatang,
      })),
      payments: o.payments.map((p) => ({
        id: p.id,
        provider: p.provider,
        method: p.method,
        amountSatang: p.amountSatang,
        status: p.status,
        paidAt: iso(p.paidAt),
        createdAt: p.createdAt.toISOString(),
      })),
      refunds: o.payments.flatMap((p) =>
        p.refunds.map((r) => ({
          id: r.id,
          amountSatang: r.amountSatang,
          reason: r.reason,
          status: r.status,
          toWallet: r.toWallet,
          createdAt: r.createdAt.toISOString(),
          updatedAt: r.updatedAt.toISOString(),
        })),
      ),
    };
  }

  // ───────── Wallet (คำนวณจาก ledger เท่านั้น) ─────────
  @Get('wallet')
  async wallet(@CurrentUser() user: AuthUser) {
    // บัญชี ledger ของผู้ใช้คนนี้เท่านั้น (ownerKey = userId)
    const accounts = await this.prisma.db.ledgerAccount.findMany({
      where: { userId: user.id, ownerKey: user.id, type: { in: [...WALLET_TYPES] } },
      select: { id: true, type: true },
    });
    const accountIds = accounts.map((a) => a.id);
    const [sums, entries] = await Promise.all([
      this.prisma.db.ledgerEntry.groupBy({
        by: ['accountId', 'direction'],
        where: { accountId: { in: accountIds } },
        _sum: { amountSatang: true },
      }),
      this.prisma.db.ledgerEntry.findMany({
        where: { accountId: { in: accountIds } },
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: {
          account: { select: { type: true } },
          transaction: { select: { kind: true, referenceType: true, memo: true } },
        },
      }),
    ]);
    const typeOf = new Map(accounts.map((a) => [a.id, a.type]));
    const balance = { available: 0, pending: 0, held: 0 };
    const key = { USER_AVAILABLE: 'available', USER_PENDING: 'pending', USER_DEPOSIT_HELD: 'held' } as const;
    for (const s of sums) {
      const type = typeOf.get(s.accountId);
      if (!type || !(type in key)) continue;
      const amt = Number(s._sum.amountSatang ?? 0n);
      balance[key[type as keyof typeof key]] += s.direction === 'CREDIT' ? amt : -amt;
    }
    return {
      balance: { availableSatang: balance.available, pendingSatang: balance.pending, heldSatang: balance.held },
      hasLedger: accounts.length > 0,
      data: entries.map((e) => ({
        id: e.id,
        bucket: key[e.account.type as keyof typeof key],
        // เงินเข้ากระเป๋า = CREDIT ของบัญชีผู้ใช้
        signedAmountSatang: e.direction === 'CREDIT' ? Number(e.amountSatang) : -Number(e.amountSatang),
        kind: e.transaction.kind,
        referenceType: e.transaction.referenceType,
        memo: e.transaction.memo,
        createdAt: e.createdAt.toISOString(),
      })),
    };
  }

  // ───────── คูปอง ─────────
  @Get('coupons')
  async coupons(@CurrentUser() user: AuthUser) {
    const [collected, redemptions] = await Promise.all([
      this.prisma.db.userCoupon.findMany({
        where: { userId: user.id },
        orderBy: { collectedAt: 'desc' },
        take: 100,
        include: { coupon: true },
      }),
      this.prisma.db.couponRedemption.groupBy({
        by: ['couponId'],
        where: { userId: user.id },
        _count: { _all: true },
        _max: { createdAt: true },
      }),
    ]);
    const used = new Map(redemptions.map((r) => [r.couponId, r]));
    const now = this.clock.now();
    return {
      data: collected.map(({ coupon: c, collectedAt }) => {
        const r = used.get(c.id);
        const usedCount = r?._count._all ?? 0;
        const state =
          usedCount >= c.perUserLimit
            ? 'USED'
            : c.endsAt <= now || !c.isActive
              ? 'EXPIRED'
              : c.startsAt > now
                ? 'UPCOMING'
                : 'AVAILABLE';
        return {
          code: c.code,
          type: c.type,
          value: c.value,
          maxDiscountSatang: c.maxDiscountSatang,
          minSpendSatang: c.minSpendSatang,
          appliesTo: c.appliesTo,
          startsAt: c.startsAt.toISOString(),
          endsAt: c.endsAt.toISOString(),
          perUserLimit: c.perUserLimit,
          usedCount,
          lastUsedAt: iso(r?._max.createdAt),
          collectedAt: collectedAt.toISOString(),
          state,
        };
      }),
    };
  }

  // ───────── วิธีชำระเงิน (brand + last4 เท่านั้น ไม่คืน providerToken) ─────────
  @Get('payment-methods')
  async paymentMethods(@CurrentUser() user: AuthUser) {
    const rows = await this.prisma.db.savedPaymentMethod.findMany({
      where: { userId: user.id },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
      take: 20,
      select: {
        id: true,
        provider: true,
        brand: true,
        last4: true,
        expMonth: true,
        expYear: true,
        isDefault: true,
        createdAt: true,
      },
    });
    return { data: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })) };
  }

  // ───────── บัญชีธนาคาร (last4 เท่านั้น ไม่คืน accountNumberEnc) ─────────
  @Get('bank-accounts')
  async bankAccounts(@CurrentUser() user: AuthUser) {
    const [u, rows] = await Promise.all([
      this.prisma.db.user.findUnique({ where: { id: user.id }, select: { kycStatus: true } }),
      this.prisma.db.bankAccount.findMany({
        where: { userId: user.id },
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
        take: 20,
        select: {
          id: true,
          bankCode: true,
          accountName: true,
          accountLast4: true,
          isDefault: true,
          verifiedAt: true,
          createdAt: true,
        },
      }),
    ]);
    return {
      kycStatus: u?.kycStatus ?? 'NONE',
      data: rows.map((r) => ({ ...r, verifiedAt: iso(r.verifiedAt), createdAt: r.createdAt.toISOString() })),
    };
  }

  // ───────── การแจ้งเตือน ─────────
  @Get('notifications')
  async notifications(@CurrentUser() user: AuthUser) {
    const [rows, unread, prefs] = await Promise.all([
      this.prisma.db.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.db.notification.count({ where: { userId: user.id, readAt: null } }),
      this.prisma.db.notificationPreference.findMany({
        where: { userId: user.id },
        select: { category: true, channel: true, enabled: true },
      }),
    ]);
    return {
      stats: { unread },
      data: rows.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        body: n.body,
        link: n.link,
        readAt: iso(n.readAt),
        createdAt: n.createdAt.toISOString(),
      })),
      preferences: prefs,
    };
  }

  // ───────── รายการติดตาม ─────────
  @Get('wishlist')
  async wishlist(@CurrentUser() user: AuthUser) {
    const rows = await this.prisma.db.wishlistItem.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    const ids = (type: string) => rows.filter((r) => r.targetType === type).map((r) => r.targetId);
    const [events, products] = await Promise.all([
      this.prisma.db.eventListing.findMany({
        where: { id: { in: ids('EVENT') }, deletedAt: null, kind: 'CURATED' },
        select: { id: true, slug: true, title: true, venueName: true, onSaleAt: true, status: true },
      }),
      this.prisma.db.rentalProduct.findMany({
        where: { id: { in: ids('RENTAL_PRODUCT') }, deletedAt: null },
        select: { id: true, slug: true, name: true, brand: true, type: true, isActive: true },
      }),
    ]);
    const ev = new Map(events.map((e) => [e.id, e]));
    const pr = new Map(products.map((p) => [p.id, p]));
    return {
      data: rows.map((w) => {
        const e = w.targetType === 'EVENT' ? ev.get(w.targetId) : undefined;
        const p = w.targetType === 'RENTAL_PRODUCT' ? pr.get(w.targetId) : undefined;
        return {
          id: w.id,
          targetType: w.targetType,
          createdAt: w.createdAt.toISOString(),
          event: e ? { ...e, onSaleAt: e.onSaleAt.toISOString() } : null,
          product: p ?? null,
        };
      }),
    };
  }

  // ───────── โปรไฟล์ ─────────
  @Get('profile')
  async profile(@CurrentUser() user: AuthUser) {
    const u = await this.prisma.db.user.findUnique({ where: { id: user.id } });
    if (!u) throw new ApiException(ErrorCode.UNAUTHENTICATED);
    return {
      displayName: u.displayName,
      firstName: u.firstName,
      lastName: u.lastName,
      email: u.email,
      emailVerified: u.emailVerifiedAt != null,
      phone: maskPhone(u.phone),
      phoneVerified: u.phoneVerifiedAt != null,
      locale: u.locale,
      kycStatus: u.kycStatus,
      createdAt: u.createdAt.toISOString(),
      lastLoginAt: iso(u.lastLoginAt),
    };
  }

  // ───────── ยืนยันตัวตน (KYC): สถานะ + เลขบัตร 4 หลักท้าย — ไม่คืน nationalIdEnc / key รูป ─────────
  @Get('verify')
  async verify(@CurrentUser() user: AuthUser) {
    const [u, latest] = await Promise.all([
      this.prisma.db.user.findUnique({ where: { id: user.id }, select: { kycStatus: true } }),
      this.prisma.db.kycSubmission.findFirst({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        select: {
          status: true,
          fullNameTh: true,
          fullNameEn: true,
          nationalIdLast4: true,
          rejectReason: true,
          reviewedAt: true,
          createdAt: true,
        },
      }),
    ]);
    return {
      kycStatus: u?.kycStatus ?? 'NONE',
      latest: latest
        ? { ...latest, reviewedAt: iso(latest.reviewedAt), createdAt: latest.createdAt.toISOString() }
        : null,
    };
  }

  // ───────── สมุดที่อยู่ ─────────
  @Get('addresses')
  async addresses(@CurrentUser() user: AuthUser) {
    const rows = await this.prisma.db.address.findMany({
      where: { userId: user.id },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
      take: 20,
    });
    return {
      data: rows.map((a) => ({
        id: a.id,
        label: a.label,
        recipient: a.recipient,
        phone: maskPhone(a.phone),
        line1: a.line1,
        line2: a.line2,
        subdistrict: a.subdistrict,
        district: a.district,
        province: a.province,
        postalCode: a.postalCode,
        taxIdLast4: a.taxId ? a.taxId.slice(-4) : null,
        isDefault: a.isDefault,
      })),
    };
  }

  // ───────── ตั้งค่า: ภาษา, วิธีเข้าสู่ระบบ, ความยินยอม, อุปกรณ์ ─────────
  @Get('settings')
  async settings(@CurrentUser() user: AuthUser) {
    const [u, logins, consents, sessions] = await Promise.all([
      this.prisma.db.user.findUnique({
        where: { id: user.id },
        select: { locale: true, passwordHash: true },
      }),
      this.prisma.db.authAccount.findMany({
        where: { userId: user.id },
        select: { provider: true, createdAt: true },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.db.consent.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: { type: true, version: true, granted: true, createdAt: true },
      }),
      this.prisma.db.session.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: { id: true, userAgent: true, ip: true, createdAt: true, expiresAt: true, revokedAt: true },
      }),
    ]);
    const now = this.clock.now();
    return {
      locale: u?.locale ?? 'th',
      // บอกแค่ว่ามีรหัสผ่านหรือไม่ — ไม่ส่ง hash
      hasPassword: u?.passwordHash != null,
      logins: logins.map((l) => ({ provider: l.provider, createdAt: l.createdAt.toISOString() })),
      consents: consents.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() })),
      sessions: sessions.map((s) => ({
        id: s.id,
        userAgent: s.userAgent,
        ip: maskIp(s.ip),
        createdAt: s.createdAt.toISOString(),
        expiresAt: s.expiresAt.toISOString(),
        active: s.revokedAt == null && s.expiresAt > now,
      })),
    };
  }
}
