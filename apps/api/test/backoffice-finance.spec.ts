/**
 * Integration test หลังบ้านการเงิน (อ่านอย่างเดียว) — ต่อ DB ที่ seed แล้ว
 * ต้องรัน: docker compose up + pnpm db:migrate + pnpm db:seed (DEV_LOGIN_ENABLED=true)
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

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = configureApp(moduleRef.createNestApplication(), { swagger: false, logger: false });
  await app.init();
  revokeMenus = await grantAllMenus('adm_admin', 'backoffice-finance');
  for (const role of ['admin', 'super']) {
    const res = await request(app.getHttpServer())
      .post('/v1/dev/admin-login')
      .send({ email: `${role}@trionnext.local` })
      .expect(200);
    tokens[role] = res.body.accessToken as string;
  }
});

afterAll(async () => {
  await revokeMenus?.();
  await app?.close();
});

const get = (role: string, path: string) =>
  request(app.getHttpServer())
    .get(`/v1/admin/${path}`)
    .set('authorization', `Bearer ${tokens[role]}`);

const isInt = (v: unknown) => typeof v === 'number' && Number.isInteger(v);

describe('Back-office finance: orders', () => {
  it('lists orders with satang integer totals and stats', async () => {
    const res = await get('admin', 'orders').expect(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(isInt(res.body.stats.paidTotalSatang)).toBe(true);
    for (const o of res.body.data) {
      expect(o.orderNo).toMatch(/^TN-/);
      expect(isInt(o.totalSatang)).toBe(true);
    }
  });

  it('filters by status and ignores unknown values', async () => {
    const paid = await get('admin', 'orders?status=PAID').expect(200);
    expect(paid.body.data.every((o: { status: string }) => o.status === 'PAID')).toBe(true);
    await get('admin', 'orders?status=NOPE').expect(200);
  });

  it('returns an order detail with timeline; 404 for unknown id', async () => {
    const list = await get('admin', 'orders').expect(200);
    const id = list.body.data[0].id as string;
    const res = await get('admin', `orders/${id}`).expect(200);
    expect(res.body.id).toBe(id);
    expect(Array.isArray(res.body.items)).toBe(true);
    expect(Array.isArray(res.body.payments)).toBe(true);
    expect(Array.isArray(res.body.refunds)).toBe(true);
    expect(res.body.timeline[0].kind).toBe('ORDER');
    const err = await get('admin', 'orders/does-not-exist').expect(404);
    expect(err.body.error.code).toBe('NOT_FOUND');
  });
});

describe('Back-office finance: money pages', () => {
  it.each(['payments', 'payouts', 'reconciliation', 'adjustments'])(
    '%s is open to ADMIN and SUPER_ADMIN',
    async (path) => {
      await get('admin', path).expect(200);
      await get('super', path).expect(200);
    },
  );

  it('payments never expose raw webhook payloads', async () => {
    const res = await get('admin', 'payments').expect(200);
    expect(Array.isArray(res.body.events)).toBe(true);
    // หา "คีย์" payload/card เท่านั้น — ค่า method "CARD" ของ payment ปกติไม่นับเป็นการรั่ว
    expect(JSON.stringify(res.body)).not.toMatch(/"payload":|card_number|"card":/i);
  });

  it('payouts show only the bank account last 4', async () => {
    const res = await get('admin', 'payouts').expect(200);
    expect(JSON.stringify(res.body)).not.toMatch(/accountNumber|Enc"/);
    expect(Array.isArray(res.body.batches)).toBe(true);
  });

  it('reconciliation returns 14 Bangkok days with integer totals', async () => {
    const res = await get('admin', 'reconciliation').expect(200);
    expect(res.body.data).toHaveLength(14);
    expect(res.body.range.timezone).toBe('Asia/Bangkok');
    for (const d of res.body.data) {
      expect(d.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(isInt(d.ordersPaidSatang) && isInt(d.paymentsSatang)).toBe(true);
      expect(d.diffSatang).toBe(d.ordersPaidSatang - d.paymentsSatang);
    }
  });
});

describe('Back-office finance: refunds (refundCreate OR refundApprove)', () => {
  it('ADMIN can create and approve (Maker–Checker is enforced per person, not per role)', async () => {
    const res = await get('admin', 'refunds').expect(200);
    expect(res.body.access).toEqual({ canCreate: true, canApprove: true });
  });
});

describe('Back-office finance: reports scope', () => {
  it('ADMIN gets revenue, GMV and fee figures', async () => {
    const res = await get('admin', 'reports').expect(200);
    expect(res.body.scope).toBe('FULL');
    expect(isInt(res.body.financial.serviceFeeRevenueSatang)).toBe(true);
    expect(isInt(res.body.financial.resaleGmvSatang)).toBe(true);
    expect(res.body.booking.byListing.length).toBeGreaterThan(0);
  });
});
