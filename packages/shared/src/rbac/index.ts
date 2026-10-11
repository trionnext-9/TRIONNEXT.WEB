/**
 * RBAC หลังบ้าน — แหล่งความจริงเดียวของสิทธิ์ ถอดจากตาราง docs/06-security-nfr.md §4
 * ใช้ร่วมกันทั้ง API (guard) และ admin (ซ่อน/แสดงเมนู) — UI ซ่อนเมนูอย่างเดียวไม่พอ ต้องเช็คที่ server ทุก endpoint
 */

export const ADMIN_ROLES = [
  'SUPER_ADMIN',
  'OPS',
  'AGENT',
  'FINANCE',
  'CONTENT',
  'SUPPORT',
] as const;
export type AdminRoleName = (typeof ADMIN_ROLES)[number];

/** ขอบเขตเมื่อได้สิทธิ์แบบจำกัด (ข้อความแสดงผลอยู่ฝั่ง UI) */
export type AccessScope =
  | 'OWN_WORK' // เฉพาะงานของตัวเอง
  | 'ASSIGNED_ONLY' // เฉพาะคำขอที่ได้รับมอบหมาย
  | 'VIEW_ONLY' // ดูได้อย่างเดียว
  | 'VIEW_MESSAGE' // ดู + ตอบข้อความ (ไม่เสนอราคา)
  | 'NO_SUSPEND' // ดูได้ ระงับบัญชีไม่ได้
  | 'NO_CAPACITY_CANCEL' // ไม่รวม capacity / ยกเลิกงาน
  | 'NO_SECRET_READ' // สร้าง/แก้ได้ แต่อ่าน secret ไม่ได้
  | 'VIA_CONSOLE' // ใช้ผ่าน Agent console เท่านั้น
  | 'CATALOG_ONLY' // เฉพาะแคตตาล็อก
  | 'DISPUTES_ONLY' // เฉพาะข้อพิพาท
  | 'COUPONS_ONLY' // เฉพาะคูปอง
  | 'OPS_REPORTS' // เฉพาะรายงานฝั่งปฏิบัติการ
  | 'READ_ONLY'; // อ่านอย่างเดียว

export type Access =
  { level: 'full' } | { level: 'limited'; scope: AccessScope } | { level: 'none' };

export const PERMISSIONS = [
  'dashboard',
  'users',
  'kyc',
  'listings',
  'requests',
  'planner',
  'agentConsole',
  'resultReview',
  'bookingAccounts',
  'deliveries',
  'tickets',
  'rentals',
  'resale',
  'orders',
  'refundCreate',
  'refundApprove',
  'finance',
  'content',
  'reports',
  'adminsSettings',
  'auditLog',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const full: Access = { level: 'full' };
const lim = (scope: AccessScope): Access => ({ level: 'limited', scope });

type StaffRole = Exclude<AdminRoleName, 'SUPER_ADMIN'>;

/** ตารางสิทธิ์ (ช่องที่ไม่ระบุ = ไม่มีสิทธิ์) — SUPER_ADMIN ได้ทุกอย่าง จึงไม่อยู่ในตาราง */
const MATRIX: Record<Permission, Partial<Record<StaffRole, Access>>> = {
  dashboard: { OPS: full, AGENT: lim('OWN_WORK'), FINANCE: full, CONTENT: full, SUPPORT: full },
  users: { OPS: full, FINANCE: lim('NO_SUSPEND'), SUPPORT: lim('NO_SUSPEND') },
  kyc: { OPS: full },
  listings: { OPS: full, CONTENT: lim('NO_CAPACITY_CANCEL') },
  requests: {
    OPS: full,
    AGENT: lim('ASSIGNED_ONLY'),
    FINANCE: lim('VIEW_ONLY'),
    SUPPORT: lim('VIEW_MESSAGE'),
  },
  planner: { OPS: full },
  agentConsole: { AGENT: lim('ASSIGNED_ONLY') },
  resultReview: { OPS: full },
  bookingAccounts: { OPS: lim('NO_SECRET_READ'), AGENT: lim('VIA_CONSOLE') },
  deliveries: { OPS: full, AGENT: full, SUPPORT: lim('VIEW_ONLY') },
  tickets: { OPS: full, SUPPORT: lim('VIEW_ONLY') },
  rentals: { OPS: full, CONTENT: lim('CATALOG_ONLY') },
  resale: { OPS: full, SUPPORT: lim('DISPUTES_ONLY') },
  orders: { OPS: full, FINANCE: full, SUPPORT: full },
  refundCreate: { OPS: full, FINANCE: full, SUPPORT: full },
  refundApprove: { FINANCE: full },
  finance: { FINANCE: full },
  content: { OPS: lim('COUPONS_ONLY'), CONTENT: full },
  reports: { OPS: lim('OPS_REPORTS'), FINANCE: full },
  adminsSettings: {},
  auditLog: { FINANCE: lim('READ_ONLY') },
};

const RANK = { none: 0, limited: 1, full: 2 } as const;

/** สิทธิ์ของ role เดียว */
export function roleAccess(role: AdminRoleName, permission: Permission): Access {
  if (role === 'SUPER_ADMIN') return full;
  return MATRIX[permission][role] ?? { level: 'none' };
}

/** สิทธิ์รวมของผู้ใช้ที่มีหลาย role — เลือกระดับสูงสุด */
export function accessOf(roles: readonly AdminRoleName[], permission: Permission): Access {
  let best: Access = { level: 'none' };
  for (const r of roles) {
    const a = roleAccess(r, permission);
    if (RANK[a.level] > RANK[best.level]) best = a;
  }
  return best;
}

export function can(roles: readonly AdminRoleName[], permission: Permission): boolean {
  return accessOf(roles, permission).level !== 'none';
}

export function isAdminRole(v: string): v is AdminRoleName {
  return (ADMIN_ROLES as readonly string[]).includes(v);
}
