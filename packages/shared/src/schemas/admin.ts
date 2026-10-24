import { z } from 'zod';

/** ชื่อ/คำอธิบายทีม (หน้า "สิทธิ์การมองเห็น", SUPER_ADMIN เท่านั้น) */
export const CreateAdminTeamSchema = z.object({
  name: z.string().trim().min(1).max(40),
  description: z.string().trim().max(200).optional(),
});
export type CreateAdminTeamInput = z.infer<typeof CreateAdminTeamSchema>;

/**
 * บันทึกทีมทั้งชุด: ชื่อ คำอธิบาย เมนูที่ทีมเห็น และสมาชิก (บัญชี ADMIN)
 * modules = key ของเมนู (MODULES) — server ตรวจซ้ำว่าเป็นเมนูที่ ADMIN มีสิทธิ์ตามตาราง RBAC
 */
export const UpdateAdminTeamSchema = CreateAdminTeamSchema.extend({
  modules: z.array(z.string().trim().min(1).max(64)).max(100),
  adminIds: z.array(z.string().trim().min(1).max(64)).max(500),
});
export type UpdateAdminTeamInput = z.infer<typeof UpdateAdminTeamSchema>;
