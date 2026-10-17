import { createHash } from 'node:crypto';

import {
  type CallHandler,
  type ExecutionContext,
  Inject,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import { type Clock, ErrorCode } from '@trionnext/shared';
import { type Request } from 'express';
import { from, mergeMap, type Observable, of } from 'rxjs';

import { PrismaService } from '../infra/prisma.service';

import { ApiException } from './api-exception';
import { type AuthUser } from './auth';
import { CLOCK } from './clock';

const TTL_MS = 24 * 60 * 60 * 1000;
const KEY_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;

/** อ่าน header `Idempotency-Key` (ตรวจรูปแบบแล้ว) — service ใช้ผูกกับแถวที่สร้าง เช่น `Order.idempotencyKey` */
export function idempotencyKeyOf(req: Request): string {
  const header = req.headers['idempotency-key'];
  if (typeof header !== 'string' || !KEY_PATTERN.test(header)) {
    throw new ApiException(ErrorCode.VALIDATION_FAILED, 'ต้องส่ง header Idempotency-Key (8–128 ตัวอักษร A-Z a-z 0-9 _ -)');
  }
  return header;
}

const hashBody = (body: unknown) => createHash('sha256').update(JSON.stringify(body ?? null)).digest('hex');

/**
 * Idempotency (docs/04 §Idempotency, CLAUDE.md §2): เก็บ `(userId, route, Idempotency-Key)` → response 24 ชม.
 * คีย์เดิม + body เดิม → ส่ง response เดิม · คีย์เดิม + body ต่าง → 409 IDEMPOTENCY_CONFLICT
 * เก็บเฉพาะ response ที่สำเร็จ (error ให้ลองใหม่ได้) — ใช้คู่กับ AuthGuard (guard รันก่อน interceptor)
 * กันยิงพร้อมกันด้วยคีย์เดียวกัน: service ต้องผูกคีย์กับแถวที่สร้าง (unique) แล้วคืนแถวเดิมเมื่อชน
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async intercept(ctx: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const header = idempotencyKeyOf(req);
    const key = `${req.user?.id ?? 'anon'}:${req.method} ${req.path}:${header}`;
    const requestHash = hashBody(req.body);

    const existing = await this.prisma.db.idempotencyRecord.findUnique({ where: { key } });
    if (existing && existing.expiresAt > this.clock.now()) {
      if (existing.requestHash !== requestHash) throw new ApiException(ErrorCode.IDEMPOTENCY_CONFLICT);
      return of(existing.responseBody);
    }

    return next.handle().pipe(
      mergeMap((body) =>
        from(
          (async () => {
            const record = {
              requestHash,
              responseCode: ctx.switchToHttp().getResponse<{ statusCode: number }>().statusCode,
              responseBody: (body ?? null) as object,
              expiresAt: new Date(this.clock.now().getTime() + TTL_MS),
            };
            await this.prisma.db.idempotencyRecord.upsert({
              where: { key },
              create: { key, ...record },
              update: record,
            });
            return body;
          })(),
        ),
      ),
    );
  }
}
