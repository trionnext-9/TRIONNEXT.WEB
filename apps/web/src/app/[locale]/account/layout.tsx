import { type ReactNode } from 'react';

/** หน้าบัญชีลูกค้า — เมนูทั้งหมดเปิดจากปุ่ม ☰ บน header */
export default function AccountLayout({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-6">{children}</div>;
}
