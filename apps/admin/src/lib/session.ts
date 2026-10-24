import { type AdminRoleName } from '@trionnext/shared';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { api, ApiError } from './api';

/** cookie ของหลังบ้าน แยกชื่อจากลูกค้า (tn_at) — token คนละ audience ใช้แทนกันไม่ได้ */
export const ADMIN_COOKIE = 'tn_admin_at';

export interface Admin {
  id: string;
  name: string;
  email: string;
  roles: AdminRoleName[];
  /** ทีมที่อยู่ (หน้า "สิทธิ์การมองเห็น") — ADMIN เห็นเมนูตามทีม */
  teams: { id: string; name: string }[];
  /** เมนูที่ทีมของคนนี้ไม่ได้เปิดให้ — API ปฏิเสธเมนูเหล่านี้อยู่แล้ว */
  hiddenModules: string[];
}

export async function getAdminToken() {
  return (await cookies()).get(ADMIN_COOKIE)?.value ?? null;
}

/** ทีมงานที่ล็อกอินอยู่ — token หมดอายุ/ถูกปิดบัญชีแล้วกลับไปหน้า login */
export async function requireAdmin(): Promise<Admin> {
  const token = await getAdminToken();
  if (!token) redirect(`${process.env.WEB_URL ?? 'http://localhost:3000'}/login`);
  try {
    return await api<Admin>('/admin/me', { token });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401)
      redirect(`${process.env.WEB_URL ?? 'http://localhost:3000'}/login?expired=1`);
    throw err;
  }
}
