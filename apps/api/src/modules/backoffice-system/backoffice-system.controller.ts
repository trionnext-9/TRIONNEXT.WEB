import { Controller, Get, Inject, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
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

// ───────── helpers ─────────

/** สถานะตามช่วงเวลา (คำนวณที่ server ด้วย Clock — ไม่ใช้ new Date() ใน logic) */
type Schedule = 'LIVE' | 'UPCOMING' | 'EXPIRED' | 'INACTIVE';
const scheduleOf = (isActive: boolean, startsAt: Date, endsAt: Date, now: Date): Schedule => {
  if (!isActive) return 'INACTIVE';
  if (endsAt <= now) return 'EXPIRED';
  if (startsAt > now) return 'UPCOMING';
  return 'LIVE';
};

/** ชื่อ key ที่ดูเป็นความลับ — ค่าไม่ถูกส่งออกจาก API (ไม่ควรมีใน DB อยู่แล้ว: secret ของ payment provider อยู่ใน env/vault) */
const SECRET_KEY =
  /(secret|password|passwd|token|api[-_]?key|private[-_]?key|credential(?!.*(minutes|hours|days)$)|^pin$|signature)/i;
const MASK = '••••••';

/** ปิดค่าที่ key ดูเป็นความลับ (เช็คทั้งชั้นนอกและ key ซ้อนใน JSON) */
function maskSecrets(value: unknown, depth = 0): { value: unknown; masked: boolean } {
  if (depth > 6 || value == null || typeof value !== 'object') return { value, masked: false };
  if (Array.isArray(value)) {
    let masked = false;
    const out = value.map((v) => {
      const r = maskSecrets(v, depth + 1);
      masked ||= r.masked;
      return r.value;
    });
    return { value: out, masked };
  }
  let masked = false;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (SECRET_KEY.test(k)) {
      out[k] = MASK;
      masked = true;
    } else {
      const r = maskSecrets(v, depth + 1);
      masked ||= r.masked;
      out[k] = r.value;
    }
  }
  return { value: out, masked };
}

const lastSegment = (key: string) => key.split('.').pop() ?? key;

/** แปลง 'YYYY-MM-DD' (วันตามเวลาไทย) → ช่วงเวลา UTC; รูปแบบผิด → VALIDATION_FAILED */
function bangkokDay(s: string | undefined, end: boolean): Date | undefined {
  if (!s) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new ApiException(ErrorCode.VALIDATION_FAILED);
  const d = new Date(`${s}T${end ? '23:59:59.999' : '00:00:00.000'}+07:00`);
  if (Number.isNaN(d.getTime())) throw new ApiException(ErrorCode.VALIDATION_FAILED);
  return d;
}

// ───────── static catalogs (docs/05-business-rules.md §7, §8) ─────────

/** Notification catalog ตาม docs/05 §7 — ใช้แสดงจนกว่าจะมี template editor (Prompt 10) */
const NOTIFICATION_CATALOG: { key: string; sample: string; channels: string; category: string }[] =
  [
    {
      key: 'order.paid',
      sample: 'การสั่งซื้อ {{orderNo}} ชำระเงินสำเร็จแล้ว',
      channels: 'In-app, Email, LINE',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'order.expired',
      sample: 'คำสั่งซื้อ {{orderNo}} หมดเวลาชำระเงิน',
      channels: 'In-app',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'agent.quoted',
      sample: 'ทีมงานเสนอราคาคำขอ {{requestNo}} แล้ว',
      channels: 'In-app, LINE, Email',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'agent.confirmed',
      sample: 'รับคำขอกดบัตร {{eventTitle}} แล้ว เปิดขาย {{onSaleAt}}',
      channels: 'In-app, Email, LINE',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'agent.onsale_soon',
      sample: 'อีก 1 ชม. เปิดขาย {{eventTitle}} — ทีมงานพร้อมกดให้คุณ',
      channels: 'Push, LINE',
      category: 'REMINDER',
    },
    {
      key: 'agent.otp_needed',
      sample: 'ทีมงานต้องการ OTP จากแพลตฟอร์มเพื่อเข้าสู่ระบบบัญชีของคุณ',
      channels: 'Push, LINE (ด่วน)',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'agent.decision_needed',
      sample: 'กดตามเงื่อนไข 1–4 ไม่ได้ มีทางเลือก {{option}} — ตอบภายใน {{minutes}} นาที',
      channels: 'Push, LINE, SMS (ด่วน)',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'agent.secured',
      sample: 'กดบัตรได้แล้ว! เงื่อนไขที่ {{rank}} · คืนส่วนต่าง {{refund}}',
      channels: 'ทุกช่องทาง',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'agent.failed',
      sample: 'ขออภัย กดบัตรไม่สำเร็จ ระบบคืนค่าบัตร {{amount}} ให้แล้ว (ไม่รวมค่าบริการ {{fee}})',
      channels: 'ทุกช่องทาง',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'agent.delivered',
      sample: 'ส่งมอบบัตร {{eventTitle}} แล้ว กรุณากดยืนยันว่าได้รับ',
      channels: 'In-app, Push, LINE',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'agent.waitlist_open',
      sample: 'มีที่ว่างรับฝากกด {{eventTitle}} แล้ว',
      channels: 'Push, LINE',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'event.reminder',
      sample: 'อีก 1 วันถึงงาน {{eventTitle}}',
      channels: 'Push, LINE',
      category: 'REMINDER',
    },
    {
      key: 'event.cancelled',
      sample: 'งาน {{eventTitle}} ถูกยกเลิก ระบบจะคืนเงินให้อัตโนมัติ',
      channels: 'ทุกช่องทาง',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'refund.succeeded',
      sample: 'คืนเงิน {{amount}} สำเร็จแล้ว',
      channels: 'In-app, Email',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'rental.confirmed',
      sample: 'ยืนยันการเช่า {{productName}} {{startAt}}–{{endAt}}',
      channels: 'In-app, Email, LINE',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'rental.ready',
      sample: 'อุปกรณ์พร้อมรับที่ {{branch}} แล้ว',
      channels: 'Push, LINE',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'rental.return_due',
      sample: 'ถึงกำหนดคืนกล้องพรุ่งนี้ {{endAt}}',
      channels: 'Push, LINE',
      category: 'REMINDER',
    },
    {
      key: 'rental.overdue',
      sample: 'เลยกำหนดคืน {{productName}} มีค่าปรับ {{fee}}/วัน',
      channels: 'ทุกช่องทาง',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'rental.deposit_released',
      sample: 'คืนมัดจำ {{amount}} แล้ว',
      channels: 'In-app, Email',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'resale.approved',
      sample: 'ประกาศขายบัตรของคุณผ่านการตรวจสอบ',
      channels: 'In-app, Email',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'resale.rejected',
      sample: 'ประกาศขายบัตรของคุณไม่ผ่านการตรวจสอบ',
      channels: 'In-app, Email',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'resale.sold',
      sample: 'บัตรที่คุณฝากขายถูกขายแล้ว',
      channels: 'ทุกช่องทาง',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'resale.deliver_due',
      sample: 'กรุณาส่งมอบบัตรภายใน {{deadline}}',
      channels: 'Push, LINE, Email',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'resale.completed',
      sample: 'ยอด {{amount}} เข้ากระเป๋าเงินแล้ว',
      channels: 'In-app, Push',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'payout.paid',
      sample: 'โอนเงิน {{amount}} สำเร็จ',
      channels: 'In-app, Email',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'payout.failed',
      sample: 'โอนเงิน {{amount}} ไม่สำเร็จ',
      channels: 'In-app, Email',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'kyc.approved',
      sample: 'ยืนยันตัวตนสำเร็จ',
      channels: 'In-app, Email',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'kyc.rejected',
      sample: 'ยืนยันตัวตนไม่สำเร็จ',
      channels: 'In-app, Email',
      category: 'TRANSACTIONAL',
    },
    {
      key: 'wishlist.on_sale',
      sample: '{{eventTitle}} เปิดขายแล้ว',
      channels: 'Push, LINE',
      category: 'MARKETING',
    },
  ];

/** คำอธิบาย + ค่าตั้งต้นของ System Settings ตาม docs/05 §8 */
const SETTING_INFO: Record<string, { desc: string; default: unknown }> = {
  'agent.feePercent': { desc: 'ค่าบริการกดแทน (% ของค่าบัตร)', default: 10 },
  'agent.minFeeSatang': { desc: 'ค่าบริการขั้นต่ำต่อคำขอ (สตางค์)', default: 20000 },
  'agent.maxPreferences': { desc: 'จำนวนเงื่อนไขสูงสุดที่ลูกค้าเรียงลำดับได้', default: 4 },
  'agent.quoteSlaHours': { desc: 'SLA ทีมงานเสนอราคา (ชม.)', default: 12 },
  'agent.requestCloseHours': { desc: 'ปิดรับคำขอก่อนเปิดขาย (ชม.)', default: 24 },
  'agent.paymentHoldMinutes': { desc: 'เวลาชำระเงินหลังได้ใบเสนอราคา (นาที)', default: 30 },
  'agent.assignLeadHours': { desc: 'มอบหมาย Agent ล่วงหน้าก่อนเปิดขาย (ชม.)', default: 2 },
  'agent.maxRequestsPerAgent': { desc: 'จำนวนคำขอสูงสุดต่อ Agent ต่อรอบเปิดขาย', default: 3 },
  'agent.decisionTimeoutMinutes': {
    desc: 'เวลาให้ลูกค้าตอบทางเลือกเมื่อกดตามเงื่อนไขไม่ได้ (นาที)',
    default: 15,
  },
  'agent.autoCompleteHours': {
    desc: 'ปิดงานอัตโนมัติหลังส่งมอบ ถ้าลูกค้าไม่กดยืนยัน (ชม.)',
    default: 72,
  },
  'agent.credentialRevealBeforeMinutes': {
    desc: 'Agent เปิดดูรหัสบัญชีลูกค้าได้ก่อนเปิดขาย (นาที)',
    default: 120,
  },
  'agent.credentialRetentionHours': {
    desc: 'ลบรหัสบัญชีลูกค้าอัตโนมัติหลังจบงาน (ชม.)',
    default: 24,
  },
  'agent.refundFeeOnEventCancel': { desc: 'คืนค่าบริการเมื่องานถูกยกเลิก', default: true },
  'agent.refundFeeOnFailure': {
    desc: 'คืนค่าบริการเมื่อกดไม่สำเร็จ (ค่าตั้งต้น: ไม่คืน)',
    default: false,
  },
  'rental.holdMinutes': { desc: 'ล็อกเครื่องระหว่างรอชำระเงิน (นาที)', default: 15 },
  'rental.bufferHours': { desc: 'เวลากันไว้ตรวจ/ทำความสะอาดระหว่างการเช่า (ชม.)', default: 24 },
  'rental.graceMinutes': { desc: 'ผ่อนผันคืนช้าก่อนคิดค่าปรับ (นาที)', default: 60 },
  'rental.maxDays': { desc: 'จำนวนวันเช่าสูงสุดต่อครั้ง', default: 14 },
  'rental.minLeadHours': { desc: 'จองล่วงหน้าอย่างน้อย (ชม.)', default: 12 },
  'rental.lateFeeMultiplier': { desc: 'ตัวคูณค่าปรับคืนช้า (เท่าของค่าเช่ารายวัน)', default: 1.5 },
  'rental.depositReleaseDays': { desc: 'คืนมัดจำภายใน (วัน) หลังตรวจรับคืน', default: 3 },
  'resale.priceCapPercent': { desc: 'เพดานราคาฝากขาย (% ของราคาหน้าบัตร)', default: 120 },
  'resale.sellerFeePercent': { desc: 'ค่าธรรมเนียมผู้ขาย (%)', default: 10 },
  'resale.buyerFeePercent': { desc: 'ค่าธรรมเนียมผู้ซื้อ (%)', default: 5 },
  'resale.buyerFeeMinSatang': { desc: 'ค่าธรรมเนียมผู้ซื้อขั้นต่ำ (สตางค์)', default: 2000 },
  'resale.minPriceSatang': { desc: 'ราคาขายขั้นต่ำ (สตางค์)', default: 10000 },
  'resale.closeHoursBefore': { desc: 'ปิดการขายก่อนงานเริ่ม (ชม.)', default: 6 },
  'resale.deliveryHours': { desc: 'ผู้ขายต้องส่งมอบบัตรภายใน (ชม.)', default: 24 },
  'resale.releaseHours': { desc: 'ปล่อยเงินให้ผู้ขายหลังส่งมอบ (ชม.)', default: 24 },
  'resale.holdMinutes': { desc: 'ล็อกประกาศระหว่างผู้ซื้อชำระเงิน (นาที)', default: 10 },
  'resale.disputeWindowHours': { desc: 'ช่วงเวลาเปิดข้อพิพาทหลังส่งมอบ (ชม.)', default: 2 },
  'payout.minSatang': { desc: 'ยอดถอนเงินขั้นต่ำ (สตางค์)', default: 10000 },
  'payout.feeSatang': { desc: 'ค่าธรรมเนียมถอนเงิน (สตางค์)', default: 0 },
  'payout.newBankAccountHoldHours': {
    desc: 'พักการถอนหลังเพิ่มบัญชีธนาคารใหม่ (ชม.)',
    default: 24,
  },
  'payment.providers': {
    desc: 'ผู้ให้บริการชำระเงินต่อช่องทาง (secret อยู่ใน env/vault ไม่อยู่ใน DB)',
    default: { CARD: 'mock', PROMPTPAY: 'mock', MOBILE_BANKING: 'mock' },
  },
  'system.maintenanceMode': { desc: 'โหมดปิดปรับปรุงระบบ', default: false },
  'system.deployFreezeWindows': { desc: 'ช่วงห้าม deploy (เช่น ช่วงเปิดขายใหญ่)', default: [] },
};

const SETTING_GROUP_LABEL: Record<string, string> = {
  agent: 'บริการกดบัตรแทน',
  rental: 'เช่ากล้อง',
  resale: 'ฝากขายบัตร',
  payout: 'ถอนเงิน',
  payment: 'การชำระเงิน',
  system: 'ระบบ',
};

/**
 * หลังบ้าน (อ่านอย่างเดียว): เนื้อหา & การตลาด (คูปอง, แจ้งเตือน, Banner/หน้าเนื้อหา) และระบบ (ทีมงาน & Role, ตั้งค่า, Audit log)
 * ทุก endpoint ต้องมี @RequirePermission(...) — guard ตรวจสิทธิ์จาก DB ทุก request; ขอบเขตแบบจำกัด (เช่น Agent เห็นเฉพาะงานที่ได้รับมอบหมาย) กรองใน query
 */
@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(AdminAuthGuard)
@Controller('admin')
export class BackofficeSystemController {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  // ───────── คูปอง & โปรโมชั่น ─────────
  @Get('coupons')
  @RequireModule('coupons')
  @RequirePermission('content')
  async coupons(@Query('status') status?: string) {
    const now = this.clock.now();
    const [coupons, promotions, redemptions, collected] = await Promise.all([
      this.prisma.db.coupon.findMany({
        orderBy: [{ isActive: 'desc' }, { startsAt: 'desc' }],
        take: 100,
        include: { _count: { select: { redemptions: true, collectedBy: true } } },
      }),
      this.prisma.db.promotion.findMany({
        orderBy: [{ sortOrder: 'asc' }, { startsAt: 'desc' }],
        take: 100,
      }),
      this.prisma.db.couponRedemption.count(),
      this.prisma.db.userCoupon.count(),
    ]);
    const codeById = new Map(coupons.map((c) => [c.id, c.code]));
    const rows = coupons.map((c) => {
      const schedule = scheduleOf(c.isActive, c.startsAt, c.endsAt, now);
      const exhausted = c.totalLimit != null && c.usedCount >= c.totalLimit;
      return {
        id: c.id,
        code: c.code,
        type: c.type,
        value: c.value,
        maxDiscountSatang: c.maxDiscountSatang,
        minSpendSatang: c.minSpendSatang,
        appliesTo: c.appliesTo,
        listingCount: c.listingIds.length,
        totalLimit: c.totalLimit,
        perUserLimit: c.perUserLimit,
        usedCount: c.usedCount,
        redemptions: c._count.redemptions,
        collected: c._count.collectedBy,
        startsAt: c.startsAt.toISOString(),
        endsAt: c.endsAt.toISOString(),
        isActive: c.isActive,
        isPublic: c.isPublic,
        state: schedule === 'LIVE' && exhausted ? ('EXHAUSTED' as const) : schedule,
      };
    });
    const count = (s: string) => rows.filter((r) => r.state === s).length;
    const filtered = status ? rows.filter((r) => r.state === status) : rows;
    return {
      stats: {
        total: rows.length,
        live: count('LIVE'),
        upcoming: count('UPCOMING'),
        expired: count('EXPIRED'),
        inactive: count('INACTIVE'),
        exhausted: count('EXHAUSTED'),
        redemptions,
        collected,
      },
      data: filtered,
      promotions: promotions.map((p) => ({
        id: p.id,
        title: p.title,
        couponCode: p.couponId ? (codeById.get(p.couponId) ?? null) : null,
        linkUrl: p.linkUrl,
        startsAt: p.startsAt.toISOString(),
        endsAt: p.endsAt.toISOString(),
        isActive: p.isActive,
        sortOrder: p.sortOrder,
        state: scheduleOf(p.isActive, p.startsAt, p.endsAt, now),
      })),
    };
  }

  // ───────── แจ้งเตือน & Broadcast (สิทธิ์จำกัด COUPONS_ONLY ห้าม) ─────────
  @Get('notifications')
  @RequireModule('notifications')
  @RequirePermission('content')
  async notifications(@CurrentAdmin() admin: AuthAdmin) {
    requireAccess(admin, 'content', { deny: ['COUPONS_ONLY'] });
    const [templates, sentByType, deliveries, totalSent, unread, marketingLatest] =
      await Promise.all([
        this.prisma.db.notificationTemplate.findMany({ orderBy: { key: 'asc' }, take: 100 }),
        this.prisma.db.notification.groupBy({ by: ['type'], _count: { _all: true } }),
        this.prisma.db.notificationDelivery.groupBy({
          by: ['status'],
          _count: { _all: true },
        }),
        this.prisma.db.notification.count(),
        this.prisma.db.notification.count({ where: { readAt: null } }),
        // consent ล่าสุดของแต่ละคน (type MARKETING) — broadcast ส่งได้เฉพาะคนที่ล่าสุด granted = true
        this.prisma.db.consent.findMany({
          where: { type: 'MARKETING', user: { deletedAt: null, status: 'ACTIVE' } },
          orderBy: [{ userId: 'asc' }, { createdAt: 'desc' }],
          distinct: ['userId'],
          select: { userId: true, granted: true },
        }),
      ]);
    const sentMap = new Map(sentByType.map((s) => [s.type, s._count._all]));
    const inDb = new Map(templates.map((t) => [t.key, t]));
    const titleOf = (content: unknown) => {
      const th = (content as { th?: { title?: unknown } } | null)?.th;
      return typeof th?.title === 'string' ? th.title : null;
    };
    const catalogKeys = new Set(NOTIFICATION_CATALOG.map((c) => c.key));
    return {
      stats: {
        catalogSize: NOTIFICATION_CATALOG.length,
        templatesInDb: templates.length,
        totalSent,
        unread,
        marketingConsentUsers: marketingLatest.filter((c) => c.granted).length,
        deliveries: Object.fromEntries(deliveries.map((d) => [d.status, d._count._all])),
      },
      catalog: NOTIFICATION_CATALOG.map((c) => {
        const t = inDb.get(c.key);
        return {
          ...c,
          inDb: !!t,
          dbTitle: t ? titleOf(t.content) : null,
          updatedAt: t?.updatedAt.toISOString() ?? null,
          sent: sentMap.get(c.key) ?? 0,
        };
      }),
      // template ใน DB ที่ไม่อยู่ใน catalog ของเอกสาร (ถ้ามี)
      extraTemplates: templates
        .filter((t) => !catalogKeys.has(t.key))
        .map((t) => ({
          key: t.key,
          category: t.category,
          title: titleOf(t.content),
          updatedAt: t.updatedAt.toISOString(),
          sent: sentMap.get(t.key) ?? 0,
        })),
    };
  }

  // ───────── Banner, หน้าเนื้อหา (legal), FAQ (สิทธิ์จำกัด COUPONS_ONLY ห้าม) ─────────
  @Get('content')
  @RequireModule('content')
  @RequirePermission('content')
  async content(@CurrentAdmin() admin: AuthAdmin) {
    requireAccess(admin, 'content', { deny: ['COUPONS_ONLY'] });
    const now = this.clock.now();
    const [banners, pages, faq] = await Promise.all([
      this.prisma.db.banner.findMany({
        where: { deletedAt: null },
        orderBy: [{ placement: 'asc' }, { sortOrder: 'asc' }, { startsAt: 'desc' }],
        take: 100,
      }),
      this.prisma.db.contentPage.findMany({
        orderBy: [{ kind: 'asc' }, { slug: 'asc' }, { locale: 'asc' }, { createdAt: 'desc' }],
        take: 100,
        select: {
          id: true,
          kind: true,
          slug: true,
          locale: true,
          title: true,
          version: true,
          publishedAt: true,
          createdAt: true,
          body: true,
        },
      }),
      this.prisma.db.faqArticle.findMany({
        orderBy: [{ category: 'asc' }, { sortOrder: 'asc' }],
        take: 100,
        select: {
          id: true,
          category: true,
          slug: true,
          locale: true,
          title: true,
          sortOrder: true,
          isPublished: true,
          updatedAt: true,
        },
      }),
    ]);
    const bannerRows = banners.map((b) => ({
      id: b.id,
      title: b.title,
      placement: b.placement,
      sortOrder: b.sortOrder,
      linkUrl: b.linkUrl,
      hasMobileImage: b.imageMobileKey != null,
      startsAt: b.startsAt.toISOString(),
      endsAt: b.endsAt.toISOString(),
      isActive: b.isActive,
      schedule: scheduleOf(b.isActive, b.startsAt, b.endsAt, now),
    }));
    // version ที่ใช้งานอยู่ = เผยแพร่แล้วล่าสุดของ slug+locale
    const current = new Map<string, { id: string; at: number }>();
    for (const p of pages) {
      if (!p.publishedAt || p.publishedAt > now) continue;
      const k = `${p.slug}|${p.locale}`;
      const at = p.publishedAt.getTime();
      if (!current.has(k) || current.get(k)!.at < at) current.set(k, { id: p.id, at });
    }
    const bannerCount = (s: Schedule) => bannerRows.filter((b) => b.schedule === s).length;
    return {
      stats: {
        banners: bannerRows.length,
        bannersLive: bannerCount('LIVE'),
        bannersUpcoming: bannerCount('UPCOMING'),
        bannersExpired: bannerCount('EXPIRED'),
        pages: pages.length,
        faq: faq.length,
        faqPublished: faq.filter((f) => f.isPublished).length,
      },
      banners: bannerRows,
      pages: pages.map((p) => ({
        id: p.id,
        kind: p.kind,
        slug: p.slug,
        locale: p.locale,
        title: p.title,
        version: p.version,
        publishedAt: p.publishedAt?.toISOString() ?? null,
        createdAt: p.createdAt.toISOString(),
        bodyChars: p.body.length,
        isCurrent: current.get(`${p.slug}|${p.locale}`)?.id === p.id,
      })),
      faq: faq.map((f) => ({ ...f, updatedAt: f.updatedAt.toISOString() })),
    };
  }

  // ───────── ทีมงาน & Role (SUPER_ADMIN เท่านั้น) ─────────
  @Get('admins')
  @RequireModule('admins')
  @RequirePermission('adminsSettings')
  async admins() {
    // select เฉพาะ field ที่แสดงได้ — ไม่อ่าน passwordHash / totpSecretEnc ออกมาเลย (TOTP ตั้งแล้วหรือยังใช้ query แยกที่คืนแค่ id)
    const [rows, withTotp] = await Promise.all([
      this.prisma.db.adminUser.findMany({
        orderBy: [{ isActive: 'desc' }, { createdAt: 'asc' }],
        take: 100,
        select: {
          id: true,
          name: true,
          email: true,
          roles: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true,
          _count: { select: { assignedRequests: true, auditLogs: true } },
        },
      }),
      this.prisma.db.adminUser.findMany({
        where: { totpSecretEnc: { not: null } },
        select: { id: true },
        take: 1000,
      }),
    ]);
    const totpIds = new Set(withTotp.map((a) => a.id));
    const data = rows.map((a) => ({
      id: a.id,
      name: a.name,
      email: a.email,
      roles: a.roles,
      isActive: a.isActive,
      totpEnabled: totpIds.has(a.id),
      lastLoginAt: a.lastLoginAt?.toISOString() ?? null,
      createdAt: a.createdAt.toISOString(),
      assignedRequests: a._count.assignedRequests,
      auditEntries: a._count.auditLogs,
    }));
    const byRole: Record<string, number> = {};
    for (const a of data) if (a.isActive) for (const r of a.roles) byRole[r] = (byRole[r] ?? 0) + 1;
    return {
      stats: {
        total: data.length,
        active: data.filter((a) => a.isActive).length,
        totpEnabled: data.filter((a) => a.totpEnabled).length,
        superAdmins: byRole.SUPER_ADMIN ?? 0,
        byRole,
      },
      data,
    };
  }

  // ───────── ตั้งค่าระบบ (SUPER_ADMIN เท่านั้น) — /admin/settings เดิมเป็น endpoint ตัวอย่างของ AdminController ─────────
  @Get('system-settings')
  @RequireModule('settings')
  @RequirePermission('adminsSettings')
  async systemSettings() {
    const rows = await this.prisma.db.systemSetting.findMany({
      orderBy: { key: 'asc' },
      take: 200,
    });
    const editorIds = [...new Set(rows.map((r) => r.updatedById).filter((x): x is string => !!x))];
    const editors = editorIds.length
      ? await this.prisma.db.adminUser.findMany({
          where: { id: { in: editorIds } },
          select: { id: true, name: true },
        })
      : [];
    const editorName = new Map(editors.map((e) => [e.id, e.name]));
    const groups = new Map<string, unknown[]>();
    let maskedCount = 0;
    for (const r of rows) {
      const prefix = r.key.includes('.') ? r.key.split('.')[0]! : 'other';
      const secretKey = SECRET_KEY.test(lastSegment(r.key));
      const nested = secretKey ? { value: MASK, masked: true } : maskSecrets(r.value);
      if (nested.masked) maskedCount += 1;
      const info = SETTING_INFO[r.key];
      const item = {
        key: r.key,
        value: nested.value,
        masked: nested.masked,
        description: info?.desc ?? null,
        default: info?.default ?? null,
        isDefault:
          info != null && !nested.masked
            ? JSON.stringify(info.default) === JSON.stringify(r.value)
            : null,
        updatedAt: r.updatedAt.toISOString(),
        updatedBy: r.updatedById ? (editorName.get(r.updatedById) ?? 'ทีมงาน') : null,
      };
      if (!groups.has(prefix)) groups.set(prefix, []);
      groups.get(prefix)!.push(item);
    }
    const order = Object.keys(SETTING_GROUP_LABEL);
    const rank = (p: string) => (order.includes(p) ? order.indexOf(p) : order.length);
    return {
      stats: {
        total: rows.length,
        groups: groups.size,
        changedFromDefault: [...groups.values()]
          .flat()
          .filter((i) => (i as { isDefault: boolean | null }).isDefault === false).length,
        masked: maskedCount,
      },
      groups: [...groups.entries()]
        .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
        .map(([prefix, items]) => ({
          prefix,
          label: SETTING_GROUP_LABEL[prefix] ?? prefix,
          items,
        })),
    };
  }

  // ───────── Audit log (ADMIN อ่านอย่างเดียว) ─────────
  @Get('audit-logs')
  @RequireModule('audit-log')
  @RequirePermission('auditLog')
  async auditLogs(
    @Query('actorType') actorType?: string,
    @Query('entityType') entityType?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const gte = bangkokDay(from, false);
    const lte = bangkokDay(to, true);
    if (actorType && !['ADMIN', 'USER', 'SYSTEM'].includes(actorType))
      throw new ApiException(ErrorCode.VALIDATION_FAILED);
    const where = {
      ...(actorType ? { actorType } : {}),
      ...(entityType ? { entityType } : {}),
      ...(gte || lte ? { createdAt: { ...(gte ? { gte } : {}), ...(lte ? { lte } : {}) } } : {}),
    };
    const since = new Date(this.clock.now().getTime() - 24 * 3600 * 1000);
    const [rows, matched, total, last24h, entityTypes, actorTypes] = await Promise.all([
      this.prisma.db.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: {
          id: true,
          actorType: true,
          action: true,
          entityType: true,
          entityId: true,
          createdAt: true,
          admin: { select: { name: true, email: true } },
          userId: true,
        },
      }),
      this.prisma.db.auditLog.count({ where }),
      this.prisma.db.auditLog.count(),
      this.prisma.db.auditLog.count({ where: { createdAt: { gte: since } } }),
      this.prisma.db.auditLog.groupBy({ by: ['entityType'], _count: { _all: true } }),
      this.prisma.db.auditLog.groupBy({ by: ['actorType'], _count: { _all: true } }),
    ]);
    return {
      stats: {
        total,
        matched,
        last24h,
        entityTypes: entityTypes
          .map((e) => ({ value: e.entityType, count: e._count._all }))
          .sort((a, b) => a.value.localeCompare(b.value)),
        actorTypes: Object.fromEntries(actorTypes.map((a) => [a.actorType, a._count._all])),
      },
      data: rows.map((r) => ({
        id: r.id,
        actorType: r.actorType,
        actor: r.admin
          ? `${r.admin.name} (${r.admin.email})`
          : r.userId
            ? `ผู้ใช้ ${r.userId}`
            : null,
        action: r.action,
        entityType: r.entityType,
        entityId: r.entityId,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }

  @Get('audit-logs/:id')
  @RequireModule('audit-log')
  @RequirePermission('auditLog')
  async auditLog(@Param('id') id: string) {
    const r = await this.prisma.db.auditLog.findUnique({
      where: { id },
      include: { admin: { select: { name: true, email: true } } },
    });
    if (!r) throw new ApiException(ErrorCode.NOT_FOUND);
    // before/after ควรถูก redact ตั้งแต่ตอนบันทึก — ปิดซ้ำอีกชั้นก่อนส่งออก
    return {
      id: r.id,
      actorType: r.actorType,
      actor: r.admin ? { name: r.admin.name, email: r.admin.email } : null,
      userId: r.userId,
      action: r.action,
      entityType: r.entityType,
      entityId: r.entityId,
      before: maskSecrets(r.before).value ?? null,
      after: maskSecrets(r.after).value ?? null,
      ip: r.ip,
      userAgent: r.userAgent,
      createdAt: r.createdAt.toISOString(),
    };
  }
}
