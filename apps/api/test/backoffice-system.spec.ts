/**
 * Integration test: หลังบ้าน — เนื้อหา & การตลาด และระบบ (อ่านอย่างเดียว) ต่อกับ DB ที่ seed แล้ว
 * ตรวจ RBAC ที่ server: ทีมงาน & ตั้งค่า & สิทธิ์การมองเห็นเฉพาะ SUPER_ADMIN, Audit log ให้ ADMIN อ่านได้,
 * เมนูที่ Super Admin ปิดให้ ADMIN แล้ว endpoint ของเมนูนั้นตอบ 403 ทันที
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
  revokeMenus = await grantAllMenus('adm_admin', 'backoffice-system');
  for (const r of ['super', 'admin']) tokens[r] = await login(r);
});

afterAll(async () => {
  await revokeMenus?.();
  await app?.close();
});

describe('backoffice system — content & marketing', () => {
  it('lists coupons with usage and schedule state (ADMIN)', async () => {
    const res = await get('coupons', 'admin').expect(200);
    expect(res.body.stats.total).toBeGreaterThanOrEqual(3);
    const vip = res.body.data.find((c: { code: string }) => c.code === 'TRIONVIP');
    expect(vip).toMatchObject({ type: 'PERCENT', value: 20, maxDiscountSatang: 50000 });
    expect(vip.appliesTo).toEqual(expect.arrayContaining(['AGENT', 'RENTAL']));
    expect(['LIVE', 'UPCOMING', 'EXPIRED', 'INACTIVE', 'EXHAUSTED']).toContain(vip.state);
    expect(res.body.promotions.length).toBeGreaterThanOrEqual(1);
  });

  it('returns the notification catalog and marketing-consent audience', async () => {
    const res = await get('notifications', 'admin').expect(200);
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
    const res = await get('content', 'admin').expect(200);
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
    expect(res.body.stats.total).toBeGreaterThanOrEqual(4);
    const raw = JSON.stringify(res.body);
    expect(raw).not.toMatch(/passwordHash|password_hash|totpSecret/i);
    const admin = res.body.data.find((a: { email: string }) => a.email === 'admin@trionnext.local');
    expect(admin.roles).toEqual(['ADMIN']);
    expect(typeof admin.totpEnabled).toBe('boolean');
  });

  it('forbids admins/settings to ADMIN', async () => {
    await get('admins', 'admin').expect(403);
    await get('system-settings', 'admin').expect(403);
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

  it('lets ADMIN read the audit log with filters and validates query', async () => {
    const res = await get(
      'audit-logs?actorType=ADMIN&from=2026-01-01&to=2026-12-31',
      'admin',
    ).expect(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(typeof res.body.stats.total).toBe('number');
    await get('audit-logs?from=yesterday', 'admin').expect(400);
    await get('audit-logs?actorType=ROBOT', 'admin').expect(400);
    await get('audit-logs/does-not-exist', 'admin').expect(404);
  });
});

describe('backoffice system — team visibility (ทีม CRM / ACC)', () => {
  const call = (method: 'post' | 'put' | 'delete', path: string, body?: object, as = 'super') => {
    const http = request(app.getHttpServer());
    return http[method](`/v1/admin/role-visibility/${path}`)
      .set('authorization', `Bearer ${tokens[as]}`)
      .send(body);
  };
  const created: string[] = [];

  beforeAll(async () => {
    for (const r of ['crm', 'acc']) tokens[r] = await login(r);
  });

  afterAll(async () => {
    // ลบทีมที่ test สร้าง แม้ test ล้มกลางทาง
    for (const id of created) await call('delete', `teams/${id}`);
  });

  it('lists the default CRM and ACC teams, their members and what each account sees', async () => {
    const res = await get('role-visibility', 'super').expect(200);
    const crm = res.body.teams.find((t: { name: string }) => t.name === 'CRM');
    const acc = res.body.teams.find((t: { name: string }) => t.name === 'ACC');
    expect(crm.modules).toEqual(expect.arrayContaining(['requests', 'users', 'kyc', 'disputes']));
    expect(crm.modules).not.toContain('payouts');
    expect(acc.modules).toEqual(expect.arrayContaining(['payouts', 'reconciliation', 'audit-log']));
    expect(acc.modules).not.toContain('kyc');
    expect(crm.adminIds).toContain('adm_crm');
    const keys = res.body.modules.map((m: { key: string }) => m.key);
    expect(keys).not.toContain('admins');
    expect(keys).not.toContain('role-visibility');
    const crmUser = res.body.admins.find((a: { id: string }) => a.id === 'adm_crm');
    expect([...crmUser.visible].sort()).toEqual([...crm.modules].sort());
    await get('role-visibility', 'admin').expect(403);
  });

  it('each account sees only its teams’ menus, enforced on the server', async () => {
    await get('requests', 'crm').expect(200);
    const denied = await get('payouts', 'crm').expect(403);
    expect(denied.body.error.code).toBe('FORBIDDEN');
    await get('payouts', 'acc').expect(200);
    await get('requests', 'acc').expect(403);
    const me = await get('me', 'crm').expect(200);
    expect(me.body.teams.map((t: { name: string }) => t.name)).toEqual(['CRM']);
    expect(me.body.hiddenModules).toContain('payouts');
    await get('payouts', 'super').expect(200);
  });

  it('creates a team, opens a menu for a member, then deleting it takes the menu away', async () => {
    await get('coupons', 'crm').expect(403);
    const name = `ทดสอบ-${Date.now()}`;
    const res = await call('post', 'teams', { name }).expect(201);
    const team = res.body.teams.find((t: { name: string }) => t.name === name);
    created.push(team.id);
    await call('put', `teams/${team.id}`, {
      name,
      modules: ['coupons'],
      adminIds: ['adm_crm'],
    }).expect(200);
    await get('coupons', 'crm').expect(200);
    const logs = await get('audit-logs?actorType=ADMIN', 'super').expect(200);
    expect(JSON.stringify(logs.body)).toContain('rbac.team.update');
    await call('delete', `teams/${team.id}`).expect(200);
    created.pop();
    await get('coupons', 'crm').expect(403);
  });

  it('rejects duplicate names, menus outside ADMIN, non-ADMIN members and non-super callers', async () => {
    await call('post', 'teams', { name: 'crm' }).expect(409);
    const crm = (await get('role-visibility', 'super').expect(200)).body.teams.find(
      (t: { name: string }) => t.name === 'CRM',
    );
    const base = { name: 'CRM', modules: crm.modules, adminIds: crm.adminIds };
    await call('put', `teams/${crm.id}`, { ...base, modules: ['admins'] }).expect(400);
    await call('put', `teams/${crm.id}`, { ...base, modules: ['no-such-menu'] }).expect(400);
    await call('put', `teams/${crm.id}`, { ...base, adminIds: ['adm_super'] }).expect(400);
    await call('put', `teams/${crm.id}`, base, 'admin').expect(403);
    await call('put', 'teams/does-not-exist', base).expect(404);
  });
});
