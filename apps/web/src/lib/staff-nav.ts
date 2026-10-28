import { groupsOf, isAdminRole, MODULES, moduleAccess } from '@trionnext/shared';
import { getTranslations } from 'next-intl/server';

import { type SideNavGroup } from '@/components/account-side-nav';

import { type Staff } from './session';

/** เมนู ☰ ของทีมงานบนหน้าเว็บ: เมนูหลังบ้านตามสิทธิ์ของ role (ตาราง RBAC เดียวกับหลังบ้าน) */
export async function staffNavGroups(staff: Staff): Promise<SideNavGroup[]> {
  const t = await getTranslations('nav');
  const admin = process.env.ADMIN_URL ?? 'http://localhost:3000/admin';
  const roles = staff.roles.filter(isAdminRole);
  const visible = MODULES.map((m) => ({
    m,
    access: moduleAccess(roles, m, staff.hiddenModules),
  })).filter((x) => x.access.level !== 'none');
  const limited = new Set(visible.filter((x) => x.access.level === 'limited').map((x) => x.m.key));
  return [
    {
      label: '',
      // ไม่มีเมนู "หน้าหลักหลังบ้าน" (ผู้ใช้ขอ 2026-10-24) — แต่ละเมนูลิงก์ไปหน้าข้อมูลของโมดูลนั้นตรงๆ
      items: [{ href: '/', label: t('home') }],
    },
    ...Object.entries(groupsOf(visible.map((x) => x.m))).map(([group, mods]) => ({
      label: group,
      items: mods.map((m) => ({
        href: `${admin}/m/${m.key}`,
        label: m.label,
        external: true,
        badge: limited.has(m.key) ? t('limited') : undefined,
        countKey: m.key,
      })),
    })),
  ];
}
