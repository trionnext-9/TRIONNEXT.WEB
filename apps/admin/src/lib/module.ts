import { type AdminRoleName } from '@trionnext/shared';

import { type AdminModule, MODULES, moduleAccess } from './rbac-ui';
import { type Admin, requireAdmin } from './session';

export interface ModuleContext {
  admin: Admin;
  module: AdminModule;
  level: 'full' | 'limited' | 'none';
  notes: string[];
  roles: AdminRoleName[];
  /** ทีมของคนนี้ไม่ได้เปิดเมนูนี้ (ไม่ใช่ไม่มีสิทธิ์ตามตาราง RBAC) */
  hidden: boolean;
}

/**
 * ใช้ต้นหน้าเมนูหลังบ้านทุกหน้า: ล็อกอิน + สิทธิ์ของเมนู (ตาราง RBAC เดียวกับ API)
 * หน้า render <Forbidden> เองเมื่อ level = 'none' — API ตรวจสิทธิ์ซ้ำทุก endpoint อยู่แล้ว
 */
export async function moduleContext(key: string): Promise<ModuleContext> {
  const module = MODULES.find((m) => m.key === key);
  if (!module) throw new Error(`unknown admin module: ${key}`);
  const admin = await requireAdmin();
  const { level, notes } = moduleAccess(admin.roles, module, admin.hiddenModules);
  const hidden = admin.hiddenModules.includes(module.key);
  return { admin, module, level, notes, roles: admin.roles, hidden };
}
