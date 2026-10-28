import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { type BookingRequestStatus } from '@trionnext/db';
import { accessOf, MODULES, moduleAccess } from '@trionnext/shared';

import {
  AdminAuthGuard,
  type AuthAdmin,
  CurrentAdmin,
  RequireModule,
  RequirePermission,
} from '../../common/auth';
import { PrismaService } from '../../infra/prisma.service';

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(AdminAuthGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly prisma: PrismaService) {}

  /** ข้อมูลทีมงานที่ล็อกอิน + role + เมนูที่ Super Admin ปิดไว้ (hiddenModules) — สิทธิ์แต่ละเมนูคำนวณจากตาราง RBAC ใน @trionnext/shared */
  @Get('me')
  me(@CurrentAdmin() admin: AuthAdmin) {
    return admin;
  }

  /**
   * จำนวนงานค้างต่อเมนู (ตัวเลขสีแดงบนแถบเมนู — ผู้ใช้ขอ 2026-10-28) เฉพาะเมนูที่คนนี้เห็น
   * นิยาม "ค้าง" = งานที่ทีมงานต้องลงมือ ตรงกับตัวกรองเริ่มต้น/การ์ดสถิติของหน้านั้น
   */
  @Get('nav-counts')
  async navCounts(@CurrentAdmin() admin: AuthAdmin) {
    const visible = new Set(
      MODULES.filter((m) => moduleAccess(admin.roles, m, admin.hiddenModules).level !== 'none').map(
        (m) => m.key,
      ),
    );
    const db = this.prisma.db;
    // Agent Console / คำขอแบบจำกัด = นับเฉพาะคำขอที่ได้รับมอบหมาย (เหมือนหน้านั้น)
    const mine = (permission: 'agentConsole' | 'requests') => {
      const a = accessOf(admin.roles, permission);
      return a.level === 'limited' && (permission === 'agentConsole' || a.scope === 'ASSIGNED_ONLY');
    };
    const requests = (status: BookingRequestStatus[], assignedOnly: boolean) =>
      db.bookingRequest.count({
        where: {
          status: { in: status },
          ...(assignedOnly ? { assignedAgentId: admin.id } : {}),
        },
      });
    const queries: Record<string, () => Promise<number>> = {
      // คำขอใหม่: Custom รอเสนอราคา + ชำระแล้วรอมอบหมาย
      requests: () => requests(['QUOTE_PENDING', 'CONFIRMED'], mine('requests')),
      // งานที่ต้องกด: มอบหมายแล้ว + กำลังกด
      'agent-console': () =>
        db.bookingRequest.count({
          where: {
            status: { in: ['ASSIGNED', 'IN_PROGRESS'] },
            assignedAgentId: mine('agentConsole') ? admin.id : { not: null },
          },
        }),
      'result-review': () => db.bookingAttempt.count({ where: { reviewStatus: 'PENDING' } }),
      deliveries: () => requests(['SECURED'], false),
      kyc: () => db.kycSubmission.count({ where: { status: 'PENDING' } }),
      // คืนแล้วรอตรวจสภาพ + เลยกำหนดคืน
      'rental-bookings': () =>
        db.rentalBooking.count({ where: { status: { in: ['RETURNED', 'OVERDUE'] } } }),
      'resale-review': () => db.resaleListing.count({ where: { status: 'PENDING_REVIEW' } }),
      disputes: () => db.dispute.count({ where: { status: { in: ['OPEN', 'UNDER_REVIEW'] } } }),
      refunds: () => db.refund.count({ where: { status: 'REQUESTED' } }),
      payouts: () => db.payoutRequest.count({ where: { status: 'REQUESTED' } }),
      adjustments: () => db.walletAdjustment.count({ where: { status: 'REQUESTED' } }),
    };
    const entries = await Promise.all(
      Object.entries(queries)
        .filter(([key]) => visible.has(key))
        .map(async ([key, q]) => [key, await q()] as const),
    );
    return { counts: Object.fromEntries(entries) as Record<string, number> };
  }

  /** ตัวอย่าง endpoint ที่บังคับสิทธิ์ที่ server: เฉพาะ SUPER_ADMIN (Admins & Settings) */
  @Get('settings')
  @RequireModule('settings')
  @RequirePermission('adminsSettings')
  settings() {
    return { ok: true };
  }
}
