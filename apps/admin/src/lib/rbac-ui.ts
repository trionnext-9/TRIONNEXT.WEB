import {
  type Access,
  type AccessScope,
  type AdminRoleName,
  accessOf,
  type Permission,
  roleAccess,
} from '@trionnext/shared';

/** ข้อความแสดงผลของ RBAC (ตารางสิทธิ์จริงอยู่ใน @trionnext/shared) */

export const ROLE_INFO: Record<AdminRoleName, { label: string; summary: string; tone: string }> = {
  SUPER_ADMIN: {
    label: 'Super Admin',
    summary: 'ทุกสิทธิ์ รวมจัดการทีมงานและตั้งค่าระบบ — ยกเว้นอนุมัติงานที่ตัวเองสร้าง',
    tone: 'bg-[#0b1f4f] text-white',
  },
  OPS: {
    label: 'OPS',
    summary: 'ดูแลงานปฏิบัติการ: ตรวจ KYC, ลงงาน, มอบหมายคำขอ, ตรวจผลการกดบัตร, เช่ากล้อง, ฝากขาย',
    tone: 'bg-primary text-primary-ink',
  },
  AGENT: {
    label: 'Agent',
    summary: 'ทีมงานกดบัตร: ทำเฉพาะคำขอที่ได้รับมอบหมาย ผ่าน Agent Console',
    tone: 'bg-[#7c3aed] text-white',
  },
  FINANCE: {
    label: 'Finance',
    summary: 'การเงิน: อนุมัติคืนเงิน, จ่ายเงินผู้ขาย, ปรับยอด, กระทบยอด, รายงาน, Audit log',
    tone: 'bg-[#047857] text-white',
  },
  CONTENT: {
    label: 'Content',
    summary: 'เนื้อหา: ลงงาน (ไม่รวมจำนวนรับ/ยกเลิก), แคตตาล็อกกล้อง, คูปอง, Banner, FAQ',
    tone: 'bg-[#b45309] text-white',
  },
  SUPPORT: {
    label: 'Support',
    summary: 'ดูแลลูกค้า: ดูคำขอและออเดอร์, ตอบข้อความ, สร้างคำขอคืนเงิน, ข้อพิพาท',
    tone: 'bg-[#be123c] text-white',
  },
};

export const SCOPE_LABEL: Record<AccessScope, string> = {
  OWN_WORK: 'เฉพาะงานของตัวเอง',
  ASSIGNED_ONLY: 'เฉพาะคำขอที่ได้รับมอบหมาย',
  VIEW_ONLY: 'ดูอย่างเดียว',
  VIEW_MESSAGE: 'ดู + ตอบข้อความ (เสนอราคาไม่ได้)',
  NO_SUSPEND: 'ดูได้ ระงับบัญชีไม่ได้',
  NO_CAPACITY_CANCEL: 'ไม่รวมจำนวนรับและการยกเลิกงาน',
  NO_SECRET_READ: 'สร้าง/แก้ได้ แต่อ่านรหัสบัญชีไม่ได้',
  VIA_CONSOLE: 'ใช้ผ่าน Agent Console เท่านั้น',
  CATALOG_ONLY: 'เฉพาะแคตตาล็อก',
  DISPUTES_ONLY: 'เฉพาะข้อพิพาท',
  COUPONS_ONLY: 'เฉพาะคูปอง',
  OPS_REPORTS: 'เฉพาะรายงานปฏิบัติการ',
  READ_ONLY: 'อ่านอย่างเดียว',
};

export interface AdminModule {
  key: string;
  label: string;
  desc: string;
  group: string;
  /** เห็นเมนูถ้ามีสิทธิ์อย่างน้อยหนึ่งข้อ */
  perms: Permission[];
  prompt: string;
}

export const MODULES: AdminModule[] = [
  {
    key: 'requests',
    label: 'คำขอฝากกด',
    desc: 'ดูคำขอ เงื่อนไข 1–4 ตอบข้อความ เสนอทางเลือก',
    group: 'งานกดบัตร',
    perms: ['requests'],
    prompt: '06, 08',
  },
  {
    key: 'planner',
    label: 'On-sale Planner',
    desc: 'มอบหมายคำขอให้ Agent และเลือกบัญชีที่ใช้กด',
    group: 'งานกดบัตร',
    perms: ['planner'],
    prompt: '08',
  },
  {
    key: 'agent-console',
    label: 'Agent Console',
    desc: 'หน้าทำงานวันเปิดขาย: เปิด credential, บันทึกผล',
    group: 'งานกดบัตร',
    perms: ['agentConsole'],
    prompt: '08',
  },
  {
    key: 'result-review',
    label: 'ตรวจผลการกดบัตร',
    desc: 'Supervisor ตรวจผลก่อนตัด escrow (ผู้ทำ ≠ ผู้ตรวจ)',
    group: 'งานกดบัตร',
    perms: ['resultReview'],
    prompt: '08',
  },
  {
    key: 'booking-accounts',
    label: 'บัญชีที่ใช้กด',
    desc: 'บัญชีแพลตฟอร์มของบริษัท เก็บใน Vault',
    group: 'งานกดบัตร',
    perms: ['bookingAccounts'],
    prompt: '06, 08',
  },
  {
    key: 'deliveries',
    label: 'ส่งมอบบัตร',
    desc: 'ติดตามการโอน/ส่งบัตรให้ลูกค้า',
    group: 'งานกดบัตร',
    perms: ['deliveries'],
    prompt: '08',
  },
  {
    key: 'listings',
    label: 'งานและแพลตฟอร์ม',
    desc: 'ลงงาน รอบ โซน ราคา จำนวนรับ เวลาปิดรับ',
    group: 'งานกดบัตร',
    perms: ['listings'],
    prompt: '04',
  },
  {
    key: 'users',
    label: 'ผู้ใช้',
    desc: 'ข้อมูลลูกค้า ระงับบัญชี',
    group: 'ลูกค้า',
    perms: ['users'],
    prompt: '03',
  },
  {
    key: 'kyc',
    label: 'ตรวจ KYC',
    desc: 'ตรวจเอกสารยืนยันตัวตน (signed URL ≤ 5 นาที)',
    group: 'ลูกค้า',
    perms: ['kyc'],
    prompt: '03',
  },
  {
    key: 'rentals',
    label: 'เช่ากล้อง',
    desc: 'แคตตาล็อก การจอง รับ-คืน ตรวจสภาพ',
    group: 'เช่า & ฝากขาย',
    perms: ['rentals'],
    prompt: '11',
  },
  {
    key: 'resale',
    label: 'ฝากขาย & ข้อพิพาท',
    desc: 'ตรวจบัตรฝากขาย จัดการข้อพิพาท',
    group: 'เช่า & ฝากขาย',
    perms: ['resale'],
    prompt: '13',
  },
  {
    key: 'orders',
    label: 'ออเดอร์',
    desc: 'ออเดอร์และการชำระเงินทั้งหมด',
    group: 'การเงิน',
    perms: ['orders'],
    prompt: '07',
  },
  {
    key: 'refunds',
    label: 'คืนเงิน',
    desc: 'สร้างคำขอคืนเงิน (maker) / อนุมัติ (checker)',
    group: 'การเงิน',
    perms: ['refundCreate', 'refundApprove'],
    prompt: '08, 12',
  },
  {
    key: 'finance',
    label: 'Payout & กระทบยอด',
    desc: 'จ่ายเงินผู้ขาย ปรับยอด Wallet กระทบยอด',
    group: 'การเงิน',
    perms: ['finance'],
    prompt: '12',
  },
  {
    key: 'reports',
    label: 'รายงาน',
    desc: 'รายงานปฏิบัติการและการเงิน',
    group: 'การเงิน',
    perms: ['reports'],
    prompt: '14',
  },
  {
    key: 'content',
    label: 'คูปอง & เนื้อหา',
    desc: 'คูปอง Banner FAQ เทมเพลตข้อความ',
    group: 'เนื้อหา',
    perms: ['content'],
    prompt: '05',
  },
  {
    key: 'admins',
    label: 'ทีมงาน & ตั้งค่า',
    desc: 'เพิ่มทีมงาน กำหนด role ตั้งค่าระบบ',
    group: 'ระบบ',
    perms: ['adminsSettings'],
    prompt: '03',
  },
  {
    key: 'audit-log',
    label: 'Audit log',
    desc: 'บันทึกทุกการกระทำของทีมงาน (append-only)',
    group: 'ระบบ',
    perms: ['auditLog'],
    prompt: '03',
  },
];

const RANK = { none: 0, limited: 1, full: 2 } as const;

/** ระดับสิทธิ์ของเมนู = สูงสุดของ permission ที่เกี่ยวข้อง; ถ้าจำกัด แสดงขอบเขตทุกข้อ */
export function moduleAccess(
  roles: readonly AdminRoleName[],
  m: AdminModule,
): { level: Access['level']; notes: string[] } {
  const list = m.perms.map((p) => ({ p, a: accessOf(roles, p) }));
  const level = list.reduce<Access['level']>(
    (best, { a }) => (RANK[a.level] > RANK[best] ? a.level : best),
    'none',
  );
  const notes =
    m.key === 'refunds'
      ? list
          .filter(({ a }) => a.level !== 'none')
          .map(({ p }) => (p === 'refundCreate' ? 'สร้างคำขอ' : 'อนุมัติ'))
      : list.flatMap(({ a }) => (a.level === 'limited' ? [SCOPE_LABEL[a.scope]] : []));
  return { level, notes };
}

export function moduleAccessForRole(role: AdminRoleName, m: AdminModule) {
  return moduleAccess([role], m);
}

/** role ที่เปิดเมนูนี้ได้ (ใช้ในหน้าไม่มีสิทธิ์) */
export function rolesFor(m: AdminModule): AdminRoleName[] {
  return (['SUPER_ADMIN', 'OPS', 'AGENT', 'FINANCE', 'CONTENT', 'SUPPORT'] as const).filter((r) =>
    m.perms.some((p) => roleAccess(r, p).level !== 'none'),
  );
}

export const groupsOf = (mods: AdminModule[]) =>
  mods.reduce<Record<string, AdminModule[]>>((acc, m) => ((acc[m.group] ??= []).push(m), acc), {});
