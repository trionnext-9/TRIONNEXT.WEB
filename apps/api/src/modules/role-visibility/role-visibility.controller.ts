import { Body, Controller, Delete, Get, Param, Post, Put, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { type Tx, withTransaction } from '@trionnext/db';
import {
  CreateAdminTeamSchema,
  ErrorCode,
  hiddenModulesFor,
  MODULES,
  ROLE_INFO,
  teamModules,
  UpdateAdminTeamSchema,
} from '@trionnext/shared';
import { type Request } from 'express';
import { createZodDto } from 'nestjs-zod';

import { ApiException } from '../../common/api-exception';
import { AuditService } from '../../common/audit';
import {
  AdminAuthGuard,
  type AuthAdmin,
  CurrentAdmin,
  RequireModule,
  RequirePermission,
} from '../../common/auth';
import { PrismaService } from '../../infra/prisma.service';

class CreateAdminTeamDto extends createZodDto(CreateAdminTeamSchema) {}
class UpdateAdminTeamDto extends createZodDto(UpdateAdminTeamSchema) {}

const teamSelect = {
  id: true,
  name: true,
  description: true,
  updatedAt: true,
  modules: { select: { moduleKey: true }, orderBy: { moduleKey: 'asc' } },
  members: { select: { adminId: true }, orderBy: { adminId: 'asc' } },
} as const;

/** ภาพทีมสำหรับ audit log (before/after) — เรียงแล้ว เทียบกันได้ */
const snapshot = (t: {
  name: string;
  description: string | null;
  modules: { moduleKey: string }[];
  members: { adminId: string }[];
}) => ({
  name: t.name,
  description: t.description,
  modules: t.modules.map((m) => m.moduleKey).sort(),
  adminIds: t.members.map((m) => m.adminId).sort(),
});

/**
 * สิทธิ์การมองเห็นแบบทีม (SUPER_ADMIN เท่านั้น — ผู้ใช้ขอ 2026-10-24)
 * ทีม (เช่น CRM, ACC) = ชุดเมนูที่เห็น + สมาชิก (บัญชี ADMIN); ADMIN เห็นเมนูของทุกทีมที่อยู่รวมกัน, ไม่มีทีม = ไม่เห็นเมนู
 * AdminAuthGuard อ่านทีมจาก DB ทุก request — แก้แล้วมีผลทันที; ทุกการแก้ลง Audit log ใน transaction เดียวกัน
 */
@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(AdminAuthGuard)
@Controller('admin/role-visibility')
export class RoleVisibilityController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @RequireModule('role-visibility')
  @RequirePermission('adminsSettings')
  async list() {
    const [teams, admins, changes] = await Promise.all([
      this.prisma.db.adminTeam.findMany({ orderBy: { createdAt: 'asc' }, select: teamSelect }),
      this.prisma.db.adminUser.findMany({
        where: { isActive: true },
        orderBy: { createdAt: 'asc' },
        select: { id: true, name: true, email: true, roles: true },
      }),
      // แก้ล่าสุดของแต่ละทีมจาก audit log
      this.prisma.db.auditLog.findMany({
        where: { action: { startsWith: 'rbac.team.' }, entityType: 'AdminTeam' },
        orderBy: { createdAt: 'desc' },
        distinct: ['entityId'],
        select: { entityId: true, createdAt: true, admin: { select: { name: true } } },
      }),
    ]);
    const supers = admins.filter((a) => a.roles.includes('SUPER_ADMIN'));
    const staff = admins.filter(
      (a) => a.roles.includes('ADMIN') && !a.roles.includes('SUPER_ADMIN'),
    );
    return {
      superAdmin: {
        label: ROLE_INFO.SUPER_ADMIN.label,
        summary: ROLE_INFO.SUPER_ADMIN.summary,
        members: supers.length,
        modules: MODULES.length,
      },
      /** เมนูที่ทีมเปิดได้ (ตาราง RBAC ของ ADMIN) */
      modules: teamModules().map((m) => ({
        key: m.key,
        label: m.label,
        desc: m.desc,
        group: m.group,
      })),
      teams: teams.map((t) => {
        const latest = changes.find((c) => c.entityId === t.id);
        return {
          id: t.id,
          name: t.name,
          description: t.description,
          modules: t.modules.map((m) => m.moduleKey),
          adminIds: t.members.map((m) => m.adminId),
          lastChange: latest
            ? { at: latest.createdAt.toISOString(), by: latest.admin?.name ?? null }
            : null,
        };
      }),
      /** บัญชี ADMIN ที่ใช้งานอยู่ + เมนูที่เห็นจริง (รวมทุกทีมที่อยู่) — ไว้ตรวจว่าใครเห็นอะไร */
      admins: staff.map((a) => {
        const mine = teams.filter((t) => t.members.some((m) => m.adminId === a.id));
        const hidden = hiddenModulesFor(
          ['ADMIN'],
          mine.flatMap((t) => t.modules.map((m) => m.moduleKey)),
        );
        return {
          id: a.id,
          name: a.name,
          email: a.email,
          teamIds: mine.map((t) => t.id),
          visible: teamModules()
            .filter((m) => !hidden.includes(m.key))
            .map((m) => m.key),
        };
      }),
    };
  }

  @Post('teams')
  @RequireModule('role-visibility')
  @RequirePermission('adminsSettings')
  async create(
    @CurrentAdmin() admin: AuthAdmin,
    @Body() body: CreateAdminTeamDto,
    @Req() req: Request,
  ) {
    await withTransaction(async (tx) => {
      await this.assertNameFree(tx, body.name);
      const team = await tx.adminTeam.create({
        data: { name: body.name, description: body.description || null },
        select: teamSelect,
      });
      await this.audit.record(tx, admin, req, {
        action: 'rbac.team.create',
        entityType: 'AdminTeam',
        entityId: team.id,
        after: snapshot(team),
      });
    });
    return this.list();
  }

  @Put('teams/:id')
  @RequireModule('role-visibility')
  @RequirePermission('adminsSettings')
  async update(
    @CurrentAdmin() admin: AuthAdmin,
    @Param('id') id: string,
    @Body() body: UpdateAdminTeamDto,
    @Req() req: Request,
  ) {
    const allowed = new Set(teamModules().map((m) => m.key));
    const modules = [...new Set(body.modules)];
    if (modules.some((k) => !allowed.has(k))) throw new ApiException(ErrorCode.VALIDATION_FAILED);
    const adminIds = [...new Set(body.adminIds)];

    await withTransaction(async (tx) => {
      const before = await tx.adminTeam.findUnique({ where: { id }, select: teamSelect });
      if (!before) throw new ApiException(ErrorCode.NOT_FOUND);
      // สมาชิกต้องเป็นบัญชี ADMIN ที่ใช้งานอยู่
      const members = await tx.adminUser.count({
        where: { id: { in: adminIds }, isActive: true, roles: { has: 'ADMIN' } },
      });
      if (members !== adminIds.length) throw new ApiException(ErrorCode.VALIDATION_FAILED);
      if (body.name !== before.name) await this.assertNameFree(tx, body.name, id);

      await tx.adminTeam.update({
        where: { id },
        data: { name: body.name, description: body.description || null },
      });
      await tx.adminTeamModule.deleteMany({ where: { teamId: id } });
      if (modules.length)
        await tx.adminTeamModule.createMany({
          data: modules.map((moduleKey) => ({ teamId: id, moduleKey })),
        });
      await tx.adminTeamMember.deleteMany({ where: { teamId: id } });
      if (adminIds.length)
        await tx.adminTeamMember.createMany({
          data: adminIds.map((adminId) => ({ teamId: id, adminId })),
        });
      const after = await tx.adminTeam.findUniqueOrThrow({ where: { id }, select: teamSelect });
      if (JSON.stringify(snapshot(before)) !== JSON.stringify(snapshot(after)))
        await this.audit.record(tx, admin, req, {
          action: 'rbac.team.update',
          entityType: 'AdminTeam',
          entityId: id,
          before: snapshot(before),
          after: snapshot(after),
        });
    });
    return this.list();
  }

  @Delete('teams/:id')
  @RequireModule('role-visibility')
  @RequirePermission('adminsSettings')
  async remove(@CurrentAdmin() admin: AuthAdmin, @Param('id') id: string, @Req() req: Request) {
    await withTransaction(async (tx) => {
      const before = await tx.adminTeam.findUnique({ where: { id }, select: teamSelect });
      if (!before) throw new ApiException(ErrorCode.NOT_FOUND);
      // เมนู/สมาชิกของทีมลบตาม (ON DELETE CASCADE) — สมาชิกที่ไม่มีทีมอื่นจะไม่เห็นเมนูหลังบ้าน
      await tx.adminTeam.delete({ where: { id } });
      await this.audit.record(tx, admin, req, {
        action: 'rbac.team.delete',
        entityType: 'AdminTeam',
        entityId: id,
        before: snapshot(before),
      });
    });
    return this.list();
  }

  /** ชื่อทีมห้ามซ้ำ (ไม่สนตัวพิมพ์เล็ก-ใหญ่) — unique index ใน DB เป็นด่านสุดท้ายแบบตรงตัว */
  private async assertNameFree(tx: Tx, name: string, exceptId?: string) {
    const taken = await tx.adminTeam.findFirst({
      where: {
        name: { equals: name, mode: 'insensitive' },
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
      select: { id: true },
    });
    if (taken) throw new ApiException(ErrorCode.TEAM_NAME_TAKEN);
  }
}
