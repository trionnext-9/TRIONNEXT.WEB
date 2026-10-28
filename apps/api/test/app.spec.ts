/**
 * Integration test (Supertest) ของ API จริงต่อกับ DB ที่ seed แล้ว
 * ต้องรัน: docker compose up + pnpm db:migrate + pnpm db:seed
 */
import 'reflect-metadata';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';

let app: INestApplication;

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = configureApp(moduleRef.createNestApplication(), { swagger: false, logger: false });
  await app.init();
});

afterAll(async () => {
  await app?.close();
});

const NEON = 'lst_neon';

describe('API', () => {
  it('returns NOT_FOUND in the standard error format for unknown routes', async () => {
    const res = await request(app.getHttpServer()).get('/v1/does-not-exist').expect(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(typeof res.body.error.message).toBe('string');
    expect(res.body.error.requestId).toMatch(/^req_/);
    expect(res.headers['x-request-id']).toBe(res.body.error.requestId);
  });

  it('serves health endpoints outside /v1', async () => {
    await request(app.getHttpServer()).get('/health/live').expect(200, { status: 'ok' });
  });

  it('lists events with remaining capacity', async () => {
    const res = await request(app.getHttpServer()).get('/v1/events').expect(200);
    const neon = res.body.data.find((e: { id: string }) => e.id === NEON);
    expect(neon.remainingCapacity).toBe(neon.capacity - 34);
    expect(neon.status).toBe('OPEN');
  });

  it('quotes a booking request on the server', async () => {
    const res = await request(app.getHttpServer())
      .post('/v1/agent/quote')
      .send({
        listingId: NEON,
        bookingMethod: 'COMPANY_ACCOUNT',
        preferences: [
          {
            rank: 1,
            showtimeId: `${NEON}_st1`,
            zoneId: `${NEON}_z1`,
            quantity: 2,
            maxPricePerTicketSatang: 650_000,
          },
          {
            rank: 2,
            showtimeId: `${NEON}_st2`,
            zoneId: `${NEON}_z2`,
            quantity: 2,
            maxPricePerTicketSatang: 450_000,
          },
        ],
      })
      .expect(200);
    expect(res.body.maxTicketSatang).toBe(2 * 650_000 + 2 * 3_000);
    expect(res.body.estFeeSatang).toBe(130_600);
    expect(res.body.refundOnFailureSatang).toBe(res.body.maxTicketSatang);
  });

  it('rejects a quote below face value', async () => {
    const res = await request(app.getHttpServer())
      .post('/v1/agent/quote')
      .send({
        listingId: NEON,
        bookingMethod: 'COMPANY_ACCOUNT',
        preferences: [
          {
            rank: 1,
            showtimeId: `${NEON}_st1`,
            zoneId: `${NEON}_z1`,
            quantity: 2,
            maxPricePerTicketSatang: 100,
          },
        ],
      })
      .expect(400);
    expect(res.body.error.code).toBe('PREFERENCE_INVALID');
  });

  it('rejects quotes for closed listings', async () => {
    const res = await request(app.getHttpServer())
      .post('/v1/agent/quote')
      .send({
        listingId: 'lst_orbit',
        bookingMethod: 'COMPANY_ACCOUNT',
        preferences: [
          {
            rank: 1,
            showtimeId: 'lst_orbit_st1',
            zoneId: 'lst_orbit_z1',
            quantity: 1,
            maxPricePerTicketSatang: 520_000,
          },
        ],
      })
      .expect(403);
    expect(res.body.error.code).toBe('REQUESTS_CLOSED');
  });

  it('validates the quote body', async () => {
    const res = await request(app.getHttpServer())
      .post('/v1/agent/quote')
      .send({ listingId: NEON })
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('requires auth for /me/requests and only returns the owner’s requests', async () => {
    await request(app.getHttpServer()).get('/v1/me/requests').expect(401);
    const login = await request(app.getHttpServer())
      .post('/v1/dev/login')
      .send({ email: 'krit@example.com' })
      .expect(200);
    const token = login.body.accessToken as string;
    const mine = await request(app.getHttpServer())
      .get('/v1/me/requests')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(mine.body.data.length).toBeGreaterThan(0);
    // การ์ดตั๋วใช้วันแสดง (รอบแรกสุดในเงื่อนไข) — seed ทุกคำขอเลือกรอบไว้
    for (const r of mine.body.data as { showAt: string | null; listing: { artist: string | null } | null }[]) {
      expect(r.showAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      expect(r.listing?.artist).toBeTruthy();
    }
    // คำขอของ mintra ต้องเปิดไม่ได้ (IDOR)
    const all = await request(app.getHttpServer())
      .post('/v1/dev/login')
      .send({ email: 'mintra@example.com' })
      .expect(200);
    const mintraReqs = await request(app.getHttpServer())
      .get('/v1/me/requests')
      .set('Authorization', `Bearer ${all.body.accessToken as string}`)
      .expect(200);
    const foreign = mintraReqs.body.data[0].requestNo as string;
    await request(app.getHttpServer())
      .get(`/v1/me/requests/${foreign}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
  });

  it('computes settlement for a FAILED request: ticket refunded, fee kept', async () => {
    const login = await request(app.getHttpServer())
      .post('/v1/dev/login')
      .send({ email: 'krit@example.com' })
      .expect(200);
    const auth = { Authorization: `Bearer ${login.body.accessToken as string}` };
    const list = await request(app.getHttpServer()).get('/v1/me/requests').set(auth).expect(200);
    const failed = list.body.data.find((r: { status: string }) => r.status === 'FAILED');
    const detail = await request(app.getHttpServer())
      .get(`/v1/me/requests/${failed.requestNo as string}`)
      .set(auth)
      .expect(200);
    expect(detail.body.settlement.kind).toBe('FAILED');
    expect(detail.body.settlement.refundSatang).toBe(detail.body.payment.paidTicketSatang);
    expect(detail.body.settlement.feeSatang).toBe(detail.body.payment.paidFeeSatang);
  });
});

describe('Admin RBAC (dev demo login)', () => {
  const login = async (email: string) =>
    (await request(app.getHttpServer()).post('/v1/dev/admin-login').send({ email }).expect(200))
      .body.accessToken as string;

  it('lists the seeded admins (SUPER_ADMIN and ADMIN accounts) with their teams', async () => {
    const res = await request(app.getHttpServer()).get('/v1/dev/admins').expect(200);
    const roles = res.body.data.flatMap((a: { roles: string[] }) => a.roles);
    expect([...new Set(roles)].sort()).toEqual(['ADMIN', 'SUPER_ADMIN']);
    const crm = res.body.data.find((a: { email: string }) => a.email === 'crm@trionnext.local');
    expect(crm.teams).toEqual(['CRM']);
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|totp/i);
  });

  it('returns the admin profile with roles and hidden menus', async () => {
    const token = await login('admin@trionnext.local');
    const res = await request(app.getHttpServer())
      .get('/v1/admin/me')
      .set('authorization', `Bearer ${token}`)
      .expect(200);
    expect(res.body.roles).toEqual(['ADMIN']);
    expect(Array.isArray(res.body.hiddenModules)).toBe(true);
  });

  it('enforces permissions on the server (Admins & Settings = SUPER_ADMIN only)', async () => {
    const adminToken = await login('admin@trionnext.local');
    const res = await request(app.getHttpServer())
      .get('/v1/admin/settings')
      .set('authorization', `Bearer ${adminToken}`)
      .expect(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    const sup = await login('super@trionnext.local');
    await request(app.getHttpServer())
      .get('/v1/admin/settings')
      .set('authorization', `Bearer ${sup}`)
      .expect(200);
  });

  it('does not accept customer and admin tokens across audiences', async () => {
    const customer = (
      await request(app.getHttpServer())
        .post('/v1/dev/login')
        .send({ email: 'krit@example.com' })
        .expect(200)
    ).body.accessToken;
    await request(app.getHttpServer())
      .get('/v1/admin/me')
      .set('authorization', `Bearer ${customer}`)
      .expect(401);
    const admin = await login('admin@trionnext.local');
    await request(app.getHttpServer())
      .get('/v1/me')
      .set('authorization', `Bearer ${admin}`)
      .expect(401);
  });
});
