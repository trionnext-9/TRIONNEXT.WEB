/**
 * Integration test: หน้าบัญชีลูกค้า /me/... (อ่านอย่างเดียว)
 * - happy path ทุก endpoint, 401 เมื่อไม่ login
 * - IDOR: ผู้ใช้คนหนึ่งเห็นข้อมูลของตัวเองเท่านั้น (fixture ของผู้ใช้ชั่วคราว + seed mintra/krit)
 * - ไม่คืน field ลับ (providerToken, accountNumberEnc, nationalIdEnc, refreshTokenHash, passwordHash)
 * ต้องรัน: docker compose up + pnpm db:migrate + pnpm db:seed — fixture ถูกลบใน afterAll
 */
import 'reflect-metadata';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { prisma } from '@trionnext/db';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { signAccessToken } from '../src/common/auth';

const run = Date.now();
const DOMAIN = '@me-portal-test.example.test';
const ORDER_NO = `TN-TEST-${run}`;
const BOOKING_NO = `RT-TEST-${run}`;
const SECRETS = ['tok_secret_should_not_leak', 'enc_account_should_not_leak', 'rt_hash_should_not_leak'];

let app: INestApplication;
const http = () => request(app.getHttpServer());
/** เลขที่ออเดอร์ใน seed ขึ้นกับวันที่รัน seed (TN-YYMM-…) — หาจากเลขลำดับท้ายแทนการเขียนเดือนตายตัว */
const seedOrderNo = async (seq: string) =>
  (await prisma.order.findFirstOrThrow({ where: { orderNo: { endsWith: `-${seq}` } }, select: { orderNo: true } })).orderNo;
let userId = '';
let tokens: { owner: string; mintra: string; krit: string };
const ledgerIds = { accounts: [] as string[], tx: '' };

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = configureApp(moduleRef.createNestApplication(), { swagger: false, logger: false });
  await app.init();

  // ผู้ใช้ชั่วคราวพร้อมข้อมูลทุกตาราง (ตารางเหล่านี้ใน seed ยังว่าง)
  const u = await prisma.user.create({
    data: {
      email: `owner.${run}${DOMAIN}`,
      displayName: 'ทดสอบบัญชี',
      phone: `+6690${String(run).slice(-7)}`,
      phoneVerifiedAt: new Date(),
      passwordHash: 'not-a-real-hash',
      kycStatus: 'NONE',
    },
  });
  userId = u.id;
  const coupon = await prisma.coupon.findUniqueOrThrow({ where: { code: 'FIRSTAGENT' } });
  const unit = await prisma.rentalUnit.findFirstOrThrow({ select: { id: true, branchId: true } });
  await prisma.$transaction([
    prisma.savedPaymentMethod.create({
      data: { userId, provider: 'mock', providerToken: SECRETS[0]!, brand: 'VISA', last4: '4242', expMonth: 12, expYear: 2030, isDefault: true },
    }),
    prisma.bankAccount.create({
      data: { userId, bankCode: 'KBANK', accountName: 'ทดสอบ บัญชี', accountNumberEnc: SECRETS[1]!, accountLast4: '9876' },
    }),
    prisma.notification.create({ data: { userId, type: 'order.paid', title: 'ชำระเงินสำเร็จ', body: 'ทดสอบ' } }),
    prisma.notificationPreference.create({ data: { userId, category: 'MARKETING', channel: 'EMAIL', enabled: false } }),
    prisma.wishlistItem.create({ data: { userId, targetType: 'EVENT', targetId: 'lst_neon' } }),
    prisma.userCoupon.create({ data: { userId, couponId: coupon.id } }),
    prisma.consent.create({ data: { userId, type: 'TERMS', version: '1.0', granted: true, ip: '203.0.113.9' } }),
    prisma.authAccount.create({ data: { userId, provider: 'GOOGLE', providerAccountId: `g-${run}` } }),
    prisma.session.create({
      data: {
        userId,
        refreshTokenHash: `${SECRETS[2]}-${run}`,
        familyId: `fam-${run}`,
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/130.0',
        ip: '203.0.113.9',
        expiresAt: new Date(Date.now() + 86_400_000),
      },
    }),
    prisma.address.create({
      data: {
        userId,
        recipient: 'ทดสอบ',
        phone: '+66812349999',
        line1: '1 ถนนทดสอบ',
        subdistrict: 'ทดสอบ',
        district: 'ทดสอบ',
        province: 'กรุงเทพมหานคร',
        postalCode: '10000',
        taxId: '1234567890123',
        isDefault: true,
      },
    }),
  ]);
  const order = await prisma.order.create({
    data: {
      orderNo: ORDER_NO,
      userId,
      type: 'RENTAL',
      purpose: 'RENTAL',
      status: 'FULFILLED',
      subtotalSatang: 90_000,
      depositSatang: 500_000,
      totalSatang: 590_000,
      holdExpiresAt: new Date('2020-01-01T00:15:00Z'),
      paidAt: new Date('2020-01-01T00:05:00Z'),
    },
  });
  await prisma.rentalBooking.create({
    data: {
      bookingNo: BOOKING_NO,
      orderId: order.id,
      userId,
      unitId: unit.id,
      branchId: unit.branchId,
      startAt: new Date('2020-01-02T03:00:00Z'),
      endAt: new Date('2020-01-04T03:00:00Z'),
      bufferEndAt: new Date('2020-01-05T03:00:00Z'),
      deliveryMethod: 'PICKUP',
      addons: [],
      status: 'RETURNED',
    },
  });
  // ledger สมดุล (DR = CR) ระหว่างบัญชีของผู้ใช้เอง: pending → available 300 บาท
  const [avail, pend] = await Promise.all([
    prisma.ledgerAccount.create({ data: { type: 'USER_AVAILABLE', ownerKey: userId, userId } }),
    prisma.ledgerAccount.create({ data: { type: 'USER_PENDING', ownerKey: userId, userId } }),
  ]);
  const tx = await prisma.ledgerTransaction.create({
    data: {
      kind: 'RESALE_RELEASE',
      referenceType: 'TEST',
      referenceId: String(run),
      idempotencyKey: `me-portal-test:${run}`,
      entries: {
        create: [
          { accountId: pend.id, direction: 'DEBIT', amountSatang: 30_000n },
          { accountId: avail.id, direction: 'CREDIT', amountSatang: 30_000n },
        ],
      },
    },
  });
  ledgerIds.accounts = [avail.id, pend.id];
  ledgerIds.tx = tx.id;

  const login = async (email: string) =>
    (await http().post('/v1/auth/login').send({ email, password: 'User#1234' }).expect(200)).body.accessToken as string;
  tokens = { owner: await signAccessToken(userId), mintra: await login('mintra@example.com'), krit: await login('krit@example.com') };
});

afterAll(async () => {
  if (userId) {
    await prisma.ledgerEntry.deleteMany({ where: { transactionId: ledgerIds.tx } });
    await prisma.ledgerTransaction.deleteMany({ where: { id: ledgerIds.tx } });
    await prisma.ledgerAccount.deleteMany({ where: { id: { in: ledgerIds.accounts } } });
    await prisma.rentalBooking.deleteMany({ where: { userId } });
    await prisma.order.deleteMany({ where: { userId } });
    await prisma.bankAccount.deleteMany({ where: { userId } });
    await prisma.user.delete({ where: { id: userId } });
  }
  await app?.close();
});

const get = (path: string, token: string) => http().get(`/v1/me/${path}`).set('authorization', `Bearer ${token}`);
const PATHS = [
  'rentals',
  'resales',
  'orders',
  'wallet',
  'coupons',
  'payment-methods',
  'bank-accounts',
  'notifications',
  'wishlist',
  'profile',
  'verify',
  'addresses',
  'settings',
];

describe('me-portal: auth', () => {
  it.each(PATHS)('GET /me/%s requires login', async (p) => {
    const res = await http().get(`/v1/me/${p}`).expect(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects an admin token on customer endpoints', async () => {
    const admin = await http().post('/v1/dev/admin-login').send({ email: 'admin@trionnext.local' });
    if (admin.status !== 200 && admin.status !== 201) return; // dev login ปิดอยู่ในบาง env
    await get('orders', admin.body.accessToken as string).expect(401);
  });
});

describe('me-portal: owner sees own data, nothing secret', () => {
  it('returns every section for the owner without secret fields', async () => {
    for (const p of PATHS) {
      const res = await get(p, tokens.owner).expect(200);
      const raw = JSON.stringify(res.body);
      for (const s of SECRETS) expect(raw).not.toContain(s);
      expect(raw).not.toMatch(/passwordHash|providerToken|accountNumberEnc|nationalIdEnc|refreshTokenHash|familyId|ImageKey/);
    }
  });

  it('rentals: booking with product, order and status', async () => {
    const res = await get('rentals', tokens.owner).expect(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({ bookingNo: BOOKING_NO, status: 'RETURNED', order: { orderNo: ORDER_NO, depositSatang: 500_000 } });
    expect(res.body.data[0].product.name).toEqual(expect.any(String));
  });

  it('orders: list + detail', async () => {
    const list = await get('orders', tokens.owner).expect(200);
    expect(list.body.data.map((o: { orderNo: string }) => o.orderNo)).toEqual([ORDER_NO]);
    const detail = await get(`orders/${ORDER_NO}`, tokens.owner).expect(200);
    expect(detail.body).toMatchObject({ orderNo: ORDER_NO, totalSatang: 590_000, depositSatang: 500_000, rentalBookingNo: BOOKING_NO });
  });

  it('wallet: balance is computed from ledger entries (credit-normal)', async () => {
    const res = await get('wallet', tokens.owner).expect(200);
    expect(res.body.hasLedger).toBe(true);
    expect(res.body.balance).toEqual({ availableSatang: 30_000, pendingSatang: -30_000, heldSatang: 0 });
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data.find((e: { bucket: string }) => e.bucket === 'available').signedAmountSatang).toBe(30_000);
  });

  it('coupons / payment methods / bank accounts / notifications / wishlist', async () => {
    const c = await get('coupons', tokens.owner).expect(200);
    expect(c.body.data[0]).toMatchObject({ code: 'FIRSTAGENT', usedCount: 0 });
    expect(['AVAILABLE', 'UPCOMING', 'EXPIRED']).toContain(c.body.data[0].state);

    const pm = await get('payment-methods', tokens.owner).expect(200);
    expect(pm.body.data).toEqual([expect.objectContaining({ brand: 'VISA', last4: '4242', isDefault: true })]);

    const b = await get('bank-accounts', tokens.owner).expect(200);
    expect(b.body.kycStatus).toBe('NONE');
    expect(b.body.data).toEqual([expect.objectContaining({ bankCode: 'KBANK', accountLast4: '9876' })]);

    const n = await get('notifications', tokens.owner).expect(200);
    expect(n.body.stats.unread).toBe(1);
    expect(n.body.preferences).toEqual([{ category: 'MARKETING', channel: 'EMAIL', enabled: false }]);

    const w = await get('wishlist', tokens.owner).expect(200);
    expect(w.body.data[0].event.slug).toEqual(expect.any(String));
  });

  it('profile / verify / addresses / settings mask personal data', async () => {
    const p = await get('profile', tokens.owner).expect(200);
    expect(p.body.phone).toMatch(/^•••• \d{4}$/);
    expect(p.body.phoneVerified).toBe(true);

    const v = await get('verify', tokens.owner).expect(200);
    expect(v.body).toEqual({ kycStatus: 'NONE', latest: null });

    const a = await get('addresses', tokens.owner).expect(200);
    expect(a.body.data[0]).toMatchObject({ phone: '•••• 9999', taxIdLast4: '0123' });
    expect(JSON.stringify(a.body)).not.toContain('1234567890123');

    const s = await get('settings', tokens.owner).expect(200);
    expect(s.body.hasPassword).toBe(true);
    expect(s.body.logins.map((l: { provider: string }) => l.provider)).toEqual(['GOOGLE']);
    expect(s.body.consents[0]).toMatchObject({ type: 'TERMS', version: '1.0', granted: true });
    expect(s.body.consents[0].ip).toBeUndefined();
    expect(s.body.sessions[0]).toMatchObject({ ip: '203.0.113.x', active: true });
  });

  it('mintra (KYC approved) sees her KYC last4 only, and her resales', async () => {
    const v = await get('verify', tokens.mintra).expect(200);
    expect(v.body.kycStatus).toBe('APPROVED');
    expect(v.body.latest.nationalIdLast4).toMatch(/^\d{4}$/);
    const r = await get('resales', tokens.mintra).expect(200);
    expect(r.body.data.length).toBeGreaterThan(0);
    for (const x of r.body.data) expect(x).not.toHaveProperty('buyerId');
  });
});

describe('me-portal: IDOR — no cross-customer access', () => {
  it("another customer cannot open someone else's order (404, not 403)", async () => {
    await get(`orders/${ORDER_NO}`, tokens.krit).expect(404);
    await get(`orders/${await seedOrderNo('000101')}`, tokens.krit).expect(404); // ของ mintra ใน seed
    await get(`orders/${await seedOrderNo('000102')}`, tokens.krit).expect(200); // ของ krit เอง
  });

  it("lists never include another customer's rows", async () => {
    for (const token of [tokens.krit, tokens.mintra]) {
      for (const p of PATHS) {
        const raw = JSON.stringify((await get(p, token).expect(200)).body);
        expect(raw).not.toContain(ORDER_NO);
        expect(raw).not.toContain(BOOKING_NO);
        expect(raw).not.toContain('9876');
        expect(raw).not.toContain('4242');
        expect(raw).not.toContain('203.0.113');
      }
    }
    const krit = await get('orders', tokens.krit).expect(200);
    const kritOrders = [await seedOrderNo('000102'), await seedOrderNo('000106')];
    expect(krit.body.data.every((o: { orderNo: string }) => kritOrders.includes(o.orderNo))).toBe(true);
    expect((await get('resales', tokens.krit).expect(200)).body.data).toEqual([]);
    expect((await get('addresses', tokens.krit).expect(200)).body.data).toEqual([]);
    expect((await get('verify', tokens.krit).expect(200)).body.latest).toBeNull();
    const w = await get('wallet', tokens.krit).expect(200);
    expect(w.body.balance).toEqual({ availableSatang: 0, pendingSatang: 0, heldSatang: 0 });
  });
});
