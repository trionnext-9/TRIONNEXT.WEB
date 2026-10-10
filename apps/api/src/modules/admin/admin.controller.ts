import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { AdminAuthGuard, type AuthAdmin, CurrentAdmin, RequirePermission } from '../../common/auth';

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(AdminAuthGuard)
@Controller('admin')
export class AdminController {
  /** ข้อมูลทีมงานที่ล็อกอิน + role — สิทธิ์แต่ละเมนูคำนวณจากตาราง RBAC ใน @trionnext/shared */
  @Get('me')
  me(@CurrentAdmin() admin: AuthAdmin) {
    return admin;
  }

  /** ตัวอย่าง endpoint ที่บังคับสิทธิ์ที่ server: เฉพาะ SUPER_ADMIN (Admins & Settings) */
  @Get('settings')
  @RequirePermission('adminsSettings')
  settings() {
    return { ok: true };
  }
}
