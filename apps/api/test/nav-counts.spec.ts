/**
 * Integration test ตัวเลขงานค้างบนแถบเมนูหลังบ้าน (GET /admin/nav-counts) — ต่อ DB ที่ seed แล้ว
 * ตัวเลขต้องตรงกับการ์ดสถิติของหน้านั้น และนับเฉพาะเมนูที่ทีมของคนนั้นเห็น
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

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = configureApp(moduleRef.createNestApplication(), { swagger: false, logger: false });
  await app.init();
  for (const who of ['super', 'acc']) {
    const res = await request(app.getHttpServer())
      .post('/v1/dev/admin-login')
      .send({ email: `${who}@trionnext.local` })
      .expect(200);
    tokens[who] = res.body.accessToken as string;
  }
});

afterAll(async () => {
  await app?.close();
});

const get = (who: string, path: string) =>
  request(app.getHttpServer())
    .get(`/v1/admin/${path}`)
    .set('authorization', `Bearer ${tokens[who]}`);

describe('Back-office nav counts', () => {
  it('requires an admin session', async () => {
    await request(app.getHttpServer()).get('/v1/admin/nav-counts').expect(401);
  });

  it('matches the pending stats shown on each page', async () => {
    const { counts } = (await get('super', 'nav-counts').expect(200)).body as {
      counts: Record<string, number>;
    };
    const requests = (await get('super', 'requests').expect(200)).body.stats;
    expect(counts.requests).toBe(requests.quotePending + requests.waitingAssign);
    expect(counts.deliveries).toBe((await get('super', 'deliveries').expect(200)).body.stats.pending);
    expect(counts['result-review']).toBe(
      (await get('super', 'result-review').expect(200)).body.stats.pending,
    );
    expect(counts['resale-review']).toBe(
      (await get('super', 'resale-review').expect(200)).body.stats.pending,
    );
    expect(counts.refunds).toBe((await get('super', 'refunds').expect(200)).body.stats.awaitingApproval);
  });

  it('only counts menus the admin’s team can see', async () => {
    const { counts } = (await get('acc', 'nav-counts').expect(200)).body as {
      counts: Record<string, number>;
    };
    // ทีม ACC เริ่มต้น: เมนูการเงิน — ไม่เห็นคำขอฝากกด/KYC
    expect(Object.keys(counts)).toEqual(expect.arrayContaining(['refunds', 'payouts', 'adjustments']));
    expect(counts).not.toHaveProperty('requests');
    expect(counts).not.toHaveProperty('kyc');
  });
});
