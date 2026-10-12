/**
 * Integration test: สมัคร / login ด้วยรหัสผ่าน / Google (provider ปลอม ไม่ยิงไป Google จริง)
 * ต้องรัน: docker compose up + pnpm db:migrate + pnpm db:seed — ผู้ใช้ที่สร้างในเทสต์ถูกลบใน afterAll
 */
import 'reflect-metadata';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { prisma } from '@trionnext/db';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import {
  GOOGLE_OAUTH,
  type OAuthProvider,
  type OidcClaims,
} from '../src/modules/auth/google-oidc.provider';

const run = Date.now();
const DOMAIN = '@auth-test.example.test';
const newEmail = (tag: string) => `${tag}.${run}${DOMAIN}`;
const REDIRECT = `${process.env.WEB_URL ?? 'http://localhost:3000'}/auth/callback/google`;

let claims: OidcClaims;
const fakeGoogle: OAuthProvider = {
  configured: () => true,
  authorizationUrl: (p) =>
    `https://accounts.google.test/auth?state=${p.state}&nonce=${p.nonce}&code_challenge=${p.codeChallenge}`,
  exchange: async () => claims,
};

let app: INestApplication;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(GOOGLE_OAUTH)
    .useValue(fakeGoogle)
    .compile();
  app = configureApp(moduleRef.createNestApplication(), { swagger: false, logger: false });
  await app.init();
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
  await app?.close();
});

describe('Auth: register & password login', () => {
  const email = newEmail('reg');

  it('registers, records consent and returns a session that works on /me', async () => {
    const res = await http()
      .post('/v1/auth/register')
      .send({
        displayName: 'ทดสอบ',
        email: email.toUpperCase(),
        password: 'StrongPass#1',
        acceptTerms: true,
      })
      .expect(201);
    const me = await http()
      .get('/v1/me')
      .set('authorization', `Bearer ${res.body.accessToken}`)
      .expect(200);
    expect(me.body.email).toBe(email);
    const user = await prisma.user.findUnique({
      where: { email },
      include: { consents: true, authAccounts: true },
    });
    expect(user?.passwordHash).toMatch(/^\$argon2id\$/);
    expect(user?.consents.map((c) => c.type).sort()).toEqual(['PRIVACY', 'TERMS']);
    expect(user?.authAccounts[0]?.provider).toBe('PASSWORD');
  });

  it('rejects a duplicate email and missing terms acceptance', async () => {
    const dup = await http()
      .post('/v1/auth/register')
      .send({ displayName: 'x', email, password: 'StrongPass#1', acceptTerms: true })
      .expect(409);
    expect(dup.body.error.code).toBe('EMAIL_TAKEN');
    await http()
      .post('/v1/auth/register')
      .send({
        displayName: 'x',
        email: newEmail('noterms'),
        password: 'StrongPass#1',
        acceptTerms: false,
      })
      .expect(400);
    await http()
      .post('/v1/auth/register')
      .send({ displayName: 'x', email: newEmail('short'), password: 'short', acceptTerms: true })
      .expect(400);
  });

  it('logs in with the right password and rejects wrong password / unknown email the same way', async () => {
    await http().post('/v1/auth/login').send({ email, password: 'StrongPass#1' }).expect(200);
    const wrong = await http().post('/v1/auth/login').send({ email, password: 'nope' }).expect(401);
    const unknown = await http()
      .post('/v1/auth/login')
      .send({ email: newEmail('ghost'), password: 'nope' })
      .expect(401);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknown.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('seed customers can log in with their password', async () => {
    await http()
      .post('/v1/auth/login')
      .send({ email: 'mintra@example.com', password: 'User#1234' })
      .expect(200);
  });
});

describe('Auth: Google OIDC', () => {
  it('start returns PKCE/state/nonce and only accepts our redirect URI', async () => {
    const res = await http()
      .post('/v1/auth/oauth/google/start')
      .send({ redirectUri: REDIRECT })
      .expect(200);
    expect(res.body.url).toContain(`state=${res.body.state}`);
    expect(res.body.codeVerifier.length).toBeGreaterThanOrEqual(43);
    await http()
      .post('/v1/auth/oauth/google/start')
      .send({ redirectUri: 'https://evil.example/cb' })
      .expect(400);
  });

  const cb = () =>
    http()
      .post('/v1/auth/oauth/google/callback')
      .send({
        code: 'c',
        codeVerifier: 'v'.repeat(43),
        nonce: 'n'.repeat(16),
        redirectUri: REDIRECT,
      });

  it('creates a new user on first Google login, then logs the same Google account in', async () => {
    claims = {
      sub: `g-${run}`,
      email: newEmail('google'),
      emailVerified: true,
      name: 'Google User',
    };
    const first = await cb().expect(200);
    const second = await cb().expect(200);
    expect(second.body.user.id).toBe(first.body.user.id);
    const user = await prisma.user.findUnique({
      where: { email: claims.email },
      include: { authAccounts: true },
    });
    expect(user?.emailVerifiedAt).not.toBeNull();
    expect(user?.authAccounts.map((a) => a.provider)).toEqual(['GOOGLE']);
  });

  it('does not auto-link to an existing email account, and refuses unverified emails', async () => {
    claims = { sub: `g2-${run}`, email: 'mintra@example.com', emailVerified: true };
    expect((await cb().expect(409)).body.error.code).toBe('ACCOUNT_LINK_REQUIRED');
    claims = { sub: `g3-${run}`, email: newEmail('unverified'), emailVerified: false };
    expect((await cb().expect(400)).body.error.code).toBe('OAUTH_FAILED');
  });
});
