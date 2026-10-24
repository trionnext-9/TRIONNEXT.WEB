import { Injectable } from '@nestjs/common';
import { type Prisma, type Tx } from '@trionnext/db';
import { type Request } from 'express';

import { type AuthAdmin } from './auth';

export interface AuditEntry {
  action: string; // e.g. rbac.visibility.update
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
}

/**
 * Audit log ของ admin mutation (CLAUDE.md: ทุก Admin mutation เรียก AuditService.record())
 * เขียนใน transaction เดียวกับการเปลี่ยนข้อมูล — ข้อมูลเปลี่ยนแต่ไม่มี log ไม่ได้; ตาราง audit_logs append-only
 */
@Injectable()
export class AuditService {
  async record(tx: Tx, admin: AuthAdmin, req: Request, entry: AuditEntry): Promise<void> {
    await tx.auditLog.create({
      data: {
        actorType: 'ADMIN',
        adminId: admin.id,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        before: (entry.before ?? undefined) as Prisma.InputJsonValue | undefined,
        after: (entry.after ?? undefined) as Prisma.InputJsonValue | undefined,
        ip: req.ip ?? null,
        userAgent: req.headers['user-agent']?.slice(0, 500) ?? null,
      },
    });
  }
}
