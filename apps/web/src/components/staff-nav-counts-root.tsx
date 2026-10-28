import { type ReactNode } from 'react';

import { fetchStaffNavCounts } from '@/lib/actions';
import { getMe, getStaff, getToken } from '@/lib/session';

import { StaffNavCountsProvider } from './staff-nav-counts';

/**
 * ครอบหน้าเว็บด้วยตัวนับงานค้าง เฉพาะทีมงาน (เงื่อนไขเดียวกับ StaffSidebar: มี session ลูกค้า = ไม่ใช่เมนูทีมงาน)
 * ลูกค้า/ผู้ชมทั่วไปไม่ยิง API เพิ่ม — getMe/getStaff cache ต่อ request ร่วมกับ header และแถบข้าง
 */
export async function StaffNavCountsRoot({ children }: { children: ReactNode }) {
  const token = await getToken();
  const me = token ? await getMe().catch(() => null) : null;
  const staff = me ? null : await getStaff();
  if (!staff) return children;
  const initial = (await fetchStaffNavCounts()) ?? {};
  return (
    <StaffNavCountsProvider initial={initial} load={fetchStaffNavCounts}>
      {children}
    </StaffNavCountsProvider>
  );
}
