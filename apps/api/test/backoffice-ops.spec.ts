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

let app: INestApplication;
const tokens: Record<string, string> = {};

const SECRET_FIELDS = /loginEnc|secretEnc|passwordHash|totp|fileKey|evidenceKeys|attachmentKeys/i;

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = configureApp(moduleRef.createNestApplication(), { swagger: false, logger: false });
  await app.init();
  for (const role of ['super', 'ops', 'agent', 'finance', 'content', 'support']) {
    const res = await request(app.getHttpServer())
      .post('/v1/dev/admin-login')
      .send({ email: `${role}@trionnext.local` })
      .expect(200);
    tokens[role] = res.body.accessToken as string;
  }
});

afterAll(async () => {
  await app?.close();
});

const get = (role: string, path: string) =>
  request(app.getHttpServer())
    .get(`/v1/admin/${path}`)
    .set('authorization', `Bearer ${tokens[role]}`);

describe('Back-office ops: booking requests', () => {
  it('lists all requests for OPS with stats and listing filter options', async () => {
    const res = await get('ops', 'requests').expect(200);
    expect(res.body.scope).toBe('ALL');
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.stats.total).toBe(
      Object.values(res.body.stats.byStatus as Record<string, number>).reduce((a, b) => a + b, 0),
    );
    expect(res.body.data.some((r: { assignedAgent: unknown }) => r.assignedAgent == null)).toBe(
      true,
    );
    const filtered = await get('ops', 'requests?status=FAILED').expect(200);
    expect(filtered.body.data.every((r: { status: string }) => r.status === 'FAILED')).toBe(true);
  });

  it('shows AGENT only the requests assigned to them', async () => {
    const res = await get('agent', 'requests').expect(200);
    expect(res.body.scope).toBe('ASSIGNED_ONLY');
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(
      res.body.data.every(
        (r: { assignedAgent: { id: string } | null }) => r.assignedAgent?.id === 'adm_agent',
      ),
    ).toBe(true);
  });

  it('returns request detail with preferences, messages, attempts and timeline', async () => {
    const res = await get('ops', 'requests/req_decision').expect(200);
    expect(res.body.requestNo).toBeTruthy();
    expect(res.body.preferences.map((p: { rank: number }) => p.rank)).toEqual([1, 2]);
    expect(res.body.messages.length).toBeGreaterThan(0);
    expect(res.body.attempts.length).toBeGreaterThan(0);
    expect(res.body.timeline[0].label).toBe('ลูกค้าสร้างคำขอ');
    expect(JSON.stringify(res.body)).not.toMatch(SECRET_FIELDS);
  });

  it('hides unassigned request detail from AGENT (404) but lets SUPPORT read it', async () => {
    await get('agent', 'requests/req_confirmed').expect(404);
    await get('agent', 'requests/req_secured').expect(200);
    await get('support', 'requests/req_confirmed').expect(200);
    await get('finance', 'requests/req_confirmed').expect(200);
  });

  it('forbids CONTENT from requests', async () => {
    const res = await get('content', 'requests').expect(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});

describe('Back-office ops: planner, console, review', () => {
  it('builds the on-sale planner for OPS and forbids AGENT', async () => {
    const res = await get('ops', 'onsale').expect(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    const neon = res.body.data.find((l: { id: string }) => l.id === 'lst_neon');
    expect(neon.requests.waitingAssign).toBeGreaterThanOrEqual(1);
    expect(res.body.agents.some((a: { id: string }) => a.id === 'adm_agent')).toBe(true);
    await get('agent', 'onsale').expect(403);
  });

  it('agent console: AGENT sees only own work, SUPER_ADMIN sees all, OPS forbidden', async () => {
    const mine = await get('agent', 'agent-console?view=all').expect(200);
    expect(mine.body.scope).toBe('ASSIGNED_ONLY');
    const reqs = mine.body.data.flatMap(
      (g: { requests: { agent: { id: string } }[] }) => g.requests,
    );
    expect(reqs.length).toBeGreaterThan(0);
    expect(reqs.every((r: { agent: { id: string } }) => r.agent.id === 'adm_agent')).toBe(true);
    expect(JSON.stringify(mine.body)).not.toMatch(SECRET_FIELDS);
    const sup = await get('super', 'agent-console').expect(200);
    expect(sup.body.scope).toBe('ALL');
    await get('ops', 'agent-console').expect(403);
  });

  it('lists pending results for review with price vs max and evidence count', async () => {
    const res = await get('ops', 'result-review').expect(200);
    expect(res.body.filter).toBe('PENDING');
    expect(res.body.data.every((a: { reviewStatus: string }) => a.reviewStatus === 'PENDING')).toBe(
      true,
    );
    const approved = await get('ops', 'result-review?status=APPROVED').expect(200);
    const secured = approved.body.data.find(
      (a: { outcome: string }) => a.outcome === 'SECURED_RANK',
    );
    expect(secured.withinMax).toBe(true);
    expect(secured.evidenceCount).toBeGreaterThan(0);
    expect(JSON.stringify(approved.body)).not.toMatch(SECRET_FIELDS);
    await get('agent', 'result-review').expect(403);
  });
});

describe('Back-office ops: accounts, deliveries, tickets, catalog', () => {
  it('never returns booking-account secrets; AGENT sees only accounts on their jobs', async () => {
    const ops = await get('ops', 'booking-accounts').expect(200);
    expect(ops.body.data.length).toBe(3);
    expect(JSON.stringify(ops.body)).not.toMatch(SECRET_FIELDS);
    const agent = await get('agent', 'booking-accounts').expect(200);
    expect(agent.body.scope).toBe('VIA_CONSOLE');
    expect(agent.body.data.map((a: { id: string }) => a.id)).toEqual(['bka_hub_1']);
    await get('support', 'booking-accounts').expect(403);
  });

  it('lists deliveries and tickets (SUPPORT view only), forbids CONTENT', async () => {
    const d = await get('support', 'deliveries').expect(200);
    expect(d.body.stats.pending + d.body.stats.delivered).toBeGreaterThan(0);
    expect(JSON.stringify(d.body)).not.toMatch(SECRET_FIELDS);
    const t = await get('support', 'tickets').expect(200);
    expect(t.body.data.length).toBe(t.body.stats.total);
    const held = await get('ops', 'tickets?status=HELD_BY_COMPANY').expect(200);
    expect(held.body.data.every((x: { status: string }) => x.status === 'HELD_BY_COMPANY')).toBe(
      true,
    );
    await get('content', 'deliveries').expect(403);
    await get('agent', 'tickets').expect(403);
  });

  it('lists events and platforms for CONTENT; event detail has showtime × zone matrix', async () => {
    const ev = await get('content', 'events').expect(200);
    const neon = ev.body.data.find((e: { id: string }) => e.id === 'lst_neon');
    expect(neon.remaining).toBe(neon.capacity - neon.confirmedCount);
    const detail = await get('content', 'events/lst_neon').expect(200);
    expect(detail.body.matrix.length).toBe(detail.body.showtimes.length);
    expect(detail.body.matrix[0].cells.length).toBe(detail.body.zones.length + 1);
    await get('content', 'events/does-not-exist').expect(404);
    const pf = await get('content', 'platforms').expect(200);
    expect(pf.body.data.length).toBeGreaterThan(0);
    expect(JSON.stringify(pf.body)).not.toMatch(SECRET_FIELDS);
    await get('support', 'events').expect(403);
  });
});
