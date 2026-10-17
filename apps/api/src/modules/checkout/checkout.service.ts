import { Inject, Injectable } from '@nestjs/common';
import { withTransaction } from '@trionnext/db';
import {
  assertTransition,
  bookingRequestMachine,
  type Clock,
  ErrorCode,
  orderMachine,
  type PaymentMethod,
} from '@trionnext/shared';

import { ApiException } from '../../common/api-exception';
import { CLOCK } from '../../common/clock';
import { PrismaService } from '../../infra/prisma.service';
import { LedgerService } from '../ledger/ledger.service';

import { PAYMENT_PROVIDER, type PaymentProvider } from './payment-provider';

export interface PayResult {
  orderId: string;
  orderNo: string;
  status: 'PAID';
  paymentId: string;
  method: string;
  requestNo: string | null;
}

/**
 * หน้า Checkout ที่ใช้ร่วมทุกบริการ (docs/01 `/checkout/[orderId]`) — ตอนนี้รองรับ order คำขอกดแทน (AGENT_REQUEST)
 * ชำระผ่าน Payment Adapter; order.paid → request CONFIRMED + confirmedCount + ledger GW → ESCROW (docs/04 §4 ข้อ 6)
 */
@Injectable()
export class CheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProvider,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** GET /orders/:id — เจ้าของเท่านั้น (ของคนอื่นตอบ 404) */
  async view(userId: string, orderId: string) {
    const o = await this.prisma.db.order.findFirst({
      where: { id: orderId, userId },
      include: {
        items: { orderBy: { id: 'asc' } },
        payments: { where: { status: 'SUCCEEDED' }, select: { method: true, paidAt: true } },
        bookingRequest: {
          include: {
            listing: { select: { slug: true, title: true, venueName: true, onSaleAt: true } },
            preferences: { include: { showtime: true, zone: true }, orderBy: { rank: 'asc' } },
          },
        },
      },
    });
    if (!o) throw new ApiException(ErrorCode.NOT_FOUND);
    const r = o.bookingRequest;
    const expired = o.status === 'EXPIRED' || (o.status === 'PENDING_PAYMENT' && o.holdExpiresAt <= this.clock.now());
    return {
      id: o.id,
      orderNo: o.orderNo,
      purpose: o.purpose,
      status: expired ? 'EXPIRED' : o.status,
      subtotalSatang: o.subtotalSatang,
      feeSatang: o.feeSatang,
      discountSatang: o.discountSatang,
      totalSatang: o.totalSatang,
      holdExpiresAt: o.holdExpiresAt.toISOString(),
      paidAt: o.paidAt?.toISOString() ?? null,
      paidMethod: o.payments[0]?.method ?? null,
      /** 'mock' = โหมดทดสอบ ไม่ตัดเงินจริง (หน้าเว็บแสดงป้ายเตือน) */
      paymentProvider: this.provider.name,
      items: o.items.map((i) => ({ kind: i.kind, description: i.description, totalSatang: i.totalSatang })),
      request: r
        ? {
            requestNo: r.requestNo,
            status: r.status,
            refundTo: r.refundTo,
            /** กดไม่สำเร็จ: คืนค่าบัตรเต็มจำนวน ไม่คืนค่าบริการ (docs/05 §1.3) */
            refundOnFailureSatang: o.subtotalSatang,
            listing: r.listing
              ? {
                  slug: r.listing.slug,
                  title: r.listing.title,
                  venueName: r.listing.venueName,
                  onSaleAt: r.listing.onSaleAt.toISOString(),
                }
              : null,
            preferences: r.preferences.map((p) => ({
              rank: p.rank,
              showtimeLabel: p.showtime?.label ?? null,
              showtimeStartsAt: p.showtime?.startsAt.toISOString() ?? null,
              zoneName: p.zone?.name ?? null,
              quantity: p.quantity,
              maxPricePerTicketSatang: p.maxPricePerTicketSatang,
            })),
          }
        : null,
    };
  }

  /**
   * POST /orders/:id/payments 🔁 — ลำดับ lock เดียวกับการสร้างคำขอ (แถวงาน → แถว order) กัน deadlock
   * mock ตัดเงินสำเร็จทันทีจึงเรียกใน transaction ได้ · gateway จริง (Prompt 07) ต้องเรียกนอก transaction แล้วรอ webhook
   */
  async pay(userId: string, orderId: string, method: PaymentMethod): Promise<PayResult> {
    const peek = await this.prisma.db.order.findFirst({
      where: { id: orderId, userId },
      select: { status: true, holdExpiresAt: true, bookingRequest: { select: { listingId: true } } },
    });
    if (!peek) throw new ApiException(ErrorCode.NOT_FOUND);
    if (peek.status === 'PENDING_PAYMENT' && peek.holdExpiresAt <= this.clock.now()) {
      await this.expire(orderId);
      throw new ApiException(ErrorCode.HOLD_EXPIRED, 'หมดเวลาชำระเงินแล้ว คิวของคำขอนี้ถูกคืน');
    }
    const listingId = peek.bookingRequest?.listingId ?? null;

    return withTransaction(async (tx) => {
      if (listingId) await tx.$queryRaw`SELECT id FROM event_listings WHERE id = ${listingId} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`;
      const o = await tx.order.findFirstOrThrow({
        where: { id: orderId, userId },
        include: {
          bookingRequest: { select: { id: true, requestNo: true, status: true } },
          payments: { where: { status: 'SUCCEEDED' }, select: { id: true, method: true } },
        },
      });
      const done = (paymentId: string, paidMethod: string): PayResult => ({
        orderId: o.id,
        orderNo: o.orderNo,
        status: 'PAID',
        paymentId,
        method: paidMethod,
        requestNo: o.bookingRequest?.requestNo ?? null,
      });
      // ชำระแล้ว (กดซ้ำ/คีย์ใหม่) → ผลเดิม ไม่ตัดเงินซ้ำ (1 order SUCCEEDED ได้ไม่เกิน 1 — docs/05 §4 Payment)
      const paid = o.payments[0];
      if (o.status === 'PAID' && paid) return done(paid.id, paid.method);
      if (o.status === 'EXPIRED' || (o.status === 'PENDING_PAYMENT' && o.holdExpiresAt <= this.clock.now())) {
        throw new ApiException(ErrorCode.HOLD_EXPIRED, 'หมดเวลาชำระเงินแล้ว คิวของคำขอนี้ถูกคืน');
      }
      assertTransition(orderMachine, o.status, 'PAID');

      const charge = await this.provider.charge({ orderId: o.id, amountSatang: o.totalSatang, method });
      if (charge.status !== 'SUCCEEDED') {
        throw new ApiException(ErrorCode.PAYMENT_DECLINED, undefined, { failureCode: charge.failureCode ?? null });
      }
      const now = this.clock.now();
      const payment = await tx.payment.create({
        data: {
          orderId: o.id,
          provider: this.provider.name,
          method,
          providerChargeId: charge.providerChargeId,
          amountSatang: o.totalSatang,
          status: 'SUCCEEDED',
          paidAt: now,
        },
      });
      await tx.order.update({
        where: { id: o.id },
        data: { status: 'PAID', paidAt: now, version: { increment: 1 } },
      });

      // order.paid → คำขอ CONFIRMED + นับเข้า confirmedCount (CHECK ≤ capacity ใน DB เป็นด่านสุดท้าย)
      if (o.purpose === 'AGENT_REQUEST' && o.bookingRequest && listingId) {
        assertTransition(bookingRequestMachine, o.bookingRequest.status, 'CONFIRMED');
        const listing = await tx.eventListing.update({
          where: { id: listingId },
          data: { confirmedCount: { increment: 1 } },
          select: { confirmedCount: true },
        });
        await tx.bookingRequest.update({
          where: { id: o.bookingRequest.id },
          data: { status: 'CONFIRMED', queuePosition: listing.confirmedCount, version: { increment: 1 } },
        });
        // เงินทั้งหมดเข้า ESCROW จนกว่าจะปิดงาน (docs/05 §1.3, §5)
        await this.ledger.post(tx, {
          kind: 'ORDER_PAID',
          referenceType: 'ORDER',
          referenceId: o.id,
          idempotencyKey: `order.paid:${o.id}`,
          memo: `ชำระคำขอกดแทน ${o.bookingRequest.requestNo} (${o.orderNo})`,
          lines: [
            { type: 'GATEWAY_CLEARING', direction: 'DEBIT', amountSatang: o.totalSatang },
            { type: 'ESCROW', direction: 'CREDIT', amountSatang: o.totalSatang },
          ],
        });
      }
      await tx.outboxEvent.create({
        data: {
          type: 'order.paid',
          aggregateId: o.id,
          payload: { orderId: o.id, userId, purpose: o.purpose, requestId: o.bookingRequest?.id ?? null },
        },
      });
      return done(payment.id, method);
    });
  }

  /** order ที่เลยเวลาชำระ → EXPIRED พร้อมคำขอ (docs/05 §1.7) — capacity คืนเพราะไม่นับคิวที่หมดเวลา */
  private async expire(orderId: string) {
    await withTransaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`;
      const o = await tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { status: true, bookingRequestId: true } });
      if (o.status !== 'PENDING_PAYMENT') return;
      assertTransition(orderMachine, 'PENDING_PAYMENT', 'EXPIRED');
      await tx.order.update({ where: { id: orderId }, data: { status: 'EXPIRED', version: { increment: 1 } } });
      if (o.bookingRequestId) {
        assertTransition(bookingRequestMachine, 'PENDING_PAYMENT', 'EXPIRED');
        await tx.bookingRequest.updateMany({
          where: { id: o.bookingRequestId, status: 'PENDING_PAYMENT' },
          data: { status: 'EXPIRED', version: { increment: 1 } },
        });
      }
      await tx.outboxEvent.create({
        data: { type: 'order.expired', aggregateId: orderId, payload: { orderId, requestId: o.bookingRequestId } },
      });
    });
  }
}
