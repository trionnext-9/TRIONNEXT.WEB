import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { ErrorCode } from '@trionnext/shared';
import { type Request } from 'express';
import { errors, jwtVerify, SignJWT } from 'jose';

import { ApiException } from './api-exception';

export interface AuthUser {
  id: string;
}

type AuthedRequest = Request & { user?: AuthUser };

const secret = () => {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error('JWT_SECRET must be set (≥ 32 chars)');
  return new TextEncoder().encode(s);
};

/**
 * Access token สำหรับลูกค้า (aud = customer)
 * ตอนนี้ใช้ HS256 เพื่อ dev — prompt 02 จะเปลี่ยนเป็น RS256/EdDSA + refresh rotation ตาม docs/06 §3
 */
export async function signAccessToken(userId: string): Promise<string> {
  const ttl = Number(process.env.JWT_ACCESS_TTL_SECONDS ?? 900);
  return new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setAudience('customer')
    .setIssuedAt()
    .setExpirationTime(`${ttl}s`)
    .sign(secret());
}

@Injectable()
export class AuthGuard implements CanActivate {
  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new ApiException(ErrorCode.UNAUTHENTICATED);
    try {
      const { payload } = await jwtVerify(header.slice(7), secret(), { audience: 'customer' });
      if (!payload.sub) throw new ApiException(ErrorCode.UNAUTHENTICATED);
      req.user = { id: payload.sub };
      return true;
    } catch (err) {
      if (err instanceof errors.JWTExpired) throw new ApiException(ErrorCode.TOKEN_EXPIRED);
      throw new ApiException(ErrorCode.UNAUTHENTICATED);
    }
  }
}

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  const user = ctx.switchToHttp().getRequest<AuthedRequest>().user;
  if (!user) throw new ApiException(ErrorCode.UNAUTHENTICATED);
  return user;
});
