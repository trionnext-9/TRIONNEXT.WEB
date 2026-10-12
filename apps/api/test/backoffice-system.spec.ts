/**
 * Integration test: หลังบ้าน — เนื้อหา & การตลาด และระบบ (อ่านอย่างเดียว) ต่อกับ DB ที่ seed แล้ว
 * ตรวจ RBAC ที่ server: OPS (COUPONS_ONLY) เห็นแค่คูปอง, ทีมงาน & ตั้งค่าเฉพาะ SUPER_ADMIN, Audit log ให้ FINANCE อ่านได้
 */
import 'reflect-metadata';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';

let app: INestApplication;
const tokens: Record<string, string> = {};

const login = async (role: string) =>
  (
    await request(app.getHttpServer())
      .post('/v1/dev/admin-login')
      .send({ email: `${role}@trionnext.local` })
      .expect(200)
  ).body.accessToken as string;

const get = (path: string, role: string) =>
  request(app.getHttpServer())
    .get(`/v1/admin/${path}`)
    .set('authorization', `Bearer ${tokens[role]}`);

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = configureApp(moduleRef.createNestApplication(), { swagger: false, logger: false });
  await app.init();
  for (const r of ['super', 'ops', 'content', 'finance', 'agent', 'support'])
    tokens[r] = await login(r);
});

afterAll(async () => {
  await app?.close();
});

describe('backoffice system — content & marketing', () => {
  it('lists coupons with usage and schedule state (CONTENT)', async () => {
    const res = await get('coupons', 'content').expect(200);
    expect(res.body.stats.total).toBeGreaterThanOrEqual(3);
    const vip = res.body.data.find((c: { code: string }) => c.code === 'TRIONVIP');
    expect(vip).toMatchObject({ type: 'PERCENT', value: 20, maxDiscountSatang: 50000 });
    expect(vip.appliesTo).toEqual(expect.arrayContaining(['AGENT', 'RENTAL']));
    expect(['LIVE', 'UPCOMING', 'EXPIRED', 'INACTIVE', 'EXHAUSTED']).toContain(vip.state);
    expect(res.body.promotions.length).toBeGreaterThanOrEqual(1);
  });

  it('allows OPS (COUPONS_ONLY) to read coupons but not notifications/content', async () => {
    await get('coupons', 'ops').expect(200);
    const n = await get('notifications', 'ops').expect(403);
    expect(n.body.error.code).toBe('FORBIDDEN');
    await get('content', 'ops').expect(403);
  });

  it('denies coupons to roles without the content permission', async () => {
    await get('coupons', 'finance').expect(403);
    await get('coupons', 'agent').expect(403);
  });

  it('returns the notification catalog and marketing-consent audience', async () => {
    const res = await get('notifications', 'content').expect(200);
    expect(res.body.stats.catalogSize).toBe(res.body.catalog.length);
    expect(typeof res.body.stats.marketingConsentUsers).toBe('number');
    const failed = res.body.catalog.find((c: { key: string }) => c.key === 'agent.failed');
    // กดไม่สำเร็จ: คืนค่าบัตร ไม่คืนค่าบริการ
    expect(failed.sample).toContain('ไม่รวมค่าบริการ');
    expect(
      res.body.catalog.find((c: { key: string }) => c.key === 'wishlist.on_sale').category,
    ).toBe('MARKETING');
  });

  it('returns banners with schedule status, versioned legal pages and FAQ', async () => {
    const res = await get('content', 'content').expect(200);
    const expired = res.body.banners.find((b: { id: string }) => b.id === 'bnr_expired');
    expect(expired.schedule).toBe('EXPIRED');
    const terms = res.body.pages.find((p: { slug: string }) => p.slug === 'terms');
    expect(terms).toMatchObject({ kind: 'LEGAL', version: expect.any(String) });
    expect(terms).not.toHaveProperty('body');
    expect(res.body.faq.length).toBeGreaterThanOrEqual(1);
  });
});

describe('backoffice system — admins, settings, audit log', () => {
  it('lists admin users without password hash or TOTP secret (SUPER_ADMIN)', async () => {
    const res = await get('admins', 'super').expect(200);
    expect(res.body.stats.total).toBeGreaterThanOrEqual(6);
    const raw = JSON.stringify(res.body);
    expect(raw).not.toMatch(/passwordHash|password_hash|totpSecret/i);
    const ops = res.body.data.find((a: { email: string }) => a.email === 'ops@trionnext.local');
    expect(ops.roles).toEqual(['OPS']);
    expect(typeof ops.totpEnabled).toBe('boolean');
  });

  it('forbids admins/settings for every non-super role', async () => {
    for (const r of ['ops', 'content', 'finance', 'agent', 'support']) {
      await get('admins', r).expect(403);
      await get('system-settings', r).expect(403);
    }
  });

  it('groups system settings by prefix with descriptions and defaults', async () => {
    const res = await get('system-settings', 'super').expect(200);
    const resale = res.body.groups.find((g: { prefix: string }) => g.prefix === 'resale');
    const cap = resale.items.find((i: { key: string }) => i.key === 'resale.priceCapPercent');
    expect(cap).toMatchObject({ value: 120, default: 120, isDefault: true });
    expect(cap.description).toBeTruthy();
    // ไม่มีค่าใดที่ดูเป็น secret หลุดออกมา
    expect(JSON.stringify(res.body)).not.toMatch(/sk_(live|test)_|secret"\s*:\s*"[^•]/i);
  });

  it('lets FINANCE read the audit log with filters and validates query', async () => {
    const res = await get(
      'audit-logs?actorType=ADMIN&from=2026-01-01&to=2026-12-31',
      'finance',
    ).expect(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(typeof res.body.stats.total).toBe('number');
    await get('audit-logs?from=yesterday', 'finance').expect(400);
    await get('audit-logs?actorType=ROBOT', 'finance').expect(400);
    await get('audit-logs/does-not-exist', 'finance').expect(404);
    await get('audit-logs', 'ops').expect(403);
  });
});
