import { Inject, Injectable } from '@nestjs/common';
import { type Prisma } from '@trionnext/db';
import { type Clock, ErrorCode } from '@trionnext/shared';

import { ApiException } from '../../common/api-exception';
import { CLOCK } from '../../common/clock';
import { PrismaService } from '../../infra/prisma.service';
import { SettingsService } from '../settings/settings.service';

/**
 * สถานะที่ลูกค้าเห็น: OPEN / COMING_SOON ที่เลย requestCloseAt ถือว่า CLOSED ทันที (worker จะปิดจริงภายใน 1 นาที)
 * COMING_SOON = ประกาศล่วงหน้า "เร็วๆ นี้" — เห็นงานได้ แต่ยังส่งคำขอไม่ได้ (ผู้ใช้ขอ 2026-10-26)
 */
export type PublicListingStatus = 'COMING_SOON' | 'OPEN' | 'FULL' | 'CLOSED' | 'ENDED' | 'CANCELLED';

const listingSummaryInclude = {
  platform: { select: { name: true } },
  zones: { select: { faceValueSatang: true }, orderBy: { faceValueSatang: 'asc' } },
  showtimes: { select: { startsAt: true }, orderBy: { startsAt: 'asc' } },
} satisfies Prisma.EventListingInclude;

type ListingWithSummary = Prisma.EventListingGetPayload<{ include: typeof listingSummaryInclude }>;

const VISIBLE_STATUSES = ['COMING_SOON', 'OPEN', 'FULL', 'CLOSED'] as const;
/** สถานะที่ปิดรับเองเมื่อถึง requestCloseAt (ดู publicStatus) */
const CLOSE_AT_DEADLINE = ['OPEN', 'COMING_SOON'] as const;

function decodeCursor(cursor?: string): number {
  if (!cursor) return 0;
  const n = Number(Buffer.from(cursor, 'base64url').toString('utf8'));
  return Number.isSafeInteger(n) && n > 0 ? n : 0;
}
const encodeCursor = (offset: number) => Buffer.from(String(offset)).toString('base64url');

@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  private publicStatus(l: { status: string; requestCloseAt: Date }): PublicListingStatus {
    const closesAtDeadline = (CLOSE_AT_DEADLINE as readonly string[]).includes(l.status);
    if (closesAtDeadline && l.requestCloseAt <= this.clock.now()) return 'CLOSED';
    return l.status as PublicListingStatus;
  }

  private async summary(l: ListingWithSummary) {
    const defaultFee = await this.settings.get('agent.feePercent');
    // ที่ว่าง = capacity − (CONFIRMED + คิวรอชำระที่ยังไม่หมดเวลา) — นับแบบเดียวกับตอนรับคำขอ (Prompt 06 task 4)
    const held = await this.prisma.db.order.count({
      where: {
        status: 'PENDING_PAYMENT',
        purpose: 'AGENT_REQUEST',
        holdExpiresAt: { gt: this.clock.now() },
        bookingRequest: { listingId: l.id },
      },
    });
    const remainingCapacity = Math.max(0, l.capacity - l.confirmedCount - held);
    const status = this.publicStatus(l);
    return {
      id: l.id,
      slug: l.slug,
      title: l.title,
      titleEn: l.titleEn,
      eventType: l.eventType,
      artists: l.artists,
      venueName: l.venueName,
      province: l.province,
      posterKey: l.posterKey,
      onSaleAt: l.onSaleAt.toISOString(),
      requestCloseAt: l.requestCloseAt.toISOString(),
      status,
      capacity: l.capacity,
      remainingCapacity,
      // ใกล้เต็ม = เหลือไม่เกิน 10% ของ capacity
      nearlyFull:
        status === 'OPEN' && remainingCapacity > 0 && remainingCapacity * 10 <= l.capacity,
      feePercent: l.feePercent ?? defaultFee,
      platformName: l.platform.name,
      minFaceValueSatang: l.zones[0]?.faceValueSatang ?? null,
      firstShowAt: l.showtimes[0]?.startsAt.toISOString() ?? null,
      lastShowAt: l.showtimes.at(-1)?.startsAt.toISOString() ?? null,
    };
  }

  async listEvents(q: {
    status?: string;
    eventType?: string;
    province?: string;
    q?: string;
    limit?: number;
    cursor?: string;
  }) {
    const limit = Math.min(Math.max(q.limit ?? 20, 1), 50);
    const offset = decodeCursor(q.cursor);
    const now = this.clock.now();
    const and: Prisma.EventListingWhereInput[] = [
      { deletedAt: null, kind: 'CURATED', status: { in: [...VISIBLE_STATUSES] } },
    ];
    if (q.eventType) and.push({ eventType: q.eventType });
    if (q.province) and.push({ province: q.province });
    if (q.q) {
      and.push({
        OR: [
          { title: { contains: q.q, mode: 'insensitive' } },
          { titleEn: { contains: q.q, mode: 'insensitive' } },
          { artists: { has: q.q } },
          { venueName: { contains: q.q, mode: 'insensitive' } },
        ],
      });
    }
    if (q.status === 'open' || q.status === 'nearly_full')
      and.push({ status: 'OPEN', requestCloseAt: { gt: now } });
    if (q.status === 'full') and.push({ status: 'FULL' });
    if (q.status === 'coming_soon') and.push({ status: 'COMING_SOON', requestCloseAt: { gt: now } });
    if (q.status === 'closed') {
      and.push({
        OR: [
          { status: 'CLOSED' },
          { status: { in: [...CLOSE_AT_DEADLINE] }, requestCloseAt: { lte: now } },
        ],
      });
    }
    const where: Prisma.EventListingWhereInput = { AND: and };

    const rows = await this.prisma.db.eventListing.findMany({
      where,
      include: listingSummaryInclude,
      orderBy: [{ onSaleAt: 'asc' }, { id: 'asc' }],
      skip: offset,
      take: limit + 1,
    });
    const data = await Promise.all(rows.slice(0, limit).map((r) => this.summary(r)));
    const filtered = q.status === 'nearly_full' ? data.filter((d) => d.nearlyFull) : data;
    return {
      data: filtered,
      nextCursor: rows.length > limit ? encodeCursor(offset + limit) : null,
    };
  }

  async getEvent(slug: string) {
    const l = await this.prisma.db.eventListing.findFirst({
      where: { slug, deletedAt: null, kind: 'CURATED', status: { not: 'DRAFT' } },
      include: {
        ...listingSummaryInclude,
        platform: {
          select: { name: true, website: true, supportsTransfer: true, deliveryMethods: true },
        },
        zones: { orderBy: { sortOrder: 'asc' } },
        showtimes: { orderBy: { startsAt: 'asc' } },
      },
    });
    if (!l) throw new ApiException(ErrorCode.NOT_FOUND);
    const base = await this.summary({
      ...l,
      zones: [...l.zones].sort((a, b) => a.faceValueSatang - b.faceValueSatang),
    });
    const resaleCount = await this.prisma.db.resaleListing.count({
      where: { listingId: l.id, status: 'LISTED' },
    });
    return {
      ...base,
      description: l.description,
      sourceUrl: l.sourceUrl,
      platform: l.platform,
      allowedMethods: l.allowedMethods,
      platformLimitPerAccount: l.platformLimitPerAccount,
      resaleEnabled: l.resaleEnabled,
      minFeeSatang: await this.settings.get('agent.minFeeSatang'),
      showtimes: l.showtimes.map((s) => ({
        id: s.id,
        label: s.label,
        startsAt: s.startsAt.toISOString(),
      })),
      zones: l.zones.map((z) => ({
        id: z.id,
        name: z.name,
        faceValueSatang: z.faceValueSatang,
        platformFeeSatang: z.platformFeeSatang,
        isSeated: z.isSeated,
      })),
      resaleCount,
    };
  }

  async home() {
    const now = this.clock.now();
    const [banners, openRows, upcomingRows, resale, rentals, promotions] = await Promise.all([
      this.prisma.db.banner.findMany({
        where: {
          placement: 'HOME_HERO',
          isActive: true,
          deletedAt: null,
          startsAt: { lte: now },
          endsAt: { gt: now },
        },
        orderBy: { sortOrder: 'asc' },
      }),
      this.prisma.db.eventListing.findMany({
        where: {
          deletedAt: null,
          kind: 'CURATED',
          status: { in: ['OPEN', 'FULL'] },
          requestCloseAt: { gt: now },
        },
        include: listingSummaryInclude,
        orderBy: { onSaleAt: 'asc' },
        take: 8,
      }),
      this.prisma.db.eventListing.findMany({
        where: { deletedAt: null, kind: 'CURATED', status: { in: [...VISIBLE_STATUSES] } },
        include: listingSummaryInclude,
        orderBy: { onSaleAt: 'desc' },
        take: 8,
      }),
      this.listResale({ limit: 6 }),
      this.listRentals({ limit: 4 }),
      this.prisma.db.promotion.findMany({
        where: { isActive: true, startsAt: { lte: now }, endsAt: { gt: now } },
        orderBy: { sortOrder: 'asc' },
        take: 4,
      }),
    ]);
    const upcomingSorted = [...upcomingRows].sort(
      (a, b) =>
        (a.showtimes[0]?.startsAt.getTime() ?? 0) - (b.showtimes[0]?.startsAt.getTime() ?? 0),
    );
    return {
      banners: banners.map((b) => ({
        id: b.id,
        title: b.title,
        imageKey: b.imageKey,
        linkUrl: b.linkUrl,
      })),
      openForRequests: await Promise.all(openRows.map((r) => this.summary(r))),
      upcomingEvents: await Promise.all(upcomingSorted.map((r) => this.summary(r))),
      resaleHighlights: resale.data,
      featuredRentals: rentals.data,
      promotions: promotions.map((p) => ({
        id: p.id,
        title: p.title,
        body: p.body,
        linkUrl: p.linkUrl,
      })),
    };
  }

  private resaleView(
    r: Prisma.ResaleListingGetPayload<{ include: { eventListing: true; showtime: true } }>,
  ) {
    return {
      id: r.id,
      source: r.source,
      verified: r.source === 'VIA_TRION',
      event: {
        slug: r.eventListing.slug,
        title: r.eventListing.title,
        venueName: r.eventListing.venueName,
      },
      showtime: { label: r.showtime.label, startsAt: r.showtime.startsAt.toISOString() },
      sectionLabel: r.sectionLabel,
      rowLabel: r.rowLabel,
      seatLabel: r.seatLabel,
      quantity: r.quantity,
      faceValueSatang: r.faceValueSatang,
      askPriceSatang: r.askPriceSatang,
      buyerFeeSatang: r.buyerFeeSatang,
      buyerTotalSatang: r.askPriceSatang + r.buyerFeeSatang,
    };
  }

  async listResale(q: { eventSlug?: string; limit?: number }) {
    const rows = await this.prisma.db.resaleListing.findMany({
      where: { status: 'LISTED', ...(q.eventSlug ? { eventListing: { slug: q.eventSlug } } : {}) },
      include: { eventListing: true, showtime: true },
      orderBy: [{ source: 'desc' }, { createdAt: 'desc' }],
      take: Math.min(q.limit ?? 20, 50),
    });
    return { data: rows.map((r) => this.resaleView(r)), nextCursor: null };
  }

  async getResale(id: string) {
    const r = await this.prisma.db.resaleListing.findFirst({
      where: { id, status: { in: ['LISTED', 'RESERVED', 'SOLD'] } },
      include: { eventListing: true, showtime: true },
    });
    if (!r) throw new ApiException(ErrorCode.NOT_FOUND);
    return { ...this.resaleView(r), status: r.status };
  }

  private rentalView(
    p: Prisma.RentalProductGetPayload<{ include: { units: { select: { status: true } } } }>,
  ) {
    const pricing = (p.pricing as { days: number; priceSatang: number }[]).sort(
      (a, b) => a.days - b.days,
    );
    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      brand: p.brand,
      type: p.type,
      specs: p.specs as Record<string, string>,
      pricing,
      fromPricePerDaySatang: pricing[0]?.priceSatang ?? null,
      extraDaySatang: p.extraDaySatang,
      depositSatang: p.depositSatang,
      unitsAvailable: p.units.filter((u) => u.status === 'AVAILABLE').length,
    };
  }

  async listRentals(q: { type?: string; brand?: string; limit?: number }) {
    const rows = await this.prisma.db.rentalProduct.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        ...(q.type ? { type: q.type } : {}),
        ...(q.brand ? { brand: q.brand } : {}),
      },
      include: { units: { select: { status: true } } },
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
      take: Math.min(q.limit ?? 50, 50),
    });
    return { data: rows.map((r) => this.rentalView(r)), nextCursor: null };
  }

  async getRental(slug: string) {
    const p = await this.prisma.db.rentalProduct.findFirst({
      where: { slug, isActive: true, deletedAt: null },
      include: {
        units: {
          select: { status: true, branch: { select: { id: true, name: true, address: true } } },
        },
        compatibleAccessories: true,
      },
    });
    if (!p) throw new ApiException(ErrorCode.NOT_FOUND);
    const branches = new Map(p.units.map((u) => [u.branch.id, u.branch]));
    return {
      ...this.rentalView(p),
      branches: [...branches.values()],
      accessories: p.compatibleAccessories.map((a) => ({
        id: a.id,
        name: a.name,
        pricePerDaySatang: a.pricePerDaySatang,
      })),
      maxDays: await this.settings.get('rental.maxDays'),
      bufferHours: await this.settings.get('rental.bufferHours'),
    };
  }

  /** ค้นหาแบบ fallback ด้วย PostgreSQL (Meilisearch จะมาใน prompt 05) */
  async search(term: string) {
    const q = term.trim();
    if (!q) return { events: [], rentals: [], resale: [] };
    const [events, rentals, resale] = await Promise.all([
      this.listEvents({ q, limit: 10 }),
      this.prisma.db.rentalProduct.findMany({
        where: {
          isActive: true,
          deletedAt: null,
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { brand: { contains: q, mode: 'insensitive' } },
          ],
        },
        include: { units: { select: { status: true } } },
        take: 10,
      }),
      this.prisma.db.resaleListing.findMany({
        where: {
          status: 'LISTED',
          OR: [
            { eventListing: { title: { contains: q, mode: 'insensitive' } } },
            { eventListing: { artists: { has: q } } },
          ],
        },
        include: { eventListing: true, showtime: true },
        take: 10,
      }),
    ]);
    return {
      events: events.data,
      rentals: rentals.map((r) => this.rentalView(r)),
      resale: resale.map((r) => this.resaleView(r)),
    };
  }

  async publicSettings() {
    return {
      resale: {
        priceCapPercent: await this.settings.get('resale.priceCapPercent'),
        sellerFeePercent: await this.settings.get('resale.sellerFeePercent'),
        buyerFeePercent: await this.settings.get('resale.buyerFeePercent'),
        buyerFeeMinSatang: await this.settings.get('resale.buyerFeeMinSatang'),
        minPriceSatang: await this.settings.get('resale.minPriceSatang'),
      },
    };
  }

  async faq() {
    const rows = await this.prisma.db.faqArticle.findMany({
      where: { isPublished: true, locale: 'th' },
      orderBy: [{ category: 'asc' }, { sortOrder: 'asc' }],
    });
    return rows.map((f) => ({
      id: f.id,
      category: f.category,
      slug: f.slug,
      title: f.title,
      body: f.body,
    }));
  }
}
