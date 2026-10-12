'use client';

import { type ReactNode } from 'react';

import { usePathname } from '@/i18n/navigation';

/** หน้าที่ไม่แสดงแถบเมนูด้านบนและ footer (หน้า login / register เต็มจอ ให้โฟกัสที่การเข้าสู่ระบบ) */
const BARE_ROUTES = ['/login', '/register'];

export function HeaderGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return BARE_ROUTES.includes(pathname) ? null : children;
}
