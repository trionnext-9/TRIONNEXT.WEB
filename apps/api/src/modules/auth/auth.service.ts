import { createHash, randomBytes } from 'node:crypto';

import { Inject, Injectable } from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';
import { ErrorCode, LEGAL_VERSION, type LoginInput, type RegisterInput } from '@trionnext/shared';

import { ApiException } from '../../common/api-exception';
import { signAccessToken } from '../../common/auth';
import { PrismaService } from '../../infra/prisma.service';

import { GOOGLE_OAUTH, type OAuthProvider } from './google-oidc.provider';

const b64url = (buf: Buffer) => buf.toString('base64url');
/** hash สำรองไว้ verify เมื่อไม่พบผู้ใช้ — ให้เวลาตอบใกล้เคียงกัน (ลดการเดาอีเมล) */
let dummyHash: Promise<string> | null = null;

/**
 * สมัคร / เข้าสู่ระบบลูกค้า (prompt 02 บางส่วน): email+password (argon2id) และ Google OIDC
 * ยังไม่ทำ: refresh token + Session, verify email, rate limit, LINE, ผูกบัญชีที่มีอยู่แล้ว (ต้องยืนยัน password/OTP ตาม docs/06 §3)
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(GOOGLE_OAUTH) private readonly google: OAuthProvider,
  ) {}

  private session(user: { id: string; displayName: string }) {
    return signAccessToken(user.id).then((accessToken) => ({
      accessToken,
      user: { id: user.id, displayName: user.displayName },
    }));
  }

  private consents(userId: string, ip?: string) {
    return ['TERMS', 'PRIVACY'].map((type) => ({
      userId,
      type,
      version: LEGAL_VERSION,
      granted: true,
      ip,
    }));
  }

  async register(input: RegisterInput, ip?: string) {
    const exists = await this.prisma.db.user.findUnique({ where: { email: input.email } });
    if (exists) throw new ApiException(ErrorCode.EMAIL_TAKEN);
    const passwordHash = await hash(input.password);
    const user = await this.prisma.db.$transaction(async (tx) => {
      const u = await tx.user.create({
        data: { email: input.email, passwordHash, displayName: input.displayName },
      });
      await tx.authAccount.create({
        data: { userId: u.id, provider: 'PASSWORD', providerAccountId: input.email },
      });
      await tx.consent.createMany({ data: this.consents(u.id, ip) });
      return u;
    });
    return this.session(user);
  }

  async login(input: LoginInput) {
    const user = await this.prisma.db.user.findUnique({ where: { email: input.email } });
    const ok = user?.passwordHash
      ? await verify(user.passwordHash, input.password)
      : (await verify(await (dummyHash ??= hash(randomBytes(16).toString('hex'))), input.password),
        false);
    if (!user || !ok || user.status !== 'ACTIVE')
      throw new ApiException(ErrorCode.INVALID_CREDENTIALS);
    await this.prisma.db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    return this.session(user);
  }

  /** redirect URI ต้องเป็นของหน้าเว็บเราเท่านั้น (กัน open redirect / code ถูกส่งไปที่อื่น) */
  private assertRedirect(redirectUri: string) {
    const expected = `${process.env.WEB_URL ?? 'http://localhost:3000'}/auth/callback/google`;
    if (redirectUri !== expected) throw new ApiException(ErrorCode.VALIDATION_FAILED);
  }

  googleStart(redirectUri: string) {
    if (!this.google.configured()) throw new ApiException(ErrorCode.OAUTH_NOT_CONFIGURED);
    this.assertRedirect(redirectUri);
    const state = b64url(randomBytes(32));
    const nonce = b64url(randomBytes(32));
    const codeVerifier = b64url(randomBytes(48));
    const codeChallenge = b64url(createHash('sha256').update(codeVerifier).digest());
    return {
      url: this.google.authorizationUrl({ redirectUri, state, nonce, codeChallenge }),
      state,
      nonce,
      codeVerifier,
    };
  }

  async googleCallback(
    p: { code: string; codeVerifier: string; nonce: string; redirectUri: string },
    ip?: string,
  ) {
    if (!this.google.configured()) throw new ApiException(ErrorCode.OAUTH_NOT_CONFIGURED);
    this.assertRedirect(p.redirectUri);
    const claims = await this.google.exchange(p);

    // 1) เคยผูก Google นี้แล้ว → เข้าสู่ระบบ
    const linked = await this.prisma.db.authAccount.findUnique({
      where: { provider_providerAccountId: { provider: 'GOOGLE', providerAccountId: claims.sub } },
      include: { user: true },
    });
    if (linked) {
      if (linked.user.status !== 'ACTIVE') throw new ApiException(ErrorCode.UNAUTHENTICATED);
      await this.prisma.db.user.update({
        where: { id: linked.userId },
        data: { lastLoginAt: new Date() },
      });
      return this.session(linked.user);
    }

    if (!claims.email || !claims.emailVerified) throw new ApiException(ErrorCode.OAUTH_FAILED);
    // 2) อีเมลนี้มีบัญชีอยู่แล้ว → ห้ามผูกอัตโนมัติ (docs/06 §3 ต้องยืนยันด้วย password/OTP ก่อน — ยังไม่มีหน้าผูกบัญชี)
    const existing = await this.prisma.db.user.findUnique({ where: { email: claims.email } });
    if (existing) throw new ApiException(ErrorCode.ACCOUNT_LINK_REQUIRED);

    // 3) ผู้ใช้ใหม่ → สร้างบัญชี (อีเมลยืนยันแล้วโดย Google) + บันทึกการยอมรับข้อกำหนด
    const email = claims.email;
    const user = await this.prisma.db.$transaction(async (tx) => {
      const u = await tx.user.create({
        data: {
          email,
          emailVerifiedAt: new Date(),
          displayName: (claims.name ?? email.split('@')[0] ?? 'ผู้ใช้').slice(0, 50),
          avatarUrl: claims.picture,
          lastLoginAt: new Date(),
        },
      });
      await tx.authAccount.create({
        data: { userId: u.id, provider: 'GOOGLE', providerAccountId: claims.sub },
      });
      await tx.consent.createMany({ data: this.consents(u.id, ip) });
      return u;
    });
    return this.session(user);
  }
}
