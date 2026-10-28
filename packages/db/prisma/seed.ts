/**
 * Seed ข้อมูลทดสอบ (prompts/01-database.md §6) — idempotent: ทุกแถวใช้ id คงที่ + upsert รันซ้ำได้
 * เวลาทั้งหมดคำนวณจาก "ตอนนี้" เพื่อให้หน้าเว็บมี countdown ที่สมจริงทุกครั้งที่ seed
 */
import { randomBytes } from 'node:crypto';

import { hash } from '@node-rs/argon2';
import { PrismaClient, type Prisma } from '@prisma/client';
import { DEFAULT_SETTINGS, applyPercent, quoteAgentRequest } from '@trionnext/shared';

import { fieldKeyring, vaultKeyring } from '../src/crypto.js';
import { formatDocumentNo } from '../src/document-no.js';

const prisma = new PrismaClient();
const field = fieldKeyring();
const vault = vaultKeyring();

const NOW = new Date();
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const at = (ms: number) => new Date(NOW.getTime() + ms);
/** วันที่ +days จากวันนี้ เวลา hour:00 ตามเวลาไทย (UTC+7) — ให้รอบแสดง/เวลาเปิดขายดูเป็นเวลาจริง */
function bkk(days: number, hour: number): Date {
  const local = new Date(NOW.getTime() + 7 * HOUR + days * DAY);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), hour - 7));
}
const baht = (n: number) => n * 100;

type Delegate = {
  upsert(args: { where: { id: string }; create: object; update: object }): Promise<unknown>;
};

/** upsert ด้วย id คงที่ */
async function up(delegate: unknown, id: string, data: object) {
  await (delegate as Delegate).upsert({ where: { id }, create: { id, ...data }, update: data });
}

function base32Secret(bytes = 20): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const buf = randomBytes(bytes);
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  return out;
}

async function seedSettings() {
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await prisma.systemSetting.upsert({
      where: { key },
      create: { key, value: value as Prisma.InputJsonValue },
      update: { value: value as Prisma.InputJsonValue },
    });
  }
}

async function seedAdmins() {
  const passwordHash = await hash('Admin#1234');
  const admins = [
    { id: 'adm_super', email: 'super@trionnext.local', name: 'Super Admin', roles: ['SUPER_ADMIN'] },
    { id: 'adm_admin', email: 'admin@trionnext.local', name: 'แอดมิน', roles: ['ADMIN'] },
    { id: 'adm_crm', email: 'crm@trionnext.local', name: 'ทีม CRM', roles: ['ADMIN'] },
    { id: 'adm_acc', email: 'acc@trionnext.local', name: 'ทีม ACC', roles: ['ADMIN'] },
  ] as const;
  // ทีมเริ่มต้น CRM / ACC สร้างใน migration 20261024150000_admin_teams — seed แค่ใส่สมาชิกตัวอย่าง
  // แอดมินอยู่ทั้งสองทีม (เห็นรวมกัน), crm@ / acc@ อยู่ทีมเดียว
  const teamMembers = [
    ['team_crm', 'adm_admin'],
    ['team_acc', 'adm_admin'],
    ['team_crm', 'adm_crm'],
    ['team_acc', 'adm_acc'],
  ] as const;
  // บัญชีทดลองเดิมแยกตาม role (ก่อนรวมเป็น ADMIN 2026-10-24) — DB ที่เคย seed ไว้: ปิดบัญชี ไม่ลบ เพราะอาจมีประวัติอ้างอิง
  await prisma.adminUser.updateMany({
    where: { id: { in: ['adm_ops', 'adm_agent', 'adm_finance', 'adm_content', 'adm_support'] } },
    data: { isActive: false },
  });
  const printed: { email: string; totp: string }[] = [];
  for (const a of admins) {
    const existing = await prisma.adminUser.findUnique({ where: { id: a.id } });
    // คง TOTP เดิมไว้ถ้าเคย seed แล้ว เพื่อไม่ให้ authenticator ที่ผูกไว้ใช้ไม่ได้
    const totp = existing?.totpSecretEnc ? field.decrypt(existing.totpSecretEnc) : base32Secret();
    await up(prisma.adminUser, a.id, {
      email: a.email,
      name: a.name,
      passwordHash,
      totpSecretEnc: field.encrypt(totp),
      roles: [...a.roles],
      isActive: true,
    });
    printed.push({ email: a.email, totp });
  }
  for (const [teamId, adminId] of teamMembers) {
    await prisma.adminTeamMember.upsert({
      where: { teamId_adminId: { teamId, adminId } },
      create: { teamId, adminId },
      update: {},
    });
  }
  console.log('\nAdmin accounts (password: Admin#1234)');
  console.table(printed);
}

async function seedUsers() {
  const passwordHash = await hash('User#1234');
  await up(prisma.user, 'usr_mintra', {
    email: 'mintra@example.com',
    emailVerifiedAt: at(-30 * DAY),
    phone: '+66812345601',
    phoneVerifiedAt: at(-30 * DAY),
    passwordHash,
    displayName: 'มินตรา',
    firstName: 'มินตรา',
    lastName: 'ใจดี',
    kycStatus: 'APPROVED',
  });
  await up(prisma.user, 'usr_krit', {
    email: 'krit@example.com',
    emailVerifiedAt: at(-10 * DAY),
    phone: '+66812345602',
    phoneVerifiedAt: at(-10 * DAY),
    passwordHash,
    displayName: 'กฤต',
    firstName: 'กฤต',
    lastName: 'สมบูรณ์',
    kycStatus: 'NONE',
  });
  await up(prisma.user, 'usr_ploy', {
    email: 'ploy@example.com',
    passwordHash,
    displayName: 'พลอย',
    kycStatus: 'NONE',
  });
  await up(prisma.kycSubmission, 'kyc_mintra', {
    userId: 'usr_mintra',
    fullNameTh: 'มินตรา ใจดี',
    fullNameEn: 'Mintra Jaidee',
    nationalIdEnc: field.encrypt('1103700000001'),
    nationalIdLast4: '0001',
    dateOfBirth: new Date('1998-04-12T00:00:00Z'),
    idCardImageKey: 'seed/kyc/mintra-id.jpg',
    selfieImageKey: 'seed/kyc/mintra-selfie.jpg',
    status: 'APPROVED',
    reviewedById: 'adm_admin',
    reviewedAt: at(-29 * DAY),
  });
  await up(prisma.address, 'addr_mintra', {
    userId: 'usr_mintra',
    label: 'คอนโด',
    recipient: 'มินตรา ใจดี',
    phone: '+66812345601',
    line1: '99/12 ถนนพระราม 9',
    subdistrict: 'ห้วยขวาง',
    district: 'ห้วยขวาง',
    province: 'กรุงเทพมหานคร',
    postalCode: '10310',
    isDefault: true,
  });
}

async function seedPlatforms() {
  await up(prisma.sourcePlatform, 'plt_tickethub', {
    name: 'TicketHub',
    website: 'https://tickethub.example',
    supportsTransfer: true,
    allowedMethods: ['COMPANY_ACCOUNT', 'PHYSICAL'],
    deliveryMethods: ['TRANSFER', 'EFILE', 'PHYSICAL_SHIP', 'PHYSICAL_MEETUP'],
    termsNote: 'โอนบัตรเปลี่ยนชื่อผู้ถือได้ 1 ครั้ง ก่อนวันงาน 24 ชม. · จำกัด 4 ใบต่อบัญชีต่อรอบ',
  });
  await up(prisma.sourcePlatform, 'plt_eventpass', {
    name: 'EventPass',
    website: 'https://eventpass.example',
    supportsTransfer: false,
    allowedMethods: ['CUSTOMER_ACCOUNT'],
    deliveryMethods: ['IN_CUSTOMER_ACCOUNT'],
    termsNote: 'บัตรผูกกับบัญชีผู้ซื้อ โอนไม่ได้ · ต้องยืนยัน OTP ทาง SMS ตอน login',
  });
  for (const [i, label] of ['TH-Hub-01', 'TH-Hub-02', 'TH-Hub-03'].entries()) {
    await up(prisma.bookingAccount, `bka_hub_${i + 1}`, {
      platformId: 'plt_tickethub',
      label,
      loginEnc: vault.encrypt(`ops+hub${i + 1}@trionnext.local`),
      secretEnc: vault.encrypt(`dev-only-secret-${i + 1}`),
      maxRequestsPerOnSale: 1,
      isActive: true,
    });
  }
}

interface ListingSeed {
  id: string;
  slug: string;
  title: string;
  titleEn: string;
  eventType: string;
  artists: string[];
  venueName: string;
  province: string;
  description: string;
  platformId: string;
  allowedMethods: string[];
  onSaleAt: Date;
  requestCloseAt: Date;
  showStarts: [Date, Date];
  capacity: number;
  confirmedCount: number;
  status: 'COMING_SOON' | 'OPEN' | 'FULL' | 'CLOSED';
  zones: { name: string; face: number; fee: number; seated: boolean }[];
  limit: number;
}

const LISTINGS: ListingSeed[] = [
  {
    id: 'lst_neon',
    slug: 'neon-tide-bangkok-2026',
    title: 'NEON TIDE Asia Tour 2026 in Bangkok',
    titleEn: 'NEON TIDE Asia Tour 2026 in Bangkok',
    eventType: 'CONCERT',
    artists: ['NEON TIDE'],
    venueName: 'อิมแพ็ค อารีน่า เมืองทองธานี',
    province: 'นนทบุรี',
    description:
      'คอนเสิร์ตเต็มรูปแบบครั้งแรกในไทยของวง NEON TIDE 2 รอบ เปิดขายบน TicketHub ทีมงานกดแทนด้วยบัญชีบริษัทแล้วโอนบัตรเข้าบัญชีของคุณ',
    platformId: 'plt_tickethub',
    allowedMethods: ['COMPANY_ACCOUNT'],
    onSaleAt: bkk(6, 10),
    requestCloseAt: bkk(5, 10),
    showStarts: [bkk(40, 19), bkk(41, 19)],
    capacity: 100,
    confirmedCount: 34,
    status: 'OPEN',
    limit: 4,
    zones: [
      { name: 'VIP Soundcheck', face: 6500, fee: 30, seated: false },
      { name: 'Standing A', face: 4500, fee: 30, seated: false },
      { name: 'Seat B', face: 2800, fee: 30, seated: true },
    ],
  },
  {
    id: 'lst_lumen',
    slug: 'lumen-festival-2026',
    title: 'LUMEN Music Festival 2026',
    titleEn: 'LUMEN Music Festival 2026',
    eventType: 'FESTIVAL',
    artists: ['Paper Kites Club', 'Mira Sol', 'The Wanderline'],
    venueName: 'สวนสนุกริมหาด พัทยา',
    province: 'ชลบุรี',
    description: 'เทศกาลดนตรีกลางแจ้ง 2 วัน ศิลปินกว่า 20 วง บัตรเป็นแบบรายวันและบัตรกระดาษจัดส่งถึงบ้าน',
    platformId: 'plt_tickethub',
    allowedMethods: ['COMPANY_ACCOUNT', 'PHYSICAL'],
    onSaleAt: bkk(3, 10),
    requestCloseAt: bkk(2, 10),
    showStarts: [bkk(60, 19), bkk(61, 19)],
    capacity: 40,
    confirmedCount: 37,
    status: 'OPEN',
    limit: 6,
    zones: [
      { name: 'Day Pass GA', face: 2200, fee: 25, seated: false },
      { name: 'Day Pass VIP', face: 4900, fee: 25, seated: false },
      { name: 'Camping Add-on', face: 1500, fee: 25, seated: false },
    ],
  },
  {
    id: 'lst_haru',
    slug: 'haru-fanmeeting-bangkok',
    title: 'HARU 1st Fan Meeting in Bangkok',
    titleEn: 'HARU 1st Fan Meeting in Bangkok',
    eventType: 'CONCERT',
    artists: ['HARU'],
    venueName: 'ยูเนี่ยนฮอลล์ ยูเนี่ยนมอลล์',
    province: 'กรุงเทพมหานคร',
    description: 'แฟนมีตติ้งครั้งแรกในไทย บัตรผูกกับบัญชีผู้ซื้อบน EventPass ทีมงานจะเข้าบัญชีของคุณผ่าน Credential Vault ในช่วงเวลากดเท่านั้น',
    platformId: 'plt_eventpass',
    allowedMethods: ['CUSTOMER_ACCOUNT'],
    onSaleAt: bkk(8, 10),
    requestCloseAt: bkk(7, 10),
    showStarts: [bkk(35, 14), bkk(35, 19)],
    capacity: 30,
    confirmedCount: 30,
    status: 'FULL',
    limit: 2,
    zones: [
      { name: 'Hi-Touch', face: 5800, fee: 40, seated: true },
      { name: 'Zone A', face: 3800, fee: 40, seated: true },
      { name: 'Zone B', face: 2500, fee: 40, seated: true },
    ],
  },
  {
    id: 'lst_orbit',
    slug: 'orbit-live-in-chiangmai',
    title: 'ORBIT Live in Chiang Mai',
    titleEn: 'ORBIT Live in Chiang Mai',
    eventType: 'CONCERT',
    artists: ['ORBIT'],
    venueName: 'ศูนย์ประชุมและแสดงสินค้านานาชาติ เชียงใหม่',
    province: 'เชียงใหม่',
    description: 'ปิดรับฝากกดแล้ว ทีมงานกดบัตรรอบนี้เรียบร้อย ดูบัตรฝากขายต่อได้ในแท็บด้านล่าง',
    platformId: 'plt_tickethub',
    allowedMethods: ['COMPANY_ACCOUNT', 'PHYSICAL'],
    onSaleAt: bkk(-2, 10),
    requestCloseAt: bkk(-3, 10),
    showStarts: [bkk(21, 19), bkk(22, 19)],
    capacity: 60,
    confirmedCount: 52,
    status: 'CLOSED',
    limit: 4,
    zones: [
      { name: 'Front Stage', face: 5200, fee: 30, seated: false },
      { name: 'Seat Gold', face: 3500, fee: 30, seated: true },
      { name: 'Seat Silver', face: 2000, fee: 30, seated: true },
    ],
  },
  {
    // ประกาศล่วงหน้า "เร็วๆ นี้" — เห็นงานได้แต่ยังส่งคำขอไม่ได้จนกว่า Admin กดเปิดรับ (ผู้ใช้ขอ 2026-10-26)
    id: 'lst_stella',
    slug: 'stella-parade-bangkok-2027',
    title: 'STELLA PARADE World Tour 2027 in Bangkok',
    titleEn: 'STELLA PARADE World Tour 2027 in Bangkok',
    eventType: 'CONCERT',
    artists: ['STELLA PARADE'],
    venueName: 'ราชมังคลากีฬาสถาน',
    province: 'กรุงเทพมหานคร',
    description:
      'คอนเสิร์ตสเตเดียมครั้งแรกในไทยของ STELLA PARADE เปิดขายบน TicketHub งานนี้ประกาศล่วงหน้า ทีมงานจะเปิดรับฝากกดเร็วๆ นี้ ดูรอบและโซนได้ก่อนที่หน้านี้',
    platformId: 'plt_tickethub',
    allowedMethods: ['COMPANY_ACCOUNT'],
    onSaleAt: bkk(20, 10),
    requestCloseAt: bkk(19, 10),
    showStarts: [bkk(80, 19), bkk(81, 19)],
    capacity: 120,
    confirmedCount: 0,
    status: 'COMING_SOON',
    limit: 4,
    zones: [
      { name: 'Platinum Standing', face: 7500, fee: 35, seated: false },
      { name: 'Gold Seat', face: 4800, fee: 35, seated: true },
      { name: 'Silver Seat', face: 2900, fee: 35, seated: true },
    ],
  },
];

async function seedListings() {
  for (const l of LISTINGS) {
    await up(prisma.eventListing, l.id, {
      slug: l.slug,
      kind: 'CURATED',
      title: l.title,
      titleEn: l.titleEn,
      eventType: l.eventType,
      artists: l.artists,
      venueName: l.venueName,
      province: l.province,
      description: l.description,
      posterKey: `seed/posters/${l.slug}.jpg`,
      platformId: l.platformId,
      sourceUrl: `https://${l.platformId === 'plt_eventpass' ? 'eventpass' : 'tickethub'}.example/e/${l.slug}`,
      onSaleAt: l.onSaleAt,
      requestCloseAt: l.requestCloseAt,
      platformLimitPerAccount: l.limit,
      capacity: l.capacity,
      confirmedCount: l.confirmedCount,
      feePercent: null,
      allowedMethods: l.allowedMethods,
      resaleEnabled: true,
      status: l.status,
    });
    for (const [i, startsAt] of l.showStarts.entries()) {
      await up(prisma.showtime, `${l.id}_st${i + 1}`, { listingId: l.id, startsAt, label: `รอบ ${i + 1}` });
    }
    for (const [i, z] of l.zones.entries()) {
      await up(prisma.zone, `${l.id}_z${i + 1}`, {
        listingId: l.id,
        name: z.name,
        faceValueSatang: baht(z.face),
        platformFeeSatang: baht(z.fee),
        isSeated: z.seated,
        sortOrder: i,
      });
    }
  }
  for (const userId of ['usr_krit', 'usr_ploy']) {
    await prisma.waitlistEntry.upsert({
      where: { listingId_userId: { listingId: 'lst_haru', userId } },
      create: { listingId: 'lst_haru', userId },
      update: {},
    });
  }
}

interface PrefSeed {
  rank: number;
  showtime: 1 | 2;
  zone: 1 | 2 | 3 | null;
  qty: number;
  maxPrice: number;
  together?: boolean;
  partial?: boolean;
}

function zoneOf(listingId: string, idx: number) {
  const l = LISTINGS.find((x) => x.id === listingId);
  const z = l?.zones[idx - 1];
  if (!l || !z) throw new Error(`zone ${listingId}#${idx} not found`);
  return z;
}

interface RequestSeed {
  id: string;
  seq: number;
  userId: string;
  listingId: string;
  status: Prisma.BookingRequestCreateInput['status'];
  bookingMethod: string;
  deliveryMethod: string;
  queuePosition: number;
  prefs: PrefSeed[];
  createdAgo: number;
}

const REQUESTS: RequestSeed[] = [
  {
    id: 'req_confirmed',
    seq: 1,
    userId: 'usr_mintra',
    listingId: 'lst_neon',
    status: 'CONFIRMED',
    bookingMethod: 'COMPANY_ACCOUNT',
    deliveryMethod: 'TRANSFER',
    queuePosition: 12,
    createdAgo: 2 * DAY,
    prefs: [
      { rank: 1, showtime: 1, zone: 1, qty: 2, maxPrice: 6500 },
      { rank: 2, showtime: 2, zone: 1, qty: 2, maxPrice: 6500 },
      { rank: 3, showtime: 1, zone: 2, qty: 2, maxPrice: 4500 },
      { rank: 4, showtime: 1, zone: null, qty: 2, maxPrice: 4500, partial: true },
    ],
  },
  {
    id: 'req_assigned',
    seq: 2,
    userId: 'usr_krit',
    listingId: 'lst_lumen',
    status: 'ASSIGNED',
    bookingMethod: 'PHYSICAL',
    deliveryMethod: 'PHYSICAL_SHIP',
    queuePosition: 3,
    createdAgo: 4 * DAY,
    prefs: [
      { rank: 1, showtime: 1, zone: 2, qty: 2, maxPrice: 4900 },
      { rank: 2, showtime: 1, zone: 1, qty: 2, maxPrice: 2200 },
    ],
  },
  {
    // id เดิมจากสมัยที่มีการเสนอทางเลือก (ตัดออกแล้ว — D18) คงไว้ให้ seed ซ้ำบน DB เดิมได้
    id: 'req_decision',
    seq: 3,
    userId: 'usr_mintra',
    listingId: 'lst_orbit',
    status: 'IN_PROGRESS',
    bookingMethod: 'COMPANY_ACCOUNT',
    deliveryMethod: 'TRANSFER',
    queuePosition: 18,
    createdAgo: 9 * DAY,
    prefs: [
      { rank: 1, showtime: 1, zone: 1, qty: 2, maxPrice: 5200 },
      { rank: 2, showtime: 2, zone: 1, qty: 2, maxPrice: 5200 },
    ],
  },
  {
    id: 'req_secured',
    seq: 4,
    userId: 'usr_mintra',
    listingId: 'lst_orbit',
    status: 'SECURED',
    bookingMethod: 'COMPANY_ACCOUNT',
    deliveryMethod: 'TRANSFER',
    queuePosition: 5,
    createdAgo: 12 * DAY,
    prefs: [
      { rank: 1, showtime: 1, zone: 1, qty: 2, maxPrice: 5200 },
      { rank: 2, showtime: 1, zone: 2, qty: 2, maxPrice: 3500 },
    ],
  },
  {
    id: 'req_delivered',
    seq: 5,
    userId: 'usr_mintra',
    listingId: 'lst_orbit',
    status: 'DELIVERED',
    bookingMethod: 'PHYSICAL',
    deliveryMethod: 'PHYSICAL_SHIP',
    queuePosition: 7,
    createdAgo: 11 * DAY,
    prefs: [
      { rank: 1, showtime: 2, zone: 2, qty: 1, maxPrice: 3500 },
      { rank: 2, showtime: 2, zone: 3, qty: 1, maxPrice: 2000 },
    ],
  },
  {
    id: 'req_failed',
    seq: 6,
    userId: 'usr_krit',
    listingId: 'lst_orbit',
    status: 'FAILED',
    bookingMethod: 'COMPANY_ACCOUNT',
    deliveryMethod: 'TRANSFER',
    queuePosition: 44,
    createdAgo: 8 * DAY,
    prefs: [{ rank: 1, showtime: 1, zone: 1, qty: 4, maxPrice: 5200, together: true }],
  },
];

async function seedRequests() {
  const feePercent = DEFAULT_SETTINGS['agent.feePercent'];
  const minFeeSatang = DEFAULT_SETTINGS['agent.minFeeSatang'];

  for (const r of REQUESTS) {
    const prefs = r.prefs.map((p) => {
      const zone = p.zone ? zoneOf(r.listingId, p.zone) : zoneOf(r.listingId, 1);
      return {
        ...p,
        zoneId: p.zone ? `${r.listingId}_z${p.zone}` : null,
        showtimeId: `${r.listingId}_st${p.showtime}`,
        platformFee: baht(zone.fee),
        label: p.zone ? zone.name : 'โซนใดก็ได้',
      };
    });
    const quote = quoteAgentRequest(
      prefs.map((p) => ({
        rank: p.rank,
        label: p.label,
        quantity: p.qty,
        maxPricePerTicketSatang: baht(p.maxPrice),
        platformFeePerTicketSatang: p.platformFee,
      })),
      { feePercent, minFeeSatang },
    );
    const created = at(-r.createdAgo);
    const listing = LISTINGS.find((l) => l.id === r.listingId);
    if (!listing) throw new Error('listing missing');
    const afterOnSale = ['SECURED', 'DELIVERED', 'FAILED'].includes(String(r.status));

    await up(prisma.bookingRequest, r.id, {
      requestNo: formatDocumentNo('BOOKING_REQUEST', created, r.seq),
      userId: r.userId,
      category: 'EVENT_TICKET',
      listingId: r.listingId,
      status: r.status,
      bookingMethod: r.bookingMethod,
      deliveryMethod: r.deliveryMethod,
      maxTicketSatang: quote.maxTicketSatang,
      feePercent,
      estFeeSatang: quote.estFeeSatang,
      refundTo: 'WALLET',
      attendeeNames: [],
      queuePosition: r.queuePosition,
      assignedAgentId: r.status === 'CONFIRMED' ? null : 'adm_admin',
      bookingAccountId: r.bookingMethod === 'COMPANY_ACCOUNT' && r.status !== 'CONFIRMED' ? 'bka_hub_1' : null,
      securedAt: ['SECURED', 'DELIVERED'].includes(String(r.status)) ? at(-2 * DAY + HOUR) : null,
      deliveredAt: r.status === 'DELIVERED' ? at(-DAY) : null,
      createdAt: created,
    });

    for (const p of prefs) {
      await prisma.bookingPreference.upsert({
        where: { requestId_rank: { requestId: r.id, rank: p.rank } },
        create: {
          requestId: r.id,
          rank: p.rank,
          showtimeId: p.showtimeId,
          zoneId: p.zoneId,
          quantity: p.qty,
          maxPricePerTicketSatang: baht(p.maxPrice),
          seatsTogether: p.together ?? true,
          allowPartial: p.partial ?? false,
          minQuantity: p.partial ? 1 : null,
        },
        update: {
          showtimeId: p.showtimeId,
          zoneId: p.zoneId,
          quantity: p.qty,
          maxPricePerTicketSatang: baht(p.maxPrice),
          seatsTogether: p.together ?? true,
          allowPartial: p.partial ?? false,
          minQuantity: p.partial ? 1 : null,
        },
      });
    }

    await up(prisma.order, `ord_${r.id}`, {
      orderNo: formatDocumentNo('ORDER', created, 100 + r.seq),
      userId: r.userId,
      type: 'AGENT',
      status: 'PAID',
      purpose: 'AGENT_REQUEST',
      bookingRequestId: r.id,
      subtotalSatang: quote.maxTicketSatang,
      feeSatang: quote.estFeeSatang,
      totalSatang: quote.totalSatang,
      holdExpiresAt: new Date(created.getTime() + 30 * 60_000),
      paidAt: new Date(created.getTime() + 5 * 60_000),
      createdAt: created,
    });

    if (afterOnSale) await seedAttempt(r, prefs[0]!.showtime, listing);
  }
}

async function seedAttempt(r: RequestSeed, showtime: number, listing: ListingSeed) {
  const id = `att_${r.id}`;
  const onSale = listing.onSaleAt;
  if (r.status === 'FAILED') {
    await up(prisma.bookingAttempt, id, {
      requestId: r.id,
      agentId: 'adm_admin',
      outcome: 'FAILED',
      reviewStatus: 'APPROVED',
      reviewedById: 'adm_super', // Maker–Checker: คนตรวจ ≠ ทีมงานที่กด (adm_admin)
      reviewNote: 'บัตรโซน Front Stage หมดภายใน 2 นาที ไม่ได้ตามเงื่อนไขข้อใดเลย (ต้องการ 4 ใบติดกัน)',
      createdAt: new Date(onSale.getTime() + 6 * 60_000),
      reviewedAt: new Date(onSale.getTime() + 20 * 60_000),
    });
    return;
  }
  const zone = zoneOf(r.listingId, r.prefs[0]!.zone ?? 1);
  await up(prisma.bookingAttempt, id, {
    requestId: r.id,
    agentId: 'adm_admin',
    outcome: 'SECURED_RANK',
    matchedRank: 1,
    showtimeLabel: `รอบ ${showtime}`,
    zoneLabel: zone.name,
    seatsInfo: zone.seated ? 'แถว F ที่นั่ง 21' + (r.prefs[0]!.qty > 1 ? '–22' : '') : 'บัตรยืน',
    quantity: r.prefs[0]!.qty,
    ticketPriceSatang: baht(zone.face),
    platformFeeSatang: baht(zone.fee) * r.prefs[0]!.qty,
    platformOrderRef: `TH${r.seq}88213`,
    evidenceKeys: [`seed/evidence/${r.id}-receipt.png`],
    reviewStatus: 'APPROVED',
    reviewedById: 'adm_super', // Maker–Checker: คนตรวจ ≠ ทีมงานที่กด (adm_admin)
    createdAt: new Date(onSale.getTime() + 4 * 60_000),
    reviewedAt: new Date(onSale.getTime() + 25 * 60_000),
  });

  const delivered = r.status === 'DELIVERED';
  for (let i = 0; i < r.prefs[0]!.qty; i++) {
    await up(prisma.ticket, `tkt_${r.id}_${i + 1}`, {
      requestId: r.id,
      showtimeId: `${r.listingId}_st${showtime}`,
      ownerId: r.userId,
      zoneLabel: zone.name,
      seatLabel: zone.seated ? `แถว F ที่นั่ง ${21 + i}` : null,
      faceValueSatang: baht(zone.face),
      platformOrderRef: `TH${r.seq}88213`,
      deliveryMethod: r.deliveryMethod,
      deliveryRef: delivered ? 'EMS TH1234567890' : null,
      status: delivered ? 'DELIVERED' : 'HELD_BY_COMPANY',
      deliveredAt: delivered ? at(-DAY) : null,
    });
  }
}

async function seedMessages() {
  await up(prisma.requestMessage, 'msg_decision_1', {
    requestId: 'req_decision',
    senderType: 'ADMIN',
    senderId: 'adm_admin',
    body: 'เริ่มกดรอบ 1 โซน Front Stage ให้แล้วครับ ถ้าแพลตฟอร์มขอ OTP จะทักในแชตนี้ทันที',
    createdAt: at(-3 * 60_000),
  });
}

async function seedRental() {
  await up(prisma.branch, 'br_ari', {
    name: 'Trion Next สาขาอารีย์',
    address: '12 ซอยอารีย์ 4 แขวงพญาไท เขตพญาไท กรุงเทพฯ 10400',
    openHours: { mon_sun: '10:00-20:00' },
  });

  const products = [
    { id: 'rp_a7iv', slug: 'sony-a7-iv', name: 'Sony A7 IV', brand: 'Sony', type: 'CAMERA', day: 990, deposit: 15000, value: 85000, units: 3, specs: { sensor: 'Full-frame 33MP', video: '4K60', mount: 'Sony E' } },
    { id: 'rp_r6ii', slug: 'canon-eos-r6-mark-ii', name: 'Canon EOS R6 Mark II', brand: 'Canon', type: 'CAMERA', day: 1090, deposit: 15000, value: 89000, units: 2, specs: { sensor: 'Full-frame 24MP', video: '4K60', mount: 'Canon RF' } },
    { id: 'rp_xt5', slug: 'fujifilm-x-t5', name: 'Fujifilm X-T5', brand: 'Fujifilm', type: 'CAMERA', day: 790, deposit: 10000, value: 62000, units: 2, specs: { sensor: 'APS-C 40MP', video: '6.2K30', mount: 'Fujifilm X' } },
    { id: 'rp_zve10', slug: 'sony-zv-e10-ii', name: 'Sony ZV-E10 II', brand: 'Sony', type: 'CAMERA', day: 490, deposit: 6000, value: 32000, units: 3, specs: { sensor: 'APS-C 26MP', video: '4K60', mount: 'Sony E' } },
    { id: 'rp_70200', slug: 'sony-fe-70-200-gm-ii', name: 'Sony FE 70-200mm f/2.8 GM II', brand: 'Sony', type: 'LENS', day: 890, deposit: 15000, value: 92000, units: 2, specs: { focal: '70-200mm', aperture: 'f/2.8', mount: 'Sony E' } },
    { id: 'rp_rf100500', slug: 'canon-rf-100-500', name: 'Canon RF 100-500mm f/4.5-7.1L', brand: 'Canon', type: 'LENS', day: 990, deposit: 15000, value: 98000, units: 2, specs: { focal: '100-500mm', aperture: 'f/4.5-7.1', mount: 'Canon RF' } },
    { id: 'rp_sigma150600', slug: 'sigma-150-600-dg-dn', name: 'Sigma 150-600mm DG DN Sports', brand: 'Sigma', type: 'LENS', day: 790, deposit: 12000, value: 52000, units: 2, specs: { focal: '150-600mm', aperture: 'f/5-6.3', mount: 'Sony E' } },
    { id: 'rp_ip16pm', slug: 'iphone-16-pro-max', name: 'iPhone 16 Pro Max 256GB', brand: 'Apple', type: 'PHONE', day: 590, deposit: 10000, value: 48900, units: 3, specs: { zoom: '5x optical', video: '4K120' } },
    { id: 'rp_s25u', slug: 'samsung-galaxy-s25-ultra', name: 'Samsung Galaxy S25 Ultra', brand: 'Samsung', type: 'PHONE', day: 590, deposit: 10000, value: 46900, units: 2, specs: { zoom: '100x Space Zoom', video: '8K30' } },
    { id: 'rp_x200pro', slug: 'vivo-x200-pro', name: 'vivo X200 Pro', brand: 'vivo', type: 'PHONE', day: 650, deposit: 10000, value: 37999, units: 2, specs: { zoom: '200MP periscope 3.7x', video: '4K60' } },
  ];
  for (const p of products) {
    await up(prisma.rentalProduct, p.id, {
      slug: p.slug,
      name: p.name,
      brand: p.brand,
      type: p.type,
      specs: p.specs,
      imageKeys: [`seed/rentals/${p.slug}.jpg`],
      pricing: [
        { days: 1, priceSatang: baht(p.day) },
        { days: 3, priceSatang: baht(Math.round((p.day * 26) / 10)) },
        { days: 7, priceSatang: baht(p.day * 5) },
      ],
      extraDaySatang: baht(Math.round((p.day * 8) / 10)),
      depositSatang: baht(p.deposit),
      replacementValueSatang: baht(p.value),
      isActive: true,
    });
    for (let i = 1; i <= p.units; i++) {
      await up(prisma.rentalUnit, `${p.id}_u${i}`, {
        productId: p.id,
        branchId: 'br_ari',
        serialNo: `${p.slug.toUpperCase().replace(/-/g, '').slice(0, 8)}-${String(i).padStart(3, '0')}`,
        condition: i === 1 ? 'A' : 'B',
        status: 'AVAILABLE',
      });
    }
  }

  const cameras = products.filter((p) => p.type === 'CAMERA').map((p) => ({ id: p.id }));
  const phones = products.filter((p) => p.type === 'PHONE').map((p) => ({ id: p.id }));
  const all = products.map((p) => ({ id: p.id }));
  const accessories = [
    { id: 'acc_battery', name: 'แบตเตอรี่สำรอง', price: 80, stock: 20, products: cameras },
    { id: 'acc_sd128', name: 'SD Card 128GB V60', price: 60, stock: 25, products: cameras },
    { id: 'acc_monopod', name: 'ขาตั้งกล้องโมโนพอด', price: 120, stock: 8, products: all },
    { id: 'acc_powerbank', name: 'พาวเวอร์แบงก์ 20,000mAh', price: 50, stock: 15, products: phones },
    { id: 'acc_phonelens', name: 'เลนส์เทเลคอนเวอร์เตอร์มือถือ', price: 150, stock: 6, products: phones },
  ];
  for (const a of accessories) {
    await prisma.accessory.upsert({
      where: { id: a.id },
      create: { id: a.id, name: a.name, pricePerDaySatang: baht(a.price), stock: a.stock, products: { connect: a.products } },
      update: { name: a.name, pricePerDaySatang: baht(a.price), stock: a.stock, products: { set: a.products } },
    });
  }
}

async function seedResale() {
  const sellerFee = (ask: number) => applyPercent(ask, DEFAULT_SETTINGS['resale.sellerFeePercent']);
  const buyerFee = (ask: number) => {
    const fee = applyPercent(ask, DEFAULT_SETTINGS['resale.buyerFeePercent']);
    return fee > DEFAULT_SETTINGS['resale.buyerFeeMinSatang'] ? fee : DEFAULT_SETTINGS['resale.buyerFeeMinSatang'];
  };
  const items = [
    { id: 'rs_verified', source: 'VIA_TRION', ticketId: 'tkt_req_delivered_1', listingId: 'lst_orbit', st: 2, section: 'Seat Gold', row: 'F', seat: '21', qty: 1, face: 3500, ask: 3900, status: 'LISTED' },
    { id: 'rs_ext_1', source: 'EXTERNAL', ticketId: null, listingId: 'lst_orbit', st: 1, section: 'Front Stage', row: null, seat: null, qty: 2, face: 5200, ask: 6200, status: 'LISTED' },
    { id: 'rs_ext_2', source: 'EXTERNAL', ticketId: null, listingId: 'lst_neon', st: 1, section: 'Seat B', row: 'M', seat: '8', qty: 1, face: 2800, ask: 3200, status: 'LISTED' },
    { id: 'rs_ext_3', source: 'EXTERNAL', ticketId: null, listingId: 'lst_haru', st: 1, section: 'Zone A', row: 'C', seat: '14', qty: 1, face: 3800, ask: 4400, status: 'PENDING_REVIEW' },
    { id: 'rs_ext_4', source: 'EXTERNAL', ticketId: null, listingId: 'lst_lumen', st: 2, section: 'Day Pass VIP', row: null, seat: null, qty: 1, face: 4900, ask: 5800, status: 'REJECTED' },
  ] as const;
  for (const r of items) {
    const ask = baht(r.ask);
    await up(prisma.resaleListing, r.id, {
      sellerId: 'usr_mintra',
      listingId: r.listingId,
      showtimeId: `${r.listingId}_st${r.st}`,
      source: r.source,
      ticketId: r.ticketId,
      sectionLabel: r.section,
      rowLabel: r.row,
      seatLabel: r.seat,
      quantity: r.qty,
      faceValueSatang: baht(r.face),
      askPriceSatang: ask,
      sellerFeeSatang: sellerFee(ask),
      buyerFeeSatang: buyerFee(ask),
      payoutSatang: ask - sellerFee(ask),
      purchasedFrom: r.source === 'EXTERNAL' ? 'TicketHub' : null,
      status: r.status,
      rejectReason: r.status === 'REJECTED' ? 'หลักฐานการซื้อไม่ชัด กรุณาแนบภาพหน้าคำสั่งซื้อที่เห็นเลขออเดอร์' : null,
      reviewedById: r.status === 'LISTED' && r.source === 'EXTERNAL' ? 'adm_admin' : null,
      reviewedAt: r.status === 'LISTED' && r.source === 'EXTERNAL' ? at(-DAY) : null,
    });
    if (r.source === 'EXTERNAL') {
      await up(prisma.resaleEvidence, `${r.id}_proof`, {
        listingId: r.id,
        kind: 'PURCHASE_PROOF',
        fileKey: `seed/resale/${r.id}-proof.png`,
        uploadedBy: 'SELLER',
      });
    }
  }
  await prisma.ticket.update({ where: { id: 'tkt_req_delivered_1' }, data: { status: 'LISTED_FOR_RESALE' } });
}

async function seedMarketing() {
  const coupons = [
    { id: 'cpn_agent50', code: 'FIRSTAGENT', type: 'FIXED', value: baht(50), max: null, min: 0, appliesTo: ['AGENT'], public: true },
    { id: 'cpn_rent10', code: 'RENT10', type: 'PERCENT', value: 10, max: baht(300), min: baht(1000), appliesTo: ['RENTAL'], public: true },
    { id: 'cpn_vip', code: 'TRIONVIP', type: 'PERCENT', value: 20, max: baht(500), min: 0, appliesTo: ['AGENT', 'RENTAL'], public: false },
  ] as const;
  for (const c of coupons) {
    await up(prisma.coupon, c.id, {
      code: c.code,
      type: c.type,
      value: c.value,
      maxDiscountSatang: c.max,
      minSpendSatang: c.min,
      appliesTo: [...c.appliesTo],
      perUserLimit: 1,
      startsAt: at(-7 * DAY),
      endsAt: at(60 * DAY),
      isActive: true,
      isPublic: c.public,
    });
  }

  const banners = [
    { id: 'bnr_neon', title: 'NEON TIDE เปิดรับฝากกดแล้ว', link: '/events/neon-tide-bangkok-2026', placement: 'HOME_HERO', start: -2 * DAY, end: 6 * DAY },
    { id: 'bnr_rent', title: 'เช่าเลนส์ซูมไปคอนเสิร์ต ลด 10%', link: '/rentals?type=LENS', placement: 'HOME_HERO', start: -2 * DAY, end: 30 * DAY },
    { id: 'bnr_expired', title: 'แคมเปญที่หมดเวลาแล้ว (ต้องไม่แสดง)', link: '/promotions', placement: 'HOME_HERO', start: -20 * DAY, end: -1 * DAY },
  ];
  for (const [i, b] of banners.entries()) {
    await up(prisma.banner, b.id, {
      title: b.title,
      imageKey: `seed/banners/${b.id}.jpg`,
      linkUrl: b.link,
      placement: b.placement,
      sortOrder: i,
      startsAt: at(b.start),
      endsAt: at(b.end),
      isActive: true,
    });
  }

  await up(prisma.promotion, 'promo_first', {
    title: 'ฝากกดครั้งแรก ลดค่าบริการ 50 บาท',
    body: 'ใช้โค้ด FIRSTAGENT ตอนชำระเงิน ส่วนลดใช้กับค่าบริการเท่านั้น ไม่ลดค่าบัตร',
    couponId: 'cpn_agent50',
    linkUrl: '/events',
    startsAt: at(-7 * DAY),
    endsAt: at(60 * DAY),
    isActive: true,
    sortOrder: 0,
  });
  await up(prisma.promotion, 'promo_rent', {
    title: 'เช่ากล้องครบ 1,000 บาท ลด 10%',
    body: 'ใช้โค้ด RENT10 ลดสูงสุด 300 บาท ไม่ลดค่ามัดจำ',
    couponId: 'cpn_rent10',
    linkUrl: '/rentals',
    startsAt: at(-7 * DAY),
    endsAt: at(60 * DAY),
    isActive: true,
    sortOrder: 1,
  });

  const faqs = [
    ['agent', 'how-agent-works', 'บริการกดบัตรแทนทำงานอย่างไร', 'คุณเลือกงานและเรียงเงื่อนไข 1–4 ตามลำดับที่ต้องการ จ่ายยอดของเงื่อนไขที่แพงที่สุดพร้อมค่าบริการล่วงหน้า วันเปิดขายทีมงานกดให้ตามลำดับ ได้ข้อไหนก่อนถือว่าสำเร็จ แล้วระบบคืนส่วนต่างให้อัตโนมัติ'],
    ['agent', 'agent-failed-refund', 'ถ้ากดไม่สำเร็จจะได้เงินคืนเท่าไร', 'คืนค่าบัตรเต็มจำนวน แต่ไม่คืนค่าบริการ ใช้เมื่อทีมงานกดไม่ได้ตามเงื่อนไขข้อใดเลยใน 4 ข้อที่คุณเรียงไว้ เช่น บัตรหมด หรือราคาเกินที่ตั้งไว้ ระบบคืนเงินให้อัตโนมัติ'],
    ['agent', 'agent-cancel', 'ยกเลิกคำขอได้ไหม', 'ยกเลิกได้ก่อนเวลาปิดรับคำขอ (24 ชม. ก่อนเปิดขาย) และได้เงินคืนเต็มจำนวนรวมค่าบริการ หลังจากนั้นยกเลิกไม่ได้เพราะทีมงานเตรียมบัญชีแล้ว'],
    ['agent', 'credential-vault', 'ทำไมบางงานต้องให้รหัสบัญชีของฉัน', 'บางแพลตฟอร์มผูกบัตรกับบัญชีผู้ซื้อ เราเก็บรหัสแบบเข้ารหัสใน Credential Vault ทีมงานที่ได้รับมอบหมายเปิดดูได้เฉพาะช่วงเวลากด และระบบลบทิ้งอัตโนมัติหลังจบงาน แนะนำให้เปลี่ยนรหัสหลังเสร็จ'],
    ['rental', 'rental-deposit', 'มัดจำเช่ากล้องคืนเมื่อไร', 'คืนหลังตรวจสภาพเสร็จภายใน 3 วันทำการ เลือกได้ว่าจะรับเข้า Wallet ทันทีหรือคืนช่องทางเดิม'],
    ['resale', 'resale-verified', 'บัตร Verified by Trion Next คืออะไร', 'บัตรที่ได้มาผ่านบริการกดแทนของเรา ข้อมูลบัตรมาจากผลการกดที่ Supervisor ตรวจแล้ว จึงลงขายได้ทันทีโดยไม่ต้องรอตรวจ'],
  ] as const;
  for (const [i, [category, slug, title, body]] of faqs.entries()) {
    await up(prisma.faqArticle, `faq_${slug}`, { category, slug, locale: 'th', title, body, sortOrder: i, isPublished: true });
  }

  const pages = [
    ['terms', 'ข้อกำหนดการใช้งาน', 'ร่างข้อกำหนดการใช้งาน (รอที่ปรึกษากฎหมายตรวจ)'],
    ['privacy', 'นโยบายความเป็นส่วนตัว', 'ร่างนโยบายความเป็นส่วนตัวตาม PDPA (รอที่ปรึกษากฎหมายตรวจ)'],
    ['refund-policy', 'นโยบายการคืนเงิน', 'บริการกดแทน: กดไม่สำเร็จคืนค่าบัตรเต็มจำนวน ไม่คืนค่าบริการ · ยกเลิกก่อนปิดรับคืนเต็มรวมค่าบริการ · งานถูกยกเลิกก่อนได้บัตรคืนเต็มรวมค่าบริการ'],
  ] as const;
  for (const [slug, title, body] of pages) {
    await up(prisma.contentPage, `page_${slug}`, { kind: 'LEGAL', slug, locale: 'th', title, body, version: '0.1-draft', publishedAt: at(-DAY) });
  }
}

/**
 * seed ใส่เลขเอกสารเอง (formatDocumentNo + เลขคงที่) แต่ไม่ได้เดิน sequence — เลื่อน sequence ให้เกินเลขที่ใช้ไปแล้ว
 * ไม่งั้นเอกสารที่สร้างจริงครั้งแรก (nextDocumentNo) ได้เลขซ้ำ แล้วชน unique (เช่น AG-YYMM-00001)
 */
async function syncDocumentSequences() {
  const pairs = [
    ['booking_request_no_seq', 'booking_requests', 'request_no'],
    ['order_no_seq', 'orders', 'order_no'],
    ['rental_booking_no_seq', 'rental_bookings', 'booking_no'],
  ] as const;
  for (const [seq, table, column] of pairs) {
    await prisma.$executeRawUnsafe(
      // นับเฉพาะรูปแบบจริง PREFIX-YYMM(DD)-N (ข้ามเลขทดสอบอย่าง TN-TEST-<timestamp>)
      `SELECT setval('${seq}', GREATEST((SELECT last_value FROM ${seq}), (SELECT COALESCE(MAX(split_part(${column}, '-', 3)::int), 1) FROM ${table} WHERE ${column} ~ '^[A-Z]{2}-[0-9]{4,6}-[0-9]{1,9}$')))`,
    );
  }
}

async function main() {
  await seedSettings();
  await seedAdmins();
  await seedUsers();
  await seedPlatforms();
  await seedListings();
  await seedRequests();
  await seedMessages();
  await seedRental();
  await seedResale();
  await seedMarketing();
  await syncDocumentSequences();
  console.log('\nTest users (password: User#1234): mintra@example.com (KYC แล้ว, มีบัตร), krit@example.com, ploy@example.com');
  console.log('Seed completed.');
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
