import { getTranslations } from 'next-intl/server';

import { getMe, getStaff, getToken } from '@/lib/session';
import { staffNavGroups } from '@/lib/staff-nav';

import { AccountSideNav } from './account-side-nav';

/**
 * แถบเมนูหลังบ้านค้างไว้ทางซ้ายของหน้าเว็บ สำหรับทีมงาน (ผู้ใช้ขอ 2026-10-24 ให้เห็นทันทีแบบแถบข้างของหลังบ้าน)
 * แสดงที่จอ ≥1280px (แคบกว่านี้ header ล้นเมื่อถูกแถบกินที่ 16rem) — จอเล็กกว่านั้นใช้ปุ่ม ☰ บน header เหมือนเดิม; ลูกค้าไม่มีแถบนี้
 * id `staff-sidebar` ใช้ใน globals.css ให้ส่วนกว้างเต็มจอ (.full-bleed) หักความกว้างแถบออก
 */
export async function StaffSidebar() {
  // ลำดับเดียวกับ SiteHeader: มี session ลูกค้า = ใช้เมนูลูกค้า ไม่ใช่เมนูทีมงาน
  const token = await getToken();
  const me = token ? await getMe().catch(() => null) : null;
  if (me) return null;
  const staff = await getStaff();
  if (!staff) return null;
  const t = await getTranslations('nav');
  const groups = await staffNavGroups(staff);

  return (
    <aside
      id="staff-sidebar"
      className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-3 self-start overflow-y-auto border-r border-line bg-surface px-3 pb-6 pt-[calc(env(safe-area-inset-top,0px)+1rem)] xl:flex"
    >
      <span className="flex min-w-0 flex-col px-3">
        <span className="truncate font-semibold">{staff.name}</span>
        <span className="truncate text-xs text-ink">{staff.email}</span>
      </span>
      <AccountSideNav label={t('myMenu')} groups={groups} />
    </aside>
  );
}
