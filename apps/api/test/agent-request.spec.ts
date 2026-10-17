/**
 * Integration test: สร้างคำขอกดแทน (POST /agent/requests) → ชำระเงิน (POST /orders/:id/payments, mock provider)
 * Prompt 06 task 4 + Prompt 07 บางส่วน — happy path, idempotency, phone verify, authz, hold หมดเวลา และ concurrency ของ capacity
 * ต้องรัน: docker compose up + pnpm db:migrate + pnpm db:seed — ข้อมูลที่สร้างในเทสต์ถูกลบใน afterAll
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
const DOMAIN = '@agent-request-test.example.test';
const CONCURRENT_USERS = 50;
const CONCURRENT_CAPACITY = 20;

let app: INestApplication;
const http = () => request(app.getHttpServer());
const listingIds: string[] = [];
const userIds: string[] = [];
let listing: { id: string; showtimeId: string; zoneId: string };
let full: { id: string; showtimeId: string; zoneId: string };
const tokens: Record<'owner' | 'other' | 'unverified' | 'late', string> = { owner: '', other: '', unverified: '', late: '' };
const crowd: string[] = [];
let n = 0;
const key = () => `test-${run}-${++n}`;

async function makeUser(name: string, verified = true) {
  const u = await prisma.user.create({
    data: {
      email: `${name}.${run}${DOMAIN}`,
      displayName: name,
      phone: `+6691${String(run + userIds.length).slice(-7)}`,
      phoneVerifiedAt: verified ? new Date() : null,
      passwordHash: 'not-a-real-hash',
      kycStatus: 'NONE',
    },
  });
  userIds.push(u.id);
  return signAccessToken(u.id);
}

async function makeListing(slug: string, capacity: number) {
  const platform = await prisma.sourcePlatform.findFirstOrThrow({ select: { id: true } });
  const l = await prisma.eventListing.create({
    data: {
      slug: `${slug}-${run}`,
      title: `ทดสอบ ${slug}`,
      eventType: 'CONCERT',
      venueName: 'ฮอลล์ทดสอบ',
      province: 'กรุงเทพมหานคร',
      description: 'งานทดสอบ',
      platformId: platform.id,
      sourceUrl: 'https://example.test/e',
      onSaleAt: new Date(Date.now() + 3 * 86_400_000),
      requestCloseAt: new Date(Date.now() + 2 * 86_400_000),
      capacity,
      allowedMethods: ['COMPANY_ACCOUNT'],
      status: 'OPEN',
      showtimes: { create: { startsAt: new Date(Date.now() + 10 * 86_400_000), label: 'รอบ 1' } },
      zones: { create: { name: 'Standing A', faceValueSatang: 450_000, platformFeeSatang: 3_000 } },
    },
    include: { showtimes: true, zones: true },
  });
  listingIds.push(l.id);
  return { id: l.id, showtimeId: l.showtimes[0]!.id, zoneId: l.zones[0]!.id };
}

const body = (l: { id: string; showtimeId: string; zoneId: string }, quantity = 2) => ({
  listingId: l.id,
  bookingMethod: 'COMPANY_ACCOUNT',
  preferences: [
    { rank: 1, showtimeId: l.showtimeId, zoneId: l.zoneId, quantity, maxPricePerTicketSatang: 450_000, seatsTogether: true, allowPartial: false },
  ],
});
const create = (token: string, b: object, k: string | null = key()) => {
  const req = http().post('/v1/agent/requests').set('authorization', `Bearer ${token}`);
  return (k ? req.set('idempotency-key', k) : req).send(b);
};
const pay = (token: string, orderId: string, k = key()) =>
  http()
    .post(`/v1/orders/${orderId}/payments`)
    .set('authorization', `Bearer ${token}`)
    .set('idempotency-key', k)
    .send({ method: 'PROMPTPAY' });

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = configureApp(moduleRef.createNestApplication(), { swagger: false, logger: false });
  await app.init();
  listing = await makeListing('agent-flow', 5);
  full = await makeListing('agent-crowd', CONCURRENT_CAPACITY);
  tokens.owner = await makeUser('owner');
  tokens.other = await makeUser('other');
  tokens.unverified = await makeUser('unverified', false);
  tokens.late = await makeUser('late');
  for (let i = 0; i < CONCURRENT_USERS; i++) crowd.push(await makeUser(`crowd${i}`));
}, 60_000);

afterAll(async () => {
  const orders = await prisma.order.findMany({ where: { userId: { in: userIds } }, select: { id: true } });
  const orderIds = orders.map((o) => o.id);
  const requests = await prisma.bookingRequest.findMany({ where: { userId: { in: userIds } }, select: { id: true } });
  // ย้อนยอด cached ของบัญชี PLATFORM ที่เทสต์ลงไว้ แล้วลบรายการ ledger ของเทสต์
  const txs = await prisma.ledgerTransaction.findMany({
    where: { referenceType: 'ORDER', referenceId: { in: orderIds } },
    include: { entries: { include: { account: true } } },
  });
  for (const t of txs) {
    for (const e of t.entries) {
      const asset = ['GATEWAY_CLEARING', 'PLATFORM_BANK', 'AGENT_TICKET_COST'].includes(e.account.type);
      const delta = asset === (e.direction === 'DEBIT') ? e.amountSatang : -e.amountSatang;
      await prisma.ledgerAccount.update({ where: { id: e.accountId }, data: { balanceSatang: { decrement: delta } } });
    }
    await prisma.ledgerEntry.deleteMany({ where: { transactionId: t.id } });
    await prisma.ledgerTransaction.delete({ where: { id: t.id } });
  }
  await prisma.payment.deleteMany({ where: { orderId: { in: orderIds } } });
  await prisma.orderItem.deleteMany({ where: { orderId: { in: orderIds } } });
  await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
  await prisma.outboxEvent.deleteMany({
    where: { aggregateId: { in: [...orderIds, ...requests.map((r) => r.id)] } },
  });
  await prisma.bookingRequest.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.idempotencyRecord.deleteMany({ where: { OR: userIds.map((id) => ({ key: { startsWith: `${id}:` } })) } });
  await prisma.zone.deleteMany({ where: { listingId: { in: listingIds } } });
  await prisma.showtime.deleteMany({ where: { listingId: { in: listingIds } } });
  await prisma.eventListing.deleteMany({ where: { id: { in: listingIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await app.close();
}, 60_000);

describe('POST /agent/requests', () => {
  let orderId = '';
  const k = `test-${run}-first`;

  it('creates request PENDING_PAYMENT + order with server-side totals (client amounts ignored)', async () => {
    const res = await create(tokens.owner, { ...body(listing), totalSatang: 1, maxTicketSatang: 1 }, k).expect(201);
    // 4,500 × 2 + ค่าธรรมเนียมแพลตฟอร์ม 30 × 2 = 9,060 · ค่าบริการ 10% = 906 · รวม 9,966 บาท
    expect(res.body).toMatchObject({ totalSatang: 996_600, requestNo: expect.stringMatching(/^AG-\d{4}-\d{5}$/) });
    orderId = res.body.orderId;
    const o = await prisma.order.findUniqueOrThrow({ where: { id: orderId }, include: { bookingRequest: true, items: true } });
    expect(o).toMatchObject({ status: 'PENDING_PAYMENT', purpose: 'AGENT_REQUEST', subtotalSatang: 906_000, feeSatang: 90_600 });
    expect(o.bookingRequest?.status).toBe('PENDING_PAYMENT');
    expect(o.items.map((i) => i.kind).sort()).toEqual(['AGENT_FEE', 'AGENT_TICKET_BUDGET']);
    const holdMinutes = (o.holdExpiresAt.getTime() - o.createdAt.getTime()) / 60_000;
    expect(Math.round(holdMinutes)).toBe(30);
  });

  it('same Idempotency-Key + same body → same response; different body → 409; missing key → 400', async () => {
    const again = await create(tokens.owner, { ...body(listing), totalSatang: 1, maxTicketSatang: 1 }, k).expect(201);
    expect(again.body.orderId).toBe(orderId);
    const conflict = await create(tokens.owner, body(listing, 3), k).expect(409);
    expect(conflict.body.error.code).toBe('IDEMPOTENCY_CONFLICT');
    expect((await create(tokens.owner, body(listing), null).expect(400)).body.error.code).toBe('VALIDATION_FAILED');
  });

  it('one pending request per event per user → 409 REQUEST_LIMIT_REACHED with the pending order', async () => {
    const res = await create(tokens.owner, body(listing)).expect(409);
    expect(res.body.error).toMatchObject({ code: 'REQUEST_LIMIT_REACHED', details: { orderId } });
  });

  it('requires a verified phone (403) and login (401)', async () => {
    expect((await create(tokens.unverified, body(listing)).expect(403)).body.error.code).toBe('PHONE_NOT_VERIFIED');
    await http().post('/v1/agent/requests').set('idempotency-key', key()).send(body(listing)).expect(401);
  });

  it("another customer cannot see or pay someone else's order (404)", async () => {
    await http().get(`/v1/orders/${orderId}`).set('authorization', `Bearer ${tokens.other}`).expect(404);
    await pay(tokens.other, orderId).expect(404);
  });

  it('pays with mock provider → order PAID, request CONFIRMED, confirmedCount +1, ledger GW → ESCROW balanced', async () => {
    const res = await pay(tokens.owner, orderId).expect(201);
    expect(res.body).toMatchObject({ status: 'PAID', method: 'PROMPTPAY' });
    const o = await prisma.order.findUniqueOrThrow({ where: { id: orderId }, include: { bookingRequest: true, payments: true } });
    expect(o.status).toBe('PAID');
    expect(o.bookingRequest).toMatchObject({ status: 'CONFIRMED', queuePosition: 1 });
    expect(o.payments).toHaveLength(1);
    expect(o.payments[0]).toMatchObject({ status: 'SUCCEEDED', provider: 'mock', amountSatang: 996_600 });
    expect((await prisma.eventListing.findUniqueOrThrow({ where: { id: listing.id } })).confirmedCount).toBe(1);

    const tx = await prisma.ledgerTransaction.findUniqueOrThrow({
      where: { idempotencyKey: `order.paid:${orderId}` },
      include: { entries: { include: { account: true } } },
    });
    const side = (d: string) => tx.entries.filter((e) => e.direction === d).reduce((s, e) => s + e.amountSatang, 0n);
    expect(side('DEBIT')).toBe(996_600n);
    expect(side('CREDIT')).toBe(996_600n);
    expect(tx.entries.map((e) => `${e.direction}:${e.account.type}`).sort()).toEqual(['CREDIT:ESCROW', 'DEBIT:GATEWAY_CLEARING']);
  });

  it('paying again (new key) returns the same payment — no double charge', async () => {
    const first = await prisma.payment.findFirstOrThrow({ where: { orderId } });
    const res = await pay(tokens.owner, orderId).expect(201);
    expect(res.body.paymentId).toBe(first.id);
    expect(await prisma.payment.count({ where: { orderId } })).toBe(1);
  });

  it('hold expired → 410 HOLD_EXPIRED, order + request EXPIRED and the place is released', async () => {
    const res = await create(tokens.late, body(listing)).expect(201);
    await prisma.order.update({ where: { id: res.body.orderId }, data: { holdExpiresAt: new Date(Date.now() - 1000) } });
    expect((await pay(tokens.late, res.body.orderId).expect(410)).body.error.code).toBe('HOLD_EXPIRED');
    const o = await prisma.order.findUniqueOrThrow({ where: { id: res.body.orderId }, include: { bookingRequest: true } });
    expect(o.status).toBe('EXPIRED');
    expect(o.bookingRequest?.status).toBe('EXPIRED');
    // หมดเวลาแล้วไม่นับเป็นคิวค้าง → ผู้ใช้คนเดิมส่งคำขอใหม่ได้
    await create(tokens.late, body(listing)).expect(201);
  });
});

describe('capacity under concurrency (Prompt 06 acceptance)', () => {
  it(`${CONCURRENT_USERS} customers at once on capacity ${CONCURRENT_CAPACITY} → exactly ${CONCURRENT_CAPACITY} accepted, rest 409 LISTING_FULL`, async () => {
    const results = await Promise.all(crowd.map((t) => create(t, body(full))));
    const codes = results.map((r) => r.status);
    expect(codes.filter((c) => c === 201)).toHaveLength(CONCURRENT_CAPACITY);
    expect(codes.filter((c) => c === 409)).toHaveLength(CONCURRENT_USERS - CONCURRENT_CAPACITY);
    expect(results.filter((r) => r.status === 409).every((r) => r.body.error.code === 'LISTING_FULL')).toBe(true);
    const l = await prisma.eventListing.findUniqueOrThrow({ where: { id: full.id } });
    expect(l.status).toBe('FULL');
    expect(await prisma.order.count({ where: { status: 'PENDING_PAYMENT', bookingRequest: { listingId: full.id } } })).toBe(
      CONCURRENT_CAPACITY,
    );
  }, 60_000);
});
