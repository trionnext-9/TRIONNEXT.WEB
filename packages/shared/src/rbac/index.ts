/**
 * RBAC หลังบ้าน — แหล่งความจริงเดียวของสิทธิ์ ถอดจากตาราง docs/06-security-nfr.md §4
 * ใช้ร่วมกันทั้ง API (guard) และ admin (ซ่อน/แสดงเมนู) — UI ซ่อนเมนูอย่างเดียวไม่พอ ต้องเช็คที่ server ทุก endpoint
 * 2 role (ผู้ใช้ขอ 2026-10-24 รวม OPS/Agent/Finance/Content/Support เป็น ADMIN): ตารางนี้คือเพดานสิทธิ์ของ ADMIN
 * แล้ว ADMIN แต่ละคนเห็นเฉพาะเมนูที่ "ทีม" ของตัวเองเปิดให้ (หน้า "สิทธิ์การมองเห็น" ของ SUPER_ADMIN,
 * ตาราง admin_teams / admin_team_modules / admin_team_members — ตรวจที่ server เช่นกัน)
 */

export const ADMIN_ROLES = ['SUPER_ADMIN', 'ADMIN'] as const;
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

/**
 * ตารางสิทธิ์ (ช่องที่ไม่ระบุ = ไม่มีสิทธิ์) — SUPER_ADMIN ได้ทุกอย่าง จึงไม่อยู่ในตาราง
 * ADMIN = สิทธิ์สูงสุดที่ OPS/Agent/Finance/Content/Support เดิมมีรวมกัน (ผู้ใช้เลือก 2026-10-24) ยกเว้นทีมงาน & ตั้งค่า
 * ขอบเขตแบบจำกัดที่เหลือ: Agent Console เฉพาะงานที่ได้รับมอบหมาย, บัญชีที่ใช้กดอ่านรหัสไม่ได้, Audit log อ่านอย่างเดียว
 * Maker–Checker ยังบังคับระดับคน (ผู้ทำ ≠ ผู้อนุมัติ) ที่ service layer ไม่ได้อาศัย role
 */
const MATRIX: Record<Permission, Partial<Record<StaffRole, Access>>> = {
  dashboard: { ADMIN: full },
  users: { ADMIN: full },
  kyc: { ADMIN: full },
  listings: { ADMIN: full },
  requests: { ADMIN: full },
  planner: { ADMIN: full },
  agentConsole: { ADMIN: lim('ASSIGNED_ONLY') },
  resultReview: { ADMIN: full },
  bookingAccounts: { ADMIN: lim('NO_SECRET_READ') },
  deliveries: { ADMIN: full },
  tickets: { ADMIN: full },
  rentals: { ADMIN: full },
  resale: { ADMIN: full },
  orders: { ADMIN: full },
  refundCreate: { ADMIN: full },
  refundApprove: { ADMIN: full },
  finance: { ADMIN: full },
  content: { ADMIN: full },
  reports: { ADMIN: full },
  adminsSettings: {},
  auditLog: { ADMIN: lim('READ_ONLY') },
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
