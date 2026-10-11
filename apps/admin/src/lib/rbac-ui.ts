import {
  type Access,
  type AccessScope,
  type AdminRoleName,
  accessOf,
  type Permission,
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
  /** สิทธิ์แบบจำกัดที่ "ไม่ครอบคลุม" เมนูนี้ เช่น Content (เฉพาะแคตตาล็อก) ไม่เห็นเมนูการจองเช่า */
  hideFor?: AccessScope[];
  prompt: string;
}

/** เมนูหลังบ้านตาม docs/01-sitemap.md §B — สิทธิ์ตามตาราง RBAC ใน @trionnext/shared (docs/06 §4) */
export const MODULES: AdminModule[] = [
  // งานกดบัตร
  {
    key: 'requests',
    label: 'คำขอฝากกด',
    desc: 'ทุกคำขอ + filter สถานะ/งาน, เสนอราคาคำขอ Custom, แชตกับลูกค้า, timeline',
    group: 'งานกดบัตร',
    perms: ['requests'],
    prompt: '06, 08',
  },
  {
    key: 'onsale',
    label: 'On-sale Planner',
    desc: 'ปฏิทินเปิดขาย มอบหมายคำขอให้ทีมงาน + บัญชีที่ใช้กด ตรวจความพร้อม',
    group: 'งานกดบัตร',
    perms: ['planner'],
    prompt: '08',
  },
  {
    key: 'agent-console',
    label: 'Agent Console',
    desc: 'หน้าทำงานวันเปิดขาย: เงื่อนไข 1–4, เปิด credential (มีเวลาจำกัด), บันทึกผล + หลักฐาน',
    group: 'งานกดบัตร',
    perms: ['agentConsole'],
    prompt: '08',
  },
  {
    key: 'result-review',
    label: 'ตรวจผลการกดบัตร',
    desc: 'Supervisor ตรวจราคา/หลักฐานก่อนตัด escrow + คืนส่วนต่าง (ผู้ทำ ≠ ผู้ตรวจ)',
    group: 'งานกดบัตร',
    perms: ['resultReview'],
    prompt: '08',
  },
  {
    key: 'booking-accounts',
    label: 'บัญชีที่ใช้กด',
    desc: 'บัญชีบริษัทบนแต่ละแพลตฟอร์ม (เข้ารหัส) จำนวนงานต่อบัญชี',
    group: 'งานกดบัตร',
    perms: ['bookingAccounts'],
    prompt: '06, 08',
  },
  {
    key: 'deliveries',
    label: 'ส่งมอบบัตร',
    desc: 'โอน / ส่งไฟล์ / จัดส่งบัตรกระดาษ (tracking) จนลูกค้ายืนยัน',
    group: 'งานกดบัตร',
    perms: ['deliveries'],
    prompt: '08',
  },
  {
    key: 'tickets',
    label: 'บัตรทั้งหมด',
    desc: 'บัตรที่กดได้ทั้งหมด สถานะส่งมอบ ผู้ถือ',
    group: 'งานกดบัตร',
    perms: ['tickets'],
    prompt: '08',
  },
  {
    key: 'events',
    label: 'งาน (Listings)',
    desc: 'งานที่เปิดรับฝากกด: รอบ โซน/ราคา จำนวนรับ เวลาปิดรับ ค่าบริการ',
    group: 'งานกดบัตร',
    perms: ['listings'],
    prompt: '04',
  },
  {
    key: 'platforms',
    label: 'แพลตฟอร์มต้นทาง',
    desc: 'วิธีกดที่อนุญาต วิธีส่งมอบ โอนบัตรได้ไหม ข้อจำกัด',
    group: 'งานกดบัตร',
    perms: ['listings'],
    prompt: '04',
  },
  // ลูกค้า
  {
    key: 'users',
    label: 'ผู้ใช้',
    desc: 'ค้นหา ดู order/rental/resale ระงับบัญชี',
    group: 'ลูกค้า',
    perms: ['users'],
    prompt: '03',
  },
  {
    key: 'kyc',
    label: 'ตรวจ KYC',
    desc: 'คิวตรวจบัตรประชาชน + เซลฟี่ (signed URL ≤ 5 นาที)',
    group: 'ลูกค้า',
    perms: ['kyc'],
    prompt: '03',
  },
  // เช่ากล้อง
  {
    key: 'rental-products',
    label: 'แคตตาล็อกกล้อง',
    desc: 'รุ่น ราคาตามช่วงวัน มัดจำ รูป',
    group: 'เช่ากล้อง',
    perms: ['rentals'],
    prompt: '11',
  },
  {
    key: 'rental-units',
    label: 'เครื่องในสต็อก',
    desc: 'serial สภาพ สาขา สถานะ (ว่าง/ซ่อม/ปลดระวาง)',
    group: 'เช่ากล้อง',
    perms: ['rentals'],
    hideFor: ['CATALOG_ONLY'],
    prompt: '11',
  },
  {
    key: 'rental-bookings',
    label: 'การจองเช่า & ตรวจสภาพ',
    desc: 'ปฏิทินรับ-คืน assign เครื่อง check-out/check-in inspection',
    group: 'เช่ากล้อง',
    perms: ['rentals'],
    hideFor: ['CATALOG_ONLY'],
    prompt: '11',
  },
  // ฝากขาย
  {
    key: 'resale-listings',
    label: 'รายการฝากขาย',
    desc: 'ดูทุก listing ซ่อน ยกเลิก',
    group: 'ฝากขาย',
    perms: ['resale'],
    hideFor: ['DISPUTES_ONLY'],
    prompt: '13',
  },
  {
    key: 'resale-review',
    label: 'ตรวจบัตรฝากขาย',
    desc: 'คิวตรวจหลักฐาน → approve/reject',
    group: 'ฝากขาย',
    perms: ['resale'],
    hideFor: ['DISPUTES_ONLY'],
    prompt: '13',
  },
  {
    key: 'disputes',
    label: 'ข้อพิพาท',
    desc: 'ข้อพิพาทกดแทน/resale/rental หลักฐานสองฝ่าย ตัดสิน',
    group: 'ฝากขาย',
    perms: ['resale'],
    prompt: '13',
  },
  // การเงิน
  {
    key: 'orders',
    label: 'ออเดอร์',
    desc: 'ค้น order ดู timeline',
    group: 'การเงิน',
    perms: ['orders'],
    prompt: '07',
  },
  {
    key: 'payments',
    label: 'การชำระเงิน',
    desc: 'สถานะ payment, raw webhook events, retry',
    group: 'การเงิน',
    perms: ['finance'],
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
    key: 'payouts',
    label: 'Payout',
    desc: 'อนุมัติเป็น batch export ไฟล์โอน upload สลิป',
    group: 'การเงิน',
    perms: ['finance'],
    prompt: '12',
  },
  {
    key: 'reconciliation',
    label: 'กระทบยอด',
    desc: 'เทียบ settlement report จาก gateway กับ ledger รายวัน',
    group: 'การเงิน',
    perms: ['finance'],
    prompt: '12',
  },
  {
    key: 'adjustments',
    label: 'ปรับยอด Wallet',
    desc: 'ปรับยอดพร้อมเหตุผล (Maker–Checker)',
    group: 'การเงิน',
    perms: ['finance'],
    prompt: '12',
  },
  {
    key: 'reports',
    label: 'รายงาน',
    desc: 'อัตราสำเร็จการกดแทน รายได้ค่าบริการ rental utilization resale GMV export CSV',
    group: 'การเงิน',
    perms: ['reports'],
    prompt: '14',
  },
  // เนื้อหา & การตลาด
  {
    key: 'coupons',
    label: 'คูปอง & โปรโมชั่น',
    desc: 'เงื่อนไข: ประเภทสินค้า ขั้นต่ำ จำนวน ต่อผู้ใช้ ช่วงเวลา',
    group: 'เนื้อหา & การตลาด',
    perms: ['content'],
    prompt: '05',
  },
  {
    key: 'notifications',
    label: 'แจ้งเตือน & Broadcast',
    desc: 'แก้ template ส่ง broadcast (เฉพาะผู้ยินยอมรับข่าวสาร)',
    group: 'เนื้อหา & การตลาด',
    perms: ['content'],
    hideFor: ['COUPONS_ONLY'],
    prompt: '10',
  },
  {
    key: 'content',
    label: 'Banner & หน้าเนื้อหา',
    desc: 'banner ตั้งเวลาแสดง หน้า legal (มี version) FAQ',
    group: 'เนื้อหา & การตลาด',
    perms: ['content'],
    hideFor: ['COUPONS_ONLY'],
    prompt: '05',
  },
  // ระบบ
  {
    key: 'admins',
    label: 'ทีมงาน & Role',
    desc: 'เชิญทีมงาน กำหนด role',
    group: 'ระบบ',
    perms: ['adminsSettings'],
    prompt: '03',
  },
  {
    key: 'settings',
    label: 'ตั้งค่าระบบ',
    desc: 'ค่าบริการ เพดานราคา resale เวลาต่างๆ maintenance mode payment provider',
    group: 'ระบบ',
    perms: ['adminsSettings'],
    prompt: '03',
  },
  {
    key: 'audit-log',
    label: 'Audit log',
    desc: 'ค้นตาม actor/entity/ช่วงเวลา อ่านอย่างเดียว',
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
  // สิทธิ์แบบจำกัดที่ไม่ครอบคลุมเมนูนี้ (hideFor) นับเป็นไม่มีสิทธิ์
  const list = m.perms.map((p) => {
    const a = accessOf(roles, p);
    return {
      p,
      a: a.level === 'limited' && m.hideFor?.includes(a.scope) ? ({ level: 'none' } as Access) : a,
    };
  });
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
  return (['SUPER_ADMIN', 'OPS', 'AGENT', 'FINANCE', 'CONTENT', 'SUPPORT'] as const).filter(
    (r) => moduleAccess([r], m).level !== 'none',
  );
}

export const groupsOf = (mods: AdminModule[]) =>
  mods.reduce<Record<string, AdminModule[]>>((acc, m) => ((acc[m.group] ??= []).push(m), acc), {});
