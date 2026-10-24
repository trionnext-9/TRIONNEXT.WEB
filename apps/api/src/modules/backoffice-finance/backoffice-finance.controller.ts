import { Controller, Get, Inject, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  BookingRequestStatus,
  OrderStatus,
  OrderType,
  PaymentStatus,
  PayoutStatus,
  type Prisma,
  RefundStatus,
} from '@trionnext/db';
import { accessOf, can, type Clock, ErrorCode } from '@trionnext/shared';

import { ApiException } from '../../common/api-exception';
import {
  AdminAuthGuard,
  type AuthAdmin,
  CurrentAdmin,
  RequireModule,
  RequirePermission,
} from '../../common/auth';
import { CLOCK } from '../../common/clock';
import { PrismaService } from '../../infra/prisma.service';

/** ค่าจาก query string ต้องอยู่ใน enum เท่านั้น (ค่าแปลกปลอม = ไม่กรอง ไม่ส่งต่อให้ Prisma) */
const pick = <T extends string>(values: Record<string, T>, v?: string): T | undefined =>
  v && (Object.values(values) as string[]).includes(v) ? (v as T) : undefined;

const iso = (d: Date | null | undefined) => d?.toISOString() ?? null;

/** เลขอ้างอิงของ gateway แสดงแค่ท้าย 6 ตัว (ไม่ใช่ข้อมูลบัตร แต่ไม่จำเป็นต้องเห็นเต็มในหน้าจอ) */
const maskRef = (r: string | null) => (r ? `…${r.slice(-6)}` : null);

const BKK_OFFSET_MS = 7 * 60 * 60 * 1000;
/** วันที่ตามเวลาไทย (YYYY-MM-DD) — ข้อมูลเก็บ UTC แบ่งวันตาม Asia/Bangkok */
const bkkDay = (d: Date) => new Date(d.getTime() + BKK_OFFSET_MS).toISOString().slice(0, 10);

/** สถานะออเดอร์ที่นับว่ารับเงินแล้ว */
const PAID_ORDER: OrderStatus[] = [
  'PAID',
  'FULFILLED',
  'REFUND_REQUESTED',
  'PARTIALLY_REFUNDED',
  'REFUNDED',
];
/** คำขอกดแทนที่ "ได้บัตร" / "ไม่ได้บัตร" (ใช้คิดอัตราสำเร็จ — งานที่ยังไม่จบไม่นับ) */
const BOOKING_SUCCESS: BookingRequestStatus[] = ['SECURED', 'DELIVERED', 'COMPLETED', 'DISPUTED'];
const BOOKING_FAIL: BookingRequestStatus[] = ['FAILED', 'REFUNDED'];

/**
 * ดึงเฉพาะฟิลด์ที่ปลอดภัยจาก raw webhook payload (ห้ามส่ง payload ทั้งก้อน — อาจมีข้อมูลบัตร)
 * รองรับรูปแบบ { data: { id, amount, status } } (Omise) และ { data: { object: {...} } }
 */
function safeEventFields(payload: Prisma.JsonValue) {
  const obj = (v: unknown): Record<string, unknown> | null =>
    v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  const root = obj(payload);
  const data = obj(root?.data);
  const target = obj(data?.object) ?? data ?? root;
  const amount = target?.amount;
  const status = target?.status;
  const id = target?.id;
  return {
    amountSatang: typeof amount === 'number' && Number.isInteger(amount) ? amount : null,
    chargeStatus: typeof status === 'string' ? status.slice(0, 40) : null,
    chargeId: typeof id === 'string' ? id : null,
  };
}

/**
 * หลังบ้าน (อ่านอย่างเดียว): การเงิน (ออเดอร์, ชำระเงิน, คืนเงิน, payout, กระทบยอด, ปรับยอด, รายงาน)
 * ทุก endpoint ต้องมี @RequirePermission(...) — guard ตรวจสิทธิ์จาก DB ทุก request
 * ยกเว้น refunds ที่เข้าได้ด้วย refundCreate หรือ refundApprove (ตรวจเองใน handler)
 * เงินทุกค่าเป็นสตางค์ (Int) — ไม่มีการคำนวณทศนิยมกับยอดเงิน
 */
@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(AdminAuthGuard)
@Controller('admin')
export class BackofficeFinanceController {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** ชื่อทีมงานจาก id (maker/checker/ผู้สร้าง batch) — ไม่มี relation ใน schema จึง lookup แยก */
  private async adminNames(ids: (string | null | undefined)[]) {
    const uniq = [...new Set(ids.filter((x): x is string => !!x))];
    if (uniq.length === 0) return new Map<string, string>();
    const rows = await this.prisma.db.adminUser.findMany({
      where: { id: { in: uniq } },
      select: { id: true, name: true },
    });
    return new Map(rows.map((r) => [r.id, r.name]));
  }

  private async userNames(ids: string[]) {
    const uniq = [...new Set(ids)];
    if (uniq.length === 0) return new Map<string, { displayName: string; email: string | null }>();
    const rows = await this.prisma.db.user.findMany({
      where: { id: { in: uniq } },
      select: { id: true, displayName: true, email: true },
    });
    return new Map(rows.map((r) => [r.id, { displayName: r.displayName, email: r.email }]));
  }

  // ───────── ออเดอร์ ─────────
  @Get('orders')
  @RequireModule('orders')
  @RequirePermission('orders')
  async orders(
    @Query('status') statusQ?: string,
    @Query('type') typeQ?: string,
    @Query('q') q?: string,
  ) {
    const status = pick(OrderStatus, statusQ);
    const type = pick(OrderType, typeQ);
    const term = q?.trim().slice(0, 100);
    const where: Prisma.OrderWhereInput = {
      ...(status ? { status } : {}),
      ...(type ? { type } : {}),
      ...(term
        ? {
            OR: [
              { orderNo: { contains: term, mode: 'insensitive' } },
              { user: { email: { contains: term, mode: 'insensitive' } } },
              { user: { displayName: { contains: term, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const [rows, byStatus, paidAgg] = await Promise.all([
      this.prisma.db.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          user: { select: { id: true, displayName: true, email: true } },
          items: { select: { description: true }, take: 1 },
          bookingRequest: { select: { requestNo: true } },
          _count: { select: { items: true, payments: true } },
        },
      }),
      this.prisma.db.order.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.db.order.aggregate({
        where: { status: { in: PAID_ORDER } },
        _sum: { totalSatang: true },
        _count: { _all: true },
      }),
    ]);
    const countBy = Object.fromEntries(byStatus.map((s) => [s.status, s._count._all]));
    return {
      stats: {
        total: byStatus.reduce((a, s) => a + s._count._all, 0),
        byStatus: countBy,
        paidCount: paidAgg._count._all,
        paidTotalSatang: paidAgg._sum.totalSatang ?? 0,
        pendingPayment: countBy.PENDING_PAYMENT ?? 0,
        refundRequested: countBy.REFUND_REQUESTED ?? 0,
      },
      data: rows.map((o) => ({
        id: o.id,
        orderNo: o.orderNo,
        type: o.type,
        purpose: o.purpose,
        status: o.status,
        customer: { id: o.user.id, displayName: o.user.displayName, email: o.user.email },
        itemCount: o._count.items,
        firstItem: o.items[0]?.description ?? null,
        requestNo: o.bookingRequest?.requestNo ?? null,
        paymentCount: o._count.payments,
        totalSatang: o.totalSatang,
        paidAt: iso(o.paidAt),
        createdAt: o.createdAt.toISOString(),
      })),
    };
  }

  @Get('orders/:id')
  @RequireModule('orders')
  @RequirePermission('orders')
  async order(@Param('id') id: string) {
    const o = await this.prisma.db.order.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, displayName: true, email: true } },
        items: true,
        payments: { orderBy: { createdAt: 'asc' }, include: { refunds: true } },
        coupon: { select: { code: true } },
        bookingRequest: { select: { id: true, requestNo: true, status: true } },
        rentalBooking: { select: { id: true, bookingNo: true, status: true } },
        resaleListing: { select: { id: true, status: true } },
      },
    });
    if (!o) throw new ApiException(ErrorCode.NOT_FOUND);
    const refunds = o.payments.flatMap((p) => p.refunds);
    const audits = await this.prisma.db.auditLog.findMany({
      where: { entityType: { in: ['Order', 'order'] }, entityId: o.id },
      orderBy: { createdAt: 'asc' },
      take: 50,
      select: { id: true, action: true, actorType: true, adminId: true, createdAt: true },
    });
    const names = await this.adminNames([
      ...refunds.flatMap((r) => [r.makerAdminId, r.approvedById]),
      ...audits.map((a) => a.adminId),
    ]);

    // timeline รวมจากเวลาที่บันทึกจริง (ไม่สร้างเหตุการณ์ที่ไม่มีในข้อมูล)
    const timeline: { at: string; kind: string; label: string; detail?: string }[] = [
      { at: o.createdAt.toISOString(), kind: 'ORDER', label: 'สร้างออเดอร์' },
    ];
    if (o.paidAt)
      timeline.push({ at: o.paidAt.toISOString(), kind: 'PAID', label: 'ชำระเงินแล้ว' });
    for (const p of o.payments) {
      timeline.push({
        at: p.createdAt.toISOString(),
        kind: 'PAYMENT',
        label: `เริ่มชำระผ่าน ${p.provider} (${p.method})`,
      });
      if (p.paidAt)
        timeline.push({
          at: p.paidAt.toISOString(),
          kind: 'PAYMENT',
          label: 'gateway ยืนยันการชำระ',
        });
      else if (p.status === 'FAILED' || p.status === 'EXPIRED')
        timeline.push({
          at: p.updatedAt.toISOString(),
          kind: 'PAYMENT',
          label: p.status === 'FAILED' ? 'ชำระไม่สำเร็จ' : 'หมดเวลาชำระ',
          detail: p.failureCode ?? undefined,
        });
    }
    for (const r of refunds) {
      timeline.push({
        at: r.createdAt.toISOString(),
        kind: 'REFUND',
        label: 'สร้างคำขอคืนเงิน',
        detail: r.reason,
      });
      if (r.status !== 'REQUESTED')
        timeline.push({
          at: r.updatedAt.toISOString(),
          kind: 'REFUND',
          label: `คืนเงิน: ${r.status}`,
        });
    }
    for (const a of audits)
      timeline.push({
        at: a.createdAt.toISOString(),
        kind: 'AUDIT',
        label: a.action,
        detail: a.adminId ? names.get(a.adminId) : a.actorType,
      });
    timeline.sort((a, b) => a.at.localeCompare(b.at));

    return {
      id: o.id,
      orderNo: o.orderNo,
      type: o.type,
      purpose: o.purpose,
      status: o.status,
      customer: o.user,
      subtotalSatang: o.subtotalSatang,
      feeSatang: o.feeSatang,
      discountSatang: o.discountSatang,
      depositSatang: o.depositSatang,
      shippingSatang: o.shippingSatang,
      walletUsedSatang: o.walletUsedSatang,
      totalSatang: o.totalSatang,
      couponCode: o.coupon?.code ?? null,
      holdExpiresAt: o.holdExpiresAt.toISOString(),
      paidAt: iso(o.paidAt),
      createdAt: o.createdAt.toISOString(),
      request: o.bookingRequest,
      rental: o.rentalBooking,
      resale: o.resaleListing,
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
        chargeRef: maskRef(p.providerChargeId),
        amountSatang: p.amountSatang,
        status: p.status,
        failureCode: p.failureCode,
        paidAt: iso(p.paidAt),
        createdAt: p.createdAt.toISOString(),
      })),
      refunds: refunds.map((r) => ({
        id: r.id,
        amountSatang: r.amountSatang,
        reason: r.reason,
        status: r.status,
        toWallet: r.toWallet,
        requestedByType: r.requestedByType,
        maker: r.makerAdminId ? (names.get(r.makerAdminId) ?? r.makerAdminId) : null,
        checker: r.approvedById ? (names.get(r.approvedById) ?? r.approvedById) : null,
        createdAt: r.createdAt.toISOString(),
      })),
      timeline,
    };
  }

  // ───────── การชำระเงิน + raw webhook events ─────────
  @Get('payments')
  @RequireModule('payments')
  @RequirePermission('finance')
  async payments(@Query('status') statusQ?: string) {
    const status = pick(PaymentStatus, statusQ);
    const [rows, byStatus, okAgg, events, eventTotal, eventErrors] = await Promise.all([
      this.prisma.db.payment.findMany({
        where: status ? { status } : {},
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          order: {
            select: { id: true, orderNo: true, user: { select: { displayName: true } } },
          },
        },
      }),
      this.prisma.db.payment.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.db.payment.aggregate({
        where: { status: 'SUCCEEDED' },
        _sum: { amountSatang: true },
      }),
      // ไม่ select payload ออกไปนอก server — แยกเฉพาะฟิลด์ที่ปลอดภัยด้านล่าง
      this.prisma.db.paymentEvent.findMany({ orderBy: { receivedAt: 'desc' }, take: 50 }),
      this.prisma.db.paymentEvent.count(),
      this.prisma.db.paymentEvent.count({
        where: { OR: [{ error: { not: null } }, { signatureValid: false }] },
      }),
    ]);
    const evFields = events.map((e) => safeEventFields(e.payload));
    const chargeIds = evFields.map((f) => f.chargeId).filter((x): x is string => !!x);
    const linked = chargeIds.length
      ? await this.prisma.db.payment.findMany({
          where: { providerChargeId: { in: chargeIds } },
          select: { providerChargeId: true, order: { select: { id: true, orderNo: true } } },
        })
      : [];
    const byCharge = new Map(linked.map((p) => [p.providerChargeId, p.order]));
    const countBy = Object.fromEntries(byStatus.map((s) => [s.status, s._count._all]));
    return {
      stats: {
        total: byStatus.reduce((a, s) => a + s._count._all, 0),
        byStatus: countBy,
        succeededSatang: okAgg._sum.amountSatang ?? 0,
        failed: countBy.FAILED ?? 0,
        events: eventTotal,
        eventErrors,
      },
      data: rows.map((p) => ({
        id: p.id,
        order: { id: p.order.id, orderNo: p.order.orderNo },
        customer: p.order.user.displayName,
        provider: p.provider,
        method: p.method,
        chargeRef: maskRef(p.providerChargeId),
        amountSatang: p.amountSatang,
        status: p.status,
        failureCode: p.failureCode,
        paidAt: iso(p.paidAt),
        createdAt: p.createdAt.toISOString(),
      })),
      events: events.map((e, i) => {
        const f = evFields[i]!;
        return {
          id: e.id,
          provider: e.provider,
          eventRef: maskRef(e.providerEventId),
          type: e.type,
          amountSatang: f.amountSatang,
          chargeStatus: f.chargeStatus,
          order: f.chargeId ? (byCharge.get(f.chargeId) ?? null) : null,
          signatureValid: e.signatureValid,
          processing: e.error ? 'ERROR' : e.processedAt ? 'PROCESSED' : 'PENDING',
          error: e.error ? e.error.slice(0, 200) : null,
          processedAt: iso(e.processedAt),
          receivedAt: e.receivedAt.toISOString(),
        };
      }),
    };
  }

  // ───────── คืนเงิน (maker–checker) ─────────
  /** เข้าได้ถ้ามี refundCreate หรือ refundApprove — จึงไม่ใช้ @RequirePermission (รับได้สิทธิ์เดียว) */
  @Get('refunds')
  @RequireModule('refunds')
  async refunds(@CurrentAdmin() admin: AuthAdmin, @Query('status') statusQ?: string) {
    const canCreate = can(admin.roles, 'refundCreate');
    const canApprove = can(admin.roles, 'refundApprove');
    if (!canCreate && !canApprove) throw new ApiException(ErrorCode.FORBIDDEN);
    const status = pick(RefundStatus, statusQ);
    const [rows, byStatus, pendingAgg, doneAgg] = await Promise.all([
      this.prisma.db.refund.findMany({
        where: status ? { status } : {},
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          payment: {
            select: {
              provider: true,
              method: true,
              order: {
                select: {
                  id: true,
                  orderNo: true,
                  type: true,
                  user: { select: { displayName: true } },
                },
              },
            },
          },
        },
      }),
      this.prisma.db.refund.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.db.refund.aggregate({
        where: { status: { in: ['REQUESTED', 'APPROVED', 'PROCESSING'] } },
        _sum: { amountSatang: true },
      }),
      this.prisma.db.refund.aggregate({
        where: { status: 'SUCCEEDED' },
        _sum: { amountSatang: true },
      }),
    ]);
    const names = await this.adminNames(rows.flatMap((r) => [r.makerAdminId, r.approvedById]));
    const countBy = Object.fromEntries(byStatus.map((s) => [s.status, s._count._all]));
    return {
      access: { canCreate, canApprove },
      stats: {
        total: byStatus.reduce((a, s) => a + s._count._all, 0),
        byStatus: countBy,
        awaitingApproval: countBy.REQUESTED ?? 0,
        pendingSatang: pendingAgg._sum.amountSatang ?? 0,
        refundedSatang: doneAgg._sum.amountSatang ?? 0,
      },
      data: rows.map((r) => ({
        id: r.id,
        order: {
          id: r.payment.order.id,
          orderNo: r.payment.order.orderNo,
          type: r.payment.order.type,
        },
        customer: r.payment.order.user.displayName,
        channel: r.toWallet ? 'WALLET' : `${r.payment.provider}/${r.payment.method}`,
        amountSatang: r.amountSatang,
        reason: r.reason,
        status: r.status,
        requestedByType: r.requestedByType,
        maker: r.makerAdminId ? (names.get(r.makerAdminId) ?? 'SYSTEM') : null,
        checker: r.approvedById ? (names.get(r.approvedById) ?? r.approvedById) : null,
        /** ผู้สร้าง = ผู้อนุมัติ ต้องไม่เกิด (DB/Service ควรกันไว้) — แสดงเตือนถ้าเจอ */
        makerIsChecker: !!r.makerAdminId && r.makerAdminId === r.approvedById,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      })),
    };
  }

  // ───────── Payout ─────────
  @Get('payouts')
  @RequireModule('payouts')
  @RequirePermission('finance')
  async payouts(@Query('status') statusQ?: string) {
    const status = pick(PayoutStatus, statusQ);
    const [rows, byStatus, reqAgg, batches] = await Promise.all([
      this.prisma.db.payoutRequest.findMany({
        where: status ? { status } : {},
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          user: { select: { id: true, displayName: true } },
          bankAccount: { select: { bankCode: true, accountLast4: true, verifiedAt: true } },
        },
      }),
      this.prisma.db.payoutRequest.groupBy({
        by: ['status'],
        _count: { _all: true },
        _sum: { amountSatang: true },
      }),
      this.prisma.db.payoutRequest.aggregate({
        where: { status: { in: ['REQUESTED', 'APPROVED', 'PROCESSING'] } },
        _sum: { amountSatang: true },
      }),
      this.prisma.db.payoutBatch.findMany({
        orderBy: { createdAt: 'desc' },
        take: 30,
        include: { requests: { select: { amountSatang: true, status: true } } },
      }),
    ]);
    const names = await this.adminNames([
      ...rows.flatMap((r) => [r.approvedById, r.paidById]),
      ...batches.map((b) => b.createdById),
    ]);
    const countBy = Object.fromEntries(byStatus.map((s) => [s.status, s._count._all]));
    const paidSatang = byStatus.find((s) => s.status === 'PAID')?._sum.amountSatang ?? 0;
    return {
      stats: {
        total: byStatus.reduce((a, s) => a + s._count._all, 0),
        byStatus: countBy,
        requested: countBy.REQUESTED ?? 0,
        outstandingSatang: reqAgg._sum.amountSatang ?? 0,
        paidSatang,
        batches: batches.length,
      },
      data: rows.map((r) => ({
        id: r.id,
        payoutNo: r.payoutNo,
        seller: { id: r.user.id, displayName: r.user.displayName },
        bank: {
          code: r.bankAccount.bankCode,
          last4: r.bankAccount.accountLast4,
          verified: r.bankAccount.verifiedAt != null,
        },
        amountSatang: r.amountSatang,
        feeSatang: r.feeSatang,
        netSatang: r.amountSatang - r.feeSatang,
        status: r.status,
        batchId: r.batchId,
        approvedBy: r.approvedById ? (names.get(r.approvedById) ?? null) : null,
        paidBy: r.paidById ? (names.get(r.paidById) ?? null) : null,
        hasSlip: r.slipKey != null,
        failureReason: r.failureReason,
        createdAt: r.createdAt.toISOString(),
      })),
      batches: batches.map((b) => ({
        id: b.id,
        createdBy: names.get(b.createdById) ?? null,
        count: b.requests.length,
        totalSatang: b.requests.reduce((a, r) => a + r.amountSatang, 0),
        paid: b.requests.filter((r) => r.status === 'PAID').length,
        exportedAt: iso(b.exportedAt),
        createdAt: b.createdAt.toISOString(),
      })),
    };
  }

  // ───────── กระทบยอดรายวัน (14 วันล่าสุด ตามเวลาไทย) ─────────
  @Get('reconciliation')
  @RequireModule('reconciliation')
  @RequirePermission('finance')
  async reconciliation() {
    const DAYS = 14;
    const now = this.clock.now();
    const todayKey = bkkDay(now);
    // เที่ยงคืนเวลาไทยของวันแรกในช่วง (UTC = 00:00 BKK − 7 ชม.)
    const firstDayUtc = Date.parse(`${todayKey}T00:00:00Z`) - (DAYS - 1) * 86_400_000;
    const start = new Date(firstDayUtc - BKK_OFFSET_MS);
    const days = Array.from({ length: DAYS }, (_, i) =>
      new Date(firstDayUtc + i * 86_400_000).toISOString().slice(0, 10),
    );
    const [orders, payments, refunds, gatewayEntries, imports] = await Promise.all([
      this.prisma.db.order.findMany({
        where: { paidAt: { gte: start } },
        select: { paidAt: true, totalSatang: true, walletUsedSatang: true, feeSatang: true },
      }),
      this.prisma.db.payment.findMany({
        where: { status: 'SUCCEEDED', paidAt: { gte: start } },
        select: { paidAt: true, amountSatang: true },
      }),
      this.prisma.db.refund.findMany({
        where: { status: 'SUCCEEDED', updatedAt: { gte: start } },
        select: { updatedAt: true, amountSatang: true },
      }),
      // เงินเข้าจาก gateway ตาม ledger (debit ฝั่ง GATEWAY_CLEARING)
      this.prisma.db.ledgerEntry.findMany({
        where: {
          createdAt: { gte: start },
          direction: 'DEBIT',
          account: { type: 'GATEWAY_CLEARING' },
        },
        select: { createdAt: true, amountSatang: true },
      }),
      this.prisma.db.settlementImport.count(),
    ]);
    type Row = {
      date: string;
      orders: number;
      ordersPaidSatang: number;
      feeSatang: number;
      payments: number;
      paymentsSatang: number;
      refundsSatang: number;
      ledgerGatewaySatang: number;
    };
    const map = new Map<string, Row>(
      days.map((d) => [
        d,
        {
          date: d,
          orders: 0,
          ordersPaidSatang: 0,
          feeSatang: 0,
          payments: 0,
          paymentsSatang: 0,
          refundsSatang: 0,
          ledgerGatewaySatang: 0,
        },
      ]),
    );
    for (const o of orders) {
      const r = o.paidAt && map.get(bkkDay(o.paidAt));
      if (!r) continue;
      r.orders += 1;
      // ส่วนที่จ่ายผ่าน gateway = ยอดรวม − ส่วนที่ใช้ wallet
      r.ordersPaidSatang += o.totalSatang - o.walletUsedSatang;
      r.feeSatang += o.feeSatang;
    }
    for (const p of payments) {
      const r = p.paidAt && map.get(bkkDay(p.paidAt));
      if (!r) continue;
      r.payments += 1;
      r.paymentsSatang += p.amountSatang;
    }
    for (const f of refunds) {
      const r = map.get(bkkDay(f.updatedAt));
      if (r) r.refundsSatang += f.amountSatang;
    }
    for (const e of gatewayEntries) {
      const r = map.get(bkkDay(e.createdAt));
      if (r) r.ledgerGatewaySatang += Number(e.amountSatang);
    }
    const data = [...map.values()].reverse().map((r) => ({
      ...r,
      diffSatang: r.ordersPaidSatang - r.paymentsSatang,
      matched: r.ordersPaidSatang === r.paymentsSatang,
    }));
    const sum = (k: keyof Row) => data.reduce((a, r) => a + (r[k] as number), 0);
    return {
      range: { from: days[0], to: todayKey, days: DAYS, timezone: 'Asia/Bangkok' },
      settlementImports: imports,
      totals: {
        orders: sum('orders'),
        ordersPaidSatang: sum('ordersPaidSatang'),
        paymentsSatang: sum('paymentsSatang'),
        refundsSatang: sum('refundsSatang'),
        ledgerGatewaySatang: sum('ledgerGatewaySatang'),
        feeSatang: sum('feeSatang'),
        mismatchDays: data.filter((r) => !r.matched).length,
      },
      data,
    };
  }

  // ───────── ปรับยอด Wallet ─────────
  @Get('adjustments')
  @RequireModule('adjustments')
  @RequirePermission('finance')
  async adjustments(@Query('status') statusQ?: string) {
    const status = ['REQUESTED', 'APPROVED', 'REJECTED'].includes(statusQ ?? '')
      ? statusQ
      : undefined;
    const [rows, byStatus, ledgerTx] = await Promise.all([
      this.prisma.db.walletAdjustment.findMany({
        where: status ? { status } : {},
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      this.prisma.db.walletAdjustment.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.db.ledgerTransaction.findMany({
        where: { kind: 'ADJUSTMENT' },
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: {
          entries: {
            select: {
              id: true,
              direction: true,
              amountSatang: true,
              account: { select: { type: true, ownerKey: true, userId: true } },
            },
          },
        },
      }),
    ]);
    const admins = await this.adminNames(rows.flatMap((r) => [r.makerAdminId, r.checkerAdminId]));
    const users = await this.userNames([
      ...rows.map((r) => r.userId),
      ...ledgerTx.flatMap((t) =>
        t.entries.map((e) => e.account.userId).filter((x): x is string => !!x),
      ),
    ]);
    const countBy = Object.fromEntries(byStatus.map((s) => [s.status, s._count._all]));
    const approved = rows.filter((r) => r.status === 'APPROVED');
    return {
      stats: {
        total: byStatus.reduce((a, s) => a + s._count._all, 0),
        byStatus: countBy,
        awaitingApproval: countBy.REQUESTED ?? 0,
        creditSatang: approved
          .filter((r) => r.amountSatang > 0)
          .reduce((a, r) => a + r.amountSatang, 0),
        debitSatang: approved
          .filter((r) => r.amountSatang < 0)
          .reduce((a, r) => a - r.amountSatang, 0),
        ledgerTransactions: ledgerTx.length,
      },
      data: rows.map((r) => ({
        id: r.id,
        user: { id: r.userId, displayName: users.get(r.userId)?.displayName ?? null },
        amountSatang: r.amountSatang,
        reason: r.reason,
        status: r.status,
        maker: admins.get(r.makerAdminId) ?? null,
        checker: r.checkerAdminId ? (admins.get(r.checkerAdminId) ?? null) : null,
        makerIsChecker: r.checkerAdminId != null && r.checkerAdminId === r.makerAdminId,
        hasLedger: r.ledgerTxId != null,
        createdAt: r.createdAt.toISOString(),
        decidedAt: iso(r.decidedAt),
      })),
      ledger: ledgerTx.map((t) => ({
        id: t.id,
        memo: t.memo,
        referenceType: t.referenceType,
        createdAt: t.createdAt.toISOString(),
        entries: t.entries.map((e) => ({
          id: e.id,
          direction: e.direction,
          // BigInt → number (ยอดต่อรายการไม่เกิน Number.MAX_SAFE_INTEGER สตางค์)
          amountSatang: Number(e.amountSatang),
          account: e.account.type,
          owner:
            e.account.ownerKey === 'PLATFORM'
              ? 'PLATFORM'
              : (users.get(e.account.userId ?? '')?.displayName ?? 'ผู้ใช้'),
        })),
      })),
    };
  }

  // ───────── รายงาน ─────────
  /** สิทธิ์จำกัด OPS_REPORTS ได้เฉพาะตัวเลขปฏิบัติการ — ห้ามส่งรายได้/GMV/ค่าธรรมเนียมออกไปเลย (ไม่ใช่แค่ซ่อนใน UI) */
  @Get('reports')
  @RequireModule('reports')
  @RequirePermission('reports')
  async reports(@CurrentAdmin() admin: AuthAdmin) {
    const access = accessOf(admin.roles, 'reports');
    const financial = access.level === 'full';
    const since30 = new Date(this.clock.now().getTime() - 30 * 86_400_000);

    const [byListingStatus, byStatus, units, unitsBooked30, rentalByStatus, resaleByStatus] =
      await Promise.all([
        this.prisma.db.bookingRequest.groupBy({
          by: ['listingId', 'status'],
          _count: { _all: true },
        }),
        this.prisma.db.bookingRequest.groupBy({ by: ['status'], _count: { _all: true } }),
        this.prisma.db.rentalUnit.groupBy({ by: ['status'], _count: { _all: true } }),
        this.prisma.db.rentalBooking.findMany({
          where: {
            status: { notIn: ['PENDING_PAYMENT', 'CANCELLED', 'EXPIRED'] },
            endAt: { gte: since30 },
          },
          distinct: ['unitId'],
          select: { unitId: true },
        }),
        this.prisma.db.rentalBooking.groupBy({ by: ['status'], _count: { _all: true } }),
        this.prisma.db.resaleListing.groupBy({ by: ['status'], _count: { _all: true } }),
      ]);

    // อัตราสำเร็จต่องาน
    const listingIds = [
      ...new Set(byListingStatus.map((r) => r.listingId).filter((x): x is string => !!x)),
    ];
    const listings = listingIds.length
      ? await this.prisma.db.eventListing.findMany({
          where: { id: { in: listingIds } },
          select: { id: true, title: true },
        })
      : [];
    const titleOf = new Map(listings.map((l) => [l.id, l.title]));
    const perListing = new Map<
      string,
      { listingId: string | null; title: string; total: number; secured: number; failed: number }
    >();
    for (const r of byListingStatus) {
      const key = r.listingId ?? '__custom';
      const row = perListing.get(key) ?? {
        listingId: r.listingId,
        title: r.listingId ? (titleOf.get(r.listingId) ?? r.listingId) : 'งานที่ลูกค้าระบุเอง',
        total: 0,
        secured: 0,
        failed: 0,
      };
      row.total += r._count._all;
      if (BOOKING_SUCCESS.includes(r.status)) row.secured += r._count._all;
      if (BOOKING_FAIL.includes(r.status)) row.failed += r._count._all;
      perListing.set(key, row);
    }
    /** อัตราเป็นเปอร์เซ็นต์ทศนิยม 1 ตำแหน่ง (ไม่ใช่เงิน) — null เมื่อยังไม่มีงานที่จบ */
    const rate = (ok: number, done: number) =>
      done === 0 ? null : Math.round((ok * 1000) / done) / 10;
    const bookingByListing = [...perListing.values()]
      .map((r) => ({ ...r, successRatePct: rate(r.secured, r.secured + r.failed) }))
      .sort((a, b) => b.total - a.total);
    const secured = bookingByListing.reduce((a, r) => a + r.secured, 0);
    const failed = bookingByListing.reduce((a, r) => a + r.failed, 0);

    const unitCount = Object.fromEntries(units.map((u) => [u.status, u._count._all]));
    const activeUnits = (unitCount.AVAILABLE ?? 0) + (unitCount.MAINTENANCE ?? 0);

    const operational = {
      booking: {
        total: byStatus.reduce((a, s) => a + s._count._all, 0),
        secured,
        failed,
        successRatePct: rate(secured, secured + failed),
        byStatus: Object.fromEntries(byStatus.map((s) => [s.status, s._count._all])),
        byListing: bookingByListing,
      },
      rental: {
        units: activeUnits,
        unitsByStatus: unitCount,
        unitsBooked30d: unitsBooked30.length,
        utilizationPct: rate(unitsBooked30.length, activeUnits),
        bookingsByStatus: Object.fromEntries(rentalByStatus.map((s) => [s.status, s._count._all])),
      },
      resale: {
        listingsByStatus: Object.fromEntries(resaleByStatus.map((s) => [s.status, s._count._all])),
      },
    };

    if (!financial) return { scope: 'OPS_REPORTS' as const, financial: null, ...operational };

    const [agentFee, rentalAgg, resaleSold] = await Promise.all([
      // ค่าบริการกดแทน: กดไม่สำเร็จก็ยังเก็บ (คืนเฉพาะค่าบัตร) — ไม่นับออเดอร์ที่คืนเต็ม (REFUNDED = ยกเลิกก่อนปิดรับ/งานยกเลิก)
      this.prisma.db.order.aggregate({
        where: {
          type: 'AGENT',
          status: { in: ['PAID', 'FULFILLED', 'REFUND_REQUESTED', 'PARTIALLY_REFUNDED'] },
        },
        _sum: { feeSatang: true, discountSatang: true },
        _count: { _all: true },
      }),
      this.prisma.db.order.aggregate({
        where: {
          type: 'RENTAL',
          status: { in: ['PAID', 'FULFILLED', 'REFUND_REQUESTED', 'PARTIALLY_REFUNDED'] },
        },
        _sum: { subtotalSatang: true },
      }),
      this.prisma.db.resaleListing.aggregate({
        where: { status: { in: ['SOLD', 'DELIVERED', 'COMPLETED', 'DISPUTED'] } },
        _sum: { askPriceSatang: true, sellerFeeSatang: true, buyerFeeSatang: true },
        _count: { _all: true },
      }),
    ]);
    const agentFeeNet = (agentFee._sum.feeSatang ?? 0) - (agentFee._sum.discountSatang ?? 0);
    const resaleFees =
      (resaleSold._sum.sellerFeeSatang ?? 0) + (resaleSold._sum.buyerFeeSatang ?? 0);
    return {
      scope: 'FULL' as const,
      financial: {
        agentFeeSatang: agentFeeNet,
        agentOrders: agentFee._count._all,
        rentalRevenueSatang: rentalAgg._sum.subtotalSatang ?? 0,
        resaleGmvSatang: resaleSold._sum.askPriceSatang ?? 0,
        resaleSold: resaleSold._count._all,
        resaleFeeSatang: resaleFees,
        serviceFeeRevenueSatang: agentFeeNet + resaleFees,
      },
      ...operational,
    };
  }
}
