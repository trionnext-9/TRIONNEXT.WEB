import { type AdminRoleName, ROLE_INFO as BASE_ROLE_INFO } from '@trionnext/shared';

/** เมนูและข้อความ RBAC อยู่ใน @trionnext/shared (ใช้ร่วมกับหน้าเว็บ) — ที่นี่เพิ่มแค่สีป้าย role */
export {
  type AdminModule,
  groupsOf,
  MODULES,
  moduleAccess,
  moduleAccessForRole,
  rolesFor,
  SCOPE_LABEL,
} from '@trionnext/shared';

/** สีป้าย role (class ของ Tailwind ต้องอยู่ในแอปเพื่อให้ถูกสแกน) */
const ROLE_TONE: Record<AdminRoleName, string> = {
  // ชุดสีระบบเท่านั้น: Navy / Blue / Red / White + สีอ่อนของ Blue/Red — แยก role ด้วยสีเต็ม/สีอ่อน/ขอบ
  SUPER_ADMIN: 'bg-navy text-white ring-1 ring-white/40',
  OPS: 'bg-primary text-white',
  AGENT: 'bg-marquee text-navy',
  FINANCE: 'bg-primary-soft text-navy',
  CONTENT: 'bg-marquee-soft text-navy',
  SUPPORT: 'bg-white text-primary ring-1 ring-primary',
};

export const ROLE_INFO = Object.fromEntries(
  Object.entries(BASE_ROLE_INFO).map(([r, info]) => [
    r,
    { ...info, tone: ROLE_TONE[r as AdminRoleName] },
  ]),
) as Record<AdminRoleName, { label: string; summary: string; tone: string }>;
