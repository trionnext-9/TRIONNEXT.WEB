import { Inject, Injectable } from '@nestjs/common';
import {
  type AgentQuoteRequest,
  type AgentQuoteResponse,
  type Clock,
  ErrorCode,
  quoteAgentRequest,
  settleFailed,
  settleSecured,
} from '@trionnext/shared';

import { ApiException } from '../../common/api-exception';
import { CLOCK } from '../../common/clock';
import { PrismaService } from '../../infra/prisma.service';
import { SettingsService } from '../settings/settings.service';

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

    const now = this.clock.now();
    const accepting =
      (listing.status === 'OPEN' || listing.status === 'FULL') && listing.requestCloseAt > now;
    if (!accepting) throw new ApiException(ErrorCode.REQUESTS_CLOSED);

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
        new ApiException(ErrorCode.PREFERENCE_INVALID, `เงื่อนไขข้อ ${p.rank}: ${message}`, {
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

  async listMine(userId: string) {
    const rows = await this.prisma.db.bookingRequest.findMany({
      where: { userId },
      include: {
        listing: { select: { slug: true, title: true, onSaleAt: true, venueName: true } },
        orders: { where: { purpose: 'AGENT_REQUEST' }, select: { totalSatang: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return {
      data: rows.map((r) => ({
        requestNo: r.requestNo,
        status: r.status,
        listing: r.listing
          ? {
              slug: r.listing.slug,
              title: r.listing.title,
              venueName: r.listing.venueName,
              onSaleAt: r.listing.onSaleAt.toISOString(),
            }
          : null,
        paidSatang: r.orders[0]?.totalSatang ?? null,
        decisionDeadline: r.decisionDeadline?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
      })),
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

    const alternative = [...r.attempts].reverse().find((a) => a.outcome === 'ALTERNATIVE_OFFERED');

    return {
      requestNo: r.requestNo,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      bookingMethod: r.bookingMethod,
      deliveryMethod: r.deliveryMethod,
      refundTo: r.refundTo,
      queuePosition: r.queuePosition,
      decisionDeadline: r.decisionDeadline?.toISOString() ?? null,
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
      alternative:
        r.status === 'NEEDS_CUSTOMER_DECISION' && alternative
          ? (alternative.alternativeDetail as Record<string, unknown>)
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
