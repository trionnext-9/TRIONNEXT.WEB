/** เมนูข้างของหน้าบัญชีลูกค้า ตาม docs/01-sitemap.md §A (Account) — ข้อความอยู่ใน messages `accountMenu` */
export interface AccountMenuItem {
  key: string;
  href: string;
  group: 'main' | 'services' | 'money' | 'follow' | 'account';
  /** หน้าที่สร้างแล้ว; ที่เหลือแสดงหน้า "เปิดใช้ใน Prompt X" */
  ready: boolean;
  prompt?: string;
  /** ต้องยืนยันตัวตน (KYC) ก่อนใช้ */
  kyc?: boolean;
}

export const ACCOUNT_MENU: AccountMenuItem[] = [
  // เมนูแรกพากลับหน้าแรกของเว็บ
  { key: 'home', href: '/', group: 'main', ready: true },
  { key: 'requests', href: '/account/requests', group: 'services', ready: true },
  { key: 'tickets', href: '/account/tickets', group: 'services', ready: true },
  { key: 'rentals', href: '/account/rentals', group: 'services', ready: true, prompt: '11' },
  { key: 'resales', href: '/account/resales', group: 'services', ready: true, prompt: '13' },
  // "ออเดอร์ & ใบเสร็จ" ไม่อยู่ในเมนูลูกค้า (ผู้ใช้ขอ 2026-10-24) — หน้า /account/orders ยังอยู่ ลิงก์จากหน้าการเช่า
  { key: 'wallet', href: '/account/wallet', group: 'money', ready: true, prompt: '12' },
  { key: 'coupons', href: '/account/coupons', group: 'money', ready: true, prompt: '07' },
  {
    key: 'payment-methods',
    href: '/account/payment-methods',
    group: 'money',
    ready: true,
    prompt: '07',
  },
  {
    key: 'bank-accounts',
    href: '/account/bank-accounts',
    group: 'money',
    ready: true,
    prompt: '12',
    kyc: true,
  },
  {
    key: 'notifications',
    href: '/account/notifications',
    group: 'follow',
    ready: true,
    prompt: '10',
  },
  { key: 'wishlist', href: '/account/wishlist', group: 'follow', ready: true, prompt: '10' },
  { key: 'profile', href: '/account/profile', group: 'account', ready: true, prompt: '02' },
  { key: 'verify', href: '/account/verify', group: 'account', ready: true, prompt: '02' },
  { key: 'addresses', href: '/account/addresses', group: 'account', ready: true, prompt: '02' },
  { key: 'settings', href: '/account/settings', group: 'account', ready: true, prompt: '02' },
];

export const ACCOUNT_GROUPS = ['main', 'services', 'money', 'follow', 'account'] as const;
