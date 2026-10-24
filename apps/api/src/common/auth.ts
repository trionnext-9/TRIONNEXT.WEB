import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  type Access,
  type AccessScope,
  accessOf,
  type AdminRoleName,
  can,
  ErrorCode,
  hiddenModulesFor,
  isAdminRole,
  type Permission,
} from '@trionnext/shared';
import { type Request } from 'express';
import { errors, jwtVerify, SignJWT } from 'jose';

import { PrismaService } from '../infra/prisma.service';

import { ApiException } from './api-exception';

export interface AuthUser {
  id: string;
}

export interface AuthAdmin {
  id: string;
  name: string;
  email: string;
  roles: AdminRoleName[];
  /** ทีมที่อยู่ (admin_team_members) — ADMIN เห็นเมนูตามทีม */
  teams: { id: string; name: string }[];
  /** เมนูที่ทีมของคนนี้ไม่ได้เปิดให้ — UI ใช้ซ่อนเมนู, guard ใช้ปฏิเสธ @RequireModule */
  hiddenModules: string[];
}

type AuthedRequest = Request & { user?: AuthUser; admin?: AuthAdmin };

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

// ───────── Admin (หลังบ้าน) ─────────

/**
 * Access token สำหรับทีมงาน (aud = admin) — แยก audience จากลูกค้า token ข้ามฝั่งใช้แทนกันไม่ได้
 * role ไม่อยู่ใน token: guard อ่านจาก DB ทุก request เพื่อให้ถอดสิทธิ์/ปิดบัญชีมีผลทันที
 * อายุ 30 นาที ตาม idle timeout ใน docs/06 §3 (prompt 03 จะเพิ่ม session 8 ชม. + TOTP)
 */
export async function signAdminToken(adminId: string): Promise<string> {
  const ttl = Number(process.env.ADMIN_ACCESS_TTL_SECONDS ?? 1800);
  return new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(adminId)
    .setAudience('admin')
    .setIssuedAt()
    .setExpirationTime(`${ttl}s`)
    .sign(secret());
}

const PERMISSION_KEY = 'tn:permission';
const MODULE_KEY = 'tn:module';

/** กำหนดสิทธิ์ที่ endpoint ต้องการ (ตาราง RBAC ใน @trionnext/shared) — ใช้คู่กับ AdminAuthGuard */
export const RequirePermission = (permission: Permission) =>
  SetMetadata(PERMISSION_KEY, permission);

/**
 * endpoint นี้เป็นข้อมูลของเมนูหลังบ้าน key นี้ (MODULES ใน @trionnext/shared) — ถ้าทีมของผู้ใช้ไม่ได้เปิดเมนูนี้
 * (หน้า "สิทธิ์การมองเห็น") guard ปฏิเสธ 403 แม้มี permission ตามตาราง RBAC
 */
export const RequireModule = (moduleKey: string) => SetMetadata(MODULE_KEY, moduleKey);

@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new ApiException(ErrorCode.UNAUTHENTICATED);
    let adminId: string;
    try {
      const { payload } = await jwtVerify(header.slice(7), secret(), { audience: 'admin' });
      if (!payload.sub) throw new ApiException(ErrorCode.UNAUTHENTICATED);
      adminId = payload.sub;
    } catch (err) {
      if (err instanceof errors.JWTExpired) throw new ApiException(ErrorCode.TOKEN_EXPIRED);
      throw new ApiException(ErrorCode.UNAUTHENTICATED);
    }
    const admin = await this.prisma.db.adminUser.findFirst({
      where: { id: adminId, isActive: true },
      select: {
        id: true,
        name: true,
        email: true,
        roles: true,
        teams: {
          orderBy: { team: { name: 'asc' } },
          select: {
            team: { select: { id: true, name: true, modules: { select: { moduleKey: true } } } },
          },
        },
      },
    });
    if (!admin) throw new ApiException(ErrorCode.UNAUTHENTICATED);
    const roles = admin.roles.filter(isAdminRole);
    const needed = this.reflector.getAllAndOverride<Permission | undefined>(PERMISSION_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (needed && !can(roles, needed)) throw new ApiException(ErrorCode.FORBIDDEN);
    // ทีม/เมนูของทีมอ่านจาก DB ทุก request เหมือน role — Super Admin แก้แล้วมีผลทันที
    const teams = admin.teams.map((t) => t.team);
    const hiddenModules = hiddenModulesFor(
      roles,
      teams.flatMap((t) => t.modules.map((m) => m.moduleKey)),
    );
    const module = this.reflector.getAllAndOverride<string | undefined>(MODULE_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (module && hiddenModules.includes(module)) throw new ApiException(ErrorCode.FORBIDDEN);
    req.admin = {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      roles,
      teams: teams.map(({ id, name }) => ({ id, name })),
      hiddenModules,
    };
    return true;
  }
}

export const CurrentAdmin = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthAdmin => {
  const admin = ctx.switchToHttp().getRequest<AuthedRequest>().admin;
  if (!admin) throw new ApiException(ErrorCode.UNAUTHENTICATED);
  return admin;
});

/**
 * ตรวจขอบเขตสิทธิ์แบบจำกัดใน endpoint (ต่อจาก @RequirePermission ที่ตรวจแค่ "มี/ไม่มี")
 * เช่น Support มี resale แบบ DISPUTES_ONLY → endpoint รายการฝากขายต้องปฏิเสธ: requireAccess(admin, 'resale', { deny: ['DISPUTES_ONLY'] })
 * คืนค่า Access ให้ใช้กรองข้อมูลต่อ (เช่น ASSIGNED_ONLY → where assignedAgentId = admin.id)
 */
export function requireAccess(
  admin: AuthAdmin,
  permission: Permission,
  opts: { deny?: AccessScope[] } = {},
): Access {
  const access = accessOf(admin.roles, permission);
  if (access.level === 'none') throw new ApiException(ErrorCode.FORBIDDEN);
  if (access.level === 'limited' && opts.deny?.includes(access.scope))
    throw new ApiException(ErrorCode.FORBIDDEN);
  return access;
}
