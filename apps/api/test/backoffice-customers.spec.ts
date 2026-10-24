/**
 * Integration test (Supertest) หลังบ้านกลุ่มลูกค้า/KYC/เช่ากล้อง/ฝากขาย/ข้อพิพาท — อ่านอย่างเดียว ต่อ DB ที่ seed แล้ว
 * ต้องรัน: docker compose up + pnpm db:migrate + pnpm db:seed
 */
import 'reflect-metadata';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';

import { grantAllMenus } from './all-menus-team';

let app: INestApplication;
/** admin@ อยู่ทีมชั่วคราวที่เปิดทุกเมนู — test ไม่ผูกกับเมนูเริ่มต้นของทีม CRM/ACC */
let revokeMenus: (() => Promise<void>) | undefined;
const tokens: Record<string, string> = {};

const login = async (role: string) => {
  const res = await request(app.getHttpServer())
    .post('/v1/dev/admin-login')
    .send({ email: `${role}@trionnext.local` })
    .expect(200);
  return res.body.accessToken as string;
};

const get = (path: string, role: string) =>
  request(app.getHttpServer())
    .get(`/v1/admin/${path}`)
    .set('authorization', `Bearer ${tokens[role]}`);

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = configureApp(moduleRef.createNestApplication(), { swagger: false, logger: false });
  await app.init();
  revokeMenus = await grantAllMenus('adm_admin', 'backoffice-customers');
  for (const r of ['admin']) tokens[r] = await login(r);
});

afterAll(async () => {
  await revokeMenus?.();
  await app?.close();
});

/** ไม่มี field ลับหลุดออกไปใน response */
const expectNoSecrets = (body: unknown) => {
  const json = JSON.stringify(body);
  expect(json).not.toMatch(/Enc"|ImageKey|imageKeys|fileKey|passwordHash|totp/i);
};

describe('admin users', () => {
  it('lists users for ADMIN with masked phones', async () => {
    const res = await get('users', 'admin').expect(200);
    expect(res.body.stats.total).toBeGreaterThan(0);
    const mintra = res.body.data.find((u: { email: string }) => u.email === 'mintra@example.com');
    expect(mintra.kycStatus).toBe('APPROVED');
    for (const u of res.body.data) if (u.phone) expect(u.phone).toMatch(/^•••• \d{4}$/);
    expectNoSecrets(res.body);
  });

  it('shows user detail and 404 for unknown id', async () => {
    const list = await get('users?q=mintra', 'admin').expect(200);
    const id = list.body.data[0].id as string;
    const res = await get(`users/${id}`, 'admin').expect(200);
    expect(res.body.email).toBe('mintra@example.com');
    expectNoSecrets(res.body);
    const nf = await get('users/does-not-exist', 'admin').expect(404);
    expect(nf.body.error.code).toBe('NOT_FOUND');
  });
});

describe('admin kyc', () => {
  it('lists submissions with last4 only and stats by status', async () => {
    const res = await get('kyc', 'admin').expect(200);
    expect(res.body.stats.APPROVED).toBeGreaterThanOrEqual(1);
    const row = res.body.data[0];
    expect(row.nationalIdLast4).toMatch(/^\d{4}$/);
    expect(row.customer.displayName).toBeTruthy();
    expectNoSecrets(res.body);
    const pending = await get('kyc?status=PENDING', 'admin').expect(200);
    for (const k of pending.body.data) expect(k.status).toBe('PENDING');
  });

  it('shows detail without encrypted id or file keys', async () => {
    const list = await get('kyc', 'admin').expect(200);
    const res = await get(`kyc/${list.body.data[0].id}`, 'admin').expect(200);
    expect(res.body.nationalIdLast4).toMatch(/^\d{4}$/);
    expect(res.body.documents).toHaveLength(2);
    expect(res.body.customer.phone ?? '•••• 0000').toMatch(/^•••• \d{4}$/);
    expectNoSecrets(res.body);
    await get('kyc/does-not-exist', 'admin').expect(404);
  });
});

describe('admin rentals', () => {
  it('returns the catalog with price tiers and unit counts', async () => {
    const res = await get('rental-products', 'admin').expect(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    const p = res.body.data[0];
    expect(p.tiers[0]).toEqual({ days: 1, priceSatang: expect.any(Number) });
    expect(Number.isInteger(p.depositSatang)).toBe(true);
    expect(p.units.total).toBeGreaterThanOrEqual(p.units.available);
    expectNoSecrets(res.body);
  });

  it('lists units and bookings for ADMIN', async () => {
    const units = await get('rental-units', 'admin').expect(200);
    expect(units.body.data.length).toBeGreaterThan(0);
    expect(units.body.data[0].serialNo).toBeTruthy();
    expect(typeof units.body.stats.AVAILABLE).toBe('number');
    const bookings = await get('rental-bookings', 'admin').expect(200);
    expect(Array.isArray(bookings.body.data)).toBe(true);
    expect(Array.isArray(bookings.body.calendar)).toBe(true);
    expect(typeof bookings.body.stats.total).toBe('number');
  });
});

describe('admin resale + disputes', () => {
  it('lists resale listings with price vs face value', async () => {
    const res = await get('resale-listings', 'admin').expect(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    const verified = res.body.data.find((l: { verified: boolean }) => l.verified);
    expect(verified.source).toBe('VIA_TRION');
    for (const l of res.body.data) {
      expect(l.pricePct).toBe(Math.floor((l.askPriceSatang * 100) / l.faceValueSatang));
    }
    const listed = await get('resale-listings?status=LISTED', 'admin').expect(200);
    for (const l of listed.body.data) expect(l.status).toBe('LISTED');
    expectNoSecrets(res.body);
  });

  it('returns the review queue with evidence metadata but no file keys', async () => {
    const res = await get('resale-review', 'admin').expect(200);
    expect(res.body.stats.pending).toBe(res.body.data.length);
    for (const l of res.body.data) {
      expect(l.status).toBe('PENDING_REVIEW');
      expect(l.evidence.length).toBe(l.evidenceCount);
    }
    expectNoSecrets(res.body);
  });

  it('lists disputes with open count', async () => {
    const res = await get('disputes', 'admin').expect(200);
    expect(typeof res.body.stats.open).toBe('number');
    expect(Array.isArray(res.body.data)).toBe(true);
  });
});
