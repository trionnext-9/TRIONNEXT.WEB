import { redirect } from 'next/navigation';

import { api, ApiError } from './api';
import { getAdminToken } from './session';

/** เรียก API หลังบ้าน (Bearer token ของทีมงาน) — 401 กลับหน้า login; 403 ส่งต่อเป็น ApiError ให้หน้าแสดงไม่มีสิทธิ์ */
export async function adminApi<T>(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  const token = await getAdminToken();
  const login = `${process.env.WEB_URL ?? 'http://localhost:3000'}/login`;
  if (!token) redirect(login);
  try {
    return await api<T>(path, { token, ...init });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect(`${login}?expired=1`);
    throw err;
  }
}
