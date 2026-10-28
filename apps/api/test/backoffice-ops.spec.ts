/**
 * Integration test (Supertest) หลังบ้านกลุ่ม "งานกดบัตร" (อ่านอย่างเดียว) — ต่อ DB ที่ seed แล้ว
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

const SECRET_FIELDS = /loginEnc|secretEnc|passwordHash|totp|fileKey|evidenceKeys|attachmentKeys/i;

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = configureApp(moduleRef.createNestApplication(), { swagger: false, logger: false });
  await app.init();
  revokeMenus = await grantAllMenus('adm_admin', 'backoffice-ops');
  for (const role of ['super', 'admin']) {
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

describe('Back-office ops: booking requests', () => {
  it('lists all requests for ADMIN with stats and listing filter options', async () => {
    const res = await get('admin', 'requests').expect(200);
    expect(res.body.scope).toBe('ALL');
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.stats.total).toBe(
      Object.values(res.body.stats.byStatus as Record<string, number>).reduce((a, b) => a + b, 0),
    );
    expect(res.body.data.some((r: { assignedAgent: unknown }) => r.assignedAgent == null)).toBe(
      true,
    );
    const filtered = await get('admin', 'requests?status=FAILED').expect(200);
    expect(filtered.body.data.every((r: { status: string }) => r.status === 'FAILED')).toBe(true);
  });

  it('returns request detail with preferences, messages, attempts and timeline', async () => {
    const res = await get('admin', 'requests/req_decision').expect(200);
    expect(res.body.requestNo).toBeTruthy();
    expect(res.body.preferences.map((p: { rank: number }) => p.rank)).toEqual([1, 2]);
    expect(res.body.messages.length).toBeGreaterThan(0);
    expect(res.body.timeline[0].label).toBe('ลูกค้าสร้างคำขอ');
    expect(JSON.stringify(res.body)).not.toMatch(SECRET_FIELDS);
    // req_decision กำลังกดอยู่ ยังไม่มีผล — ผลการกดดูจากคำขอที่ได้บัตรแล้ว (ไม่มีการเสนอทางเลือก — D18)
    const secured = await get('admin', 'requests/req_secured').expect(200);
    expect(secured.body.attempts.length).toBeGreaterThan(0);
    expect(JSON.stringify(secured.body)).not.toMatch(SECRET_FIELDS);
  });

  it('lets ADMIN read any request detail, assigned or not', async () => {
    await get('admin', 'requests/req_confirmed').expect(200);
    await get('admin', 'requests/req_secured').expect(200);
  });
});

describe('Back-office ops: planner, console, review', () => {
  it('builds the on-sale planner; every ADMIN can be assigned', async () => {
    const res = await get('admin', 'onsale').expect(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    const neon = res.body.data.find((l: { id: string }) => l.id === 'lst_neon');
    expect(neon.requests.waitingAssign).toBeGreaterThanOrEqual(1);
    expect(res.body.agents.some((a: { id: string }) => a.id === 'adm_admin')).toBe(true);
  });

  it('agent console: ADMIN sees only own work, SUPER_ADMIN sees all', async () => {
    const mine = await get('admin', 'agent-console?view=all').expect(200);
    expect(mine.body.scope).toBe('ASSIGNED_ONLY');
    const reqs = mine.body.data.flatMap(
      (g: { requests: { agent: { id: string } }[] }) => g.requests,
    );
    expect(reqs.length).toBeGreaterThan(0);
    expect(reqs.every((r: { agent: { id: string } }) => r.agent.id === 'adm_admin')).toBe(true);
    expect(JSON.stringify(mine.body)).not.toMatch(SECRET_FIELDS);
    const sup = await get('super', 'agent-console').expect(200);
    expect(sup.body.scope).toBe('ALL');
  });

  it('lists pending results for review with price vs max and evidence count', async () => {
    const res = await get('admin', 'result-review').expect(200);
    expect(res.body.filter).toBe('PENDING');
    expect(res.body.data.every((a: { reviewStatus: string }) => a.reviewStatus === 'PENDING')).toBe(
      true,
    );
    const approved = await get('admin', 'result-review?status=APPROVED').expect(200);
    const secured = approved.body.data.find(
      (a: { outcome: string }) => a.outcome === 'SECURED_RANK',
    );
    expect(secured.withinMax).toBe(true);
    expect(secured.evidenceCount).toBeGreaterThan(0);
    expect(JSON.stringify(approved.body)).not.toMatch(SECRET_FIELDS);
  });
});

describe('Back-office ops: accounts, deliveries, tickets, catalog', () => {
  it('never returns booking-account secrets (ADMIN = NO_SECRET_READ)', async () => {
    const res = await get('admin', 'booking-accounts').expect(200);
    expect(res.body.data.length).toBe(3);
    expect(JSON.stringify(res.body)).not.toMatch(SECRET_FIELDS);
  });

  it('lists deliveries and tickets', async () => {
    const d = await get('admin', 'deliveries').expect(200);
    expect(d.body.stats.pending + d.body.stats.delivered).toBeGreaterThan(0);
    expect(JSON.stringify(d.body)).not.toMatch(SECRET_FIELDS);
    const t = await get('admin', 'tickets').expect(200);
    expect(t.body.data.length).toBe(t.body.stats.total);
    const held = await get('admin', 'tickets?status=HELD_BY_COMPANY').expect(200);
    expect(held.body.data.every((x: { status: string }) => x.status === 'HELD_BY_COMPANY')).toBe(
      true,
    );
  });

  it('lists events and platforms; event detail has showtime × zone matrix', async () => {
    const ev = await get('admin', 'events').expect(200);
    const neon = ev.body.data.find((e: { id: string }) => e.id === 'lst_neon');
    expect(neon.remaining).toBe(neon.capacity - neon.confirmedCount);
    const detail = await get('admin', 'events/lst_neon').expect(200);
    expect(detail.body.matrix.length).toBe(detail.body.showtimes.length);
    expect(detail.body.matrix[0].cells.length).toBe(detail.body.zones.length + 1);
    await get('admin', 'events/does-not-exist').expect(404);
    const pf = await get('admin', 'platforms').expect(200);
    expect(pf.body.data.length).toBeGreaterThan(0);
    expect(JSON.stringify(pf.body)).not.toMatch(SECRET_FIELDS);
  });
});
