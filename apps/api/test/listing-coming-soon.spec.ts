/**
 * Integration test: งานประกาศล่วงหน้า "เร็วๆ นี้" (COMING_SOON — ผู้ใช้ขอ 2026-10-26)
 * หน้าเว็บกรอง `?status=coming_soon` ได้, ยังขอราคา/ส่งคำขอไม่ได้, Admin ประกาศ (DRAFT → COMING_SOON) และเปิดรับ (→ OPEN)
 * ต้องรัน: docker compose up + pnpm db:migrate + pnpm db:seed — งานที่สร้างในเทสต์ถูกลบใน afterAll (audit log ลบไม่ได้ ตั้งใจ)
 */
import 'reflect-metadata';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { prisma } from '@trionnext/db';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';

import { grantAllMenus } from './all-menus-team';

const run = Date.now();
const DAY = 86_400_000;

let app: INestApplication;
const http = () => request(app.getHttpServer());
let revokeMenus: (() => Promise<void>) | undefined;
let adminToken = '';
const listingIds: string[] = [];

async function makeListing(
  slug: string,
  status: 'DRAFT' | 'COMING_SOON',
  closeInMs = 2 * DAY,
) {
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
      onSaleAt: new Date(Date.now() + closeInMs + DAY),
      requestCloseAt: new Date(Date.now() + closeInMs),
      capacity: 10,
      allowedMethods: ['COMPANY_ACCOUNT'],
      status,
      showtimes: { create: { startsAt: new Date(Date.now() + 10 * DAY), label: 'รอบ 1' } },
      zones: { create: { name: 'Standing A', faceValueSatang: 450_000, platformFeeSatang: 3_000 } },
    },
    include: { showtimes: true, zones: true },
  });
  listingIds.push(l.id);
  return { id: l.id, slug: l.slug, showtimeId: l.showtimes[0]!.id, zoneId: l.zones[0]!.id };
}

const quote = (l: { id: string; showtimeId: string; zoneId: string }) =>
  http()
    .post('/v1/agent/quote')
    .send({
      listingId: l.id,
      bookingMethod: 'COMPANY_ACCOUNT',
      preferences: [
        { rank: 1, showtimeId: l.showtimeId, zoneId: l.zoneId, quantity: 1, maxPricePerTicketSatang: 450_000 },
      ],
    });

const adminPost = (path: string, token = adminToken) =>
  http().post(`/v1/admin/${path}`).set('authorization', `Bearer ${token}`);

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = configureApp(moduleRef.createNestApplication(), { swagger: false, logger: false });
  await app.init();
  revokeMenus = await grantAllMenus('adm_admin', 'coming-soon');
  const res = await http().post('/v1/dev/admin-login').send({ email: 'admin@trionnext.local' }).expect(200);
  adminToken = res.body.accessToken as string;
});

afterAll(async () => {
  await prisma.zone.deleteMany({ where: { listingId: { in: listingIds } } });
  await prisma.showtime.deleteMany({ where: { listingId: { in: listingIds } } });
  await prisma.eventListing.deleteMany({ where: { id: { in: listingIds } } });
  await revokeMenus?.();
  await app?.close();
});

describe('Coming soon listings (public)', () => {
  it('shows coming-soon listings under their own filter, not under open', async () => {
    const l = await makeListing('soon-public', 'COMING_SOON');
    const soon = await http().get('/v1/events?status=coming_soon&limit=50').expect(200);
    const mine = soon.body.data.find((e: { id: string }) => e.id === l.id);
    expect(mine.status).toBe('COMING_SOON');
    expect(mine.nearlyFull).toBe(false);
    expect(soon.body.data.every((e: { status: string }) => e.status === 'COMING_SOON')).toBe(true);

    const open = await http().get('/v1/events?status=open&limit=50').expect(200);
    expect(open.body.data.some((e: { id: string }) => e.id === l.id)).toBe(false);
    const detail = await http().get(`/v1/events/${l.slug}`).expect(200);
    expect(detail.body.status).toBe('COMING_SOON');
  });

  it('treats a coming-soon listing past its request deadline as closed', async () => {
    const l = await makeListing('soon-late', 'COMING_SOON', -60_000);
    const closed = await http().get('/v1/events?status=closed&limit=50').expect(200);
    expect(closed.body.data.find((e: { id: string }) => e.id === l.id)?.status).toBe('CLOSED');
    const soon = await http().get('/v1/events?status=coming_soon&limit=50').expect(200);
    expect(soon.body.data.some((e: { id: string }) => e.id === l.id)).toBe(false);
    const res = await quote(l).expect(403);
    expect(res.body.error.code).toBe('REQUESTS_CLOSED');
  });

  it('refuses quotes and requests until the listing opens', async () => {
    const l = await makeListing('soon-quote', 'COMING_SOON');
    const res = await quote(l).expect(403);
    expect(res.body.error.code).toBe('REQUESTS_NOT_OPEN');
  });
});

describe('Coming soon listings (back office)', () => {
  it('announces a draft, then opens it for requests with an audit trail', async () => {
    const l = await makeListing('soon-admin', 'DRAFT');
    const announced = await adminPost(`events/${l.id}/announce`).expect(201);
    expect(announced.body.status).toBe('COMING_SOON');
    await quote(l).expect(403);

    const opened = await adminPost(`events/${l.id}/open`).expect(201);
    expect(opened.body.status).toBe('OPEN');
    await quote(l).expect(200);

    const audit = await prisma.auditLog.findMany({
      where: { entityType: 'EventListing', entityId: l.id },
      orderBy: { createdAt: 'asc' },
      select: { action: true, before: true, after: true, adminId: true },
    });
    expect(audit.map((a) => a.action)).toEqual(['listing.announce', 'listing.open']);
    expect(audit[1]).toMatchObject({ before: { status: 'COMING_SOON' }, after: { status: 'OPEN' }, adminId: 'adm_admin' });
  });

  it('rejects transitions outside the state machine and past the deadline', async () => {
    const l = await makeListing('soon-invalid', 'COMING_SOON');
    const again = await adminPost(`events/${l.id}/announce`).expect(409);
    expect(again.body.error.code).toBe('INVALID_STATE_TRANSITION');

    const late = await makeListing('soon-admin-late', 'COMING_SOON', -60_000);
    const res = await adminPost(`events/${late.id}/open`).expect(403);
    expect(res.body.error.code).toBe('REQUESTS_CLOSED');
    await adminPost('events/does-not-exist/open').expect(404);
  });

  it('requires an admin token', async () => {
    const l = await makeListing('soon-authz', 'COMING_SOON');
    await http().post(`/v1/admin/events/${l.id}/open`).expect(401);
    const customer = await http().post('/v1/dev/login').send({ email: 'krit@example.com' }).expect(200);
    await adminPost(`events/${l.id}/open`, customer.body.accessToken as string).expect(401);
    // ทีม ACC ไม่ได้เปิดเมนู "งาน" → ปิดจริงที่ API
    const acc = await http().post('/v1/dev/admin-login').send({ email: 'acc@trionnext.local' }).expect(200);
    await adminPost(`events/${l.id}/open`, acc.body.accessToken as string).expect(403);
    const still = await prisma.eventListing.findUniqueOrThrow({ where: { id: l.id }, select: { status: true } });
    expect(still.status).toBe('COMING_SOON');
  });
});
