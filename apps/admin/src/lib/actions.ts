'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { adminApi } from './admin-api';
import { api, ApiError } from './api';
import { ADMIN_COOKIE } from './session';

/** ออกจากหลังบ้าน แล้วกลับหน้า login เดียวของระบบ */
export async function logout() {
  (await cookies()).delete(ADMIN_COOKIE);
  redirect(`${process.env.WEB_URL ?? 'http://localhost:3000'}/login`);
}

export interface TeamActionState {
  ok: boolean | null;
  message: string;
  /** เวลาที่สำเร็จ — ฟอร์มใช้รีเซ็ต "ยังไม่บันทึก" */
  at?: number;
  /** ทีมที่เพิ่งสร้าง — ให้หน้าเปิดแท็บทีมนั้น */
  teamId?: string;
}

const teamError = (err: unknown): TeamActionState => ({
  ok: false,
  message:
    err instanceof ApiError
      ? err.code === 'TEAM_NAME_TAKEN'
        ? 'มีทีมชื่อนี้อยู่แล้ว'
        : err.status === 403
          ? 'ไม่มีสิทธิ์แก้ไข — เฉพาะ Super Admin'
          : err.status === 404
            ? 'ไม่พบทีมนี้ (อาจถูกลบไปแล้ว)'
            : err.status === 400
              ? 'ข้อมูลไม่ถูกต้อง'
              : 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง'
      : 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง',
});

interface TeamsRes {
  teams: { id: string; name: string }[];
}

/** สร้างทีมใหม่ (ยังไม่มีเมนู/สมาชิก) — หน้า "สิทธิ์การมองเห็น" */
export async function createTeam(
  _prev: TeamActionState,
  formData: FormData,
): Promise<TeamActionState> {
  const name = String(formData.get('name') ?? '').trim();
  const description = String(formData.get('description') ?? '').trim();
  if (!name) return { ok: false, message: 'ใส่ชื่อทีม' };
  let res: TeamsRes;
  try {
    res = await adminApi<TeamsRes>('/admin/role-visibility/teams', {
      method: 'POST',
      body: { name, description },
    });
  } catch (err) {
    return teamError(err);
  }
  revalidatePath('/m/role-visibility');
  const team = res.teams.find((t) => t.name === name);
  return { ok: true, message: `สร้างทีม ${name} แล้ว`, at: Date.now(), teamId: team?.id };
}

/**
 * บันทึกทีมทั้งชุด: ชื่อ คำอธิบาย สมาชิก (adminIds) และเมนูที่เห็น (modules — สวิตช์ที่เปิด)
 * API ตรวจสิทธิ์ Super Admin + เมนูที่ตั้งได้ + สมาชิกต้องเป็น ADMIN + บันทึก audit log อีกชั้น
 */
export async function saveTeam(
  teamId: string,
  _prev: TeamActionState,
  formData: FormData,
): Promise<TeamActionState> {
  const body = {
    name: String(formData.get('name') ?? '').trim(),
    description: String(formData.get('description') ?? '').trim(),
    modules: formData.getAll('modules').map(String),
    adminIds: formData.getAll('adminIds').map(String),
  };
  if (!body.name) return { ok: false, message: 'ใส่ชื่อทีม' };
  try {
    await adminApi(`/admin/role-visibility/teams/${encodeURIComponent(teamId)}`, {
      method: 'PUT',
      body,
    });
  } catch (err) {
    return teamError(err);
  }
  revalidatePath('/m/role-visibility');
  return { ok: true, message: 'บันทึกแล้ว — มีผลกับสมาชิกทันที', at: Date.now() };
}

/** ลบทีม — สมาชิกที่ไม่มีทีมอื่นจะไม่เห็นเมนูหลังบ้าน */
export async function deleteTeam(teamId: string): Promise<TeamActionState> {
  try {
    await adminApi(`/admin/role-visibility/teams/${encodeURIComponent(teamId)}`, {
      method: 'DELETE',
    });
  } catch (err) {
    return teamError(err);
  }
  revalidatePath('/m/role-visibility');
  return { ok: true, message: 'ลบทีมแล้ว', at: Date.now() };
}

export interface ListingStatusState {
  ok: boolean | null;
  message: string;
}

/**
 * เปลี่ยนสถานะงานจากหน้ารายละเอียดงาน (ผู้ใช้ขอ 2026-10-26): `announce` = ประกาศล่วงหน้า "เร็วๆ นี้",
 * `open` = เปิดรับฝากกด — API ตรวจ state machine + เวลาปิดรับคำขอ + บันทึก audit log
 */
export async function changeListingStatus(
  listingId: string,
  _prev: ListingStatusState,
  formData: FormData,
): Promise<ListingStatusState> {
  const to = formData.get('to');
  if (to !== 'announce' && to !== 'open') return { ok: false, message: 'ข้อมูลไม่ถูกต้อง' };
  try {
    await adminApi(`/admin/events/${encodeURIComponent(listingId)}/${to}`, { method: 'POST' });
  } catch (err) {
    const code = err instanceof ApiError ? err.code : '';
    return {
      ok: false,
      message:
        code === 'REQUESTS_CLOSED'
          ? 'เลยเวลาปิดรับคำขอของงานนี้แล้ว'
          : code === 'INVALID_STATE_TRANSITION'
            ? 'สถานะงานเปลี่ยนไปแล้ว รีเฟรชหน้าแล้วลองใหม่'
            : err instanceof ApiError && err.status === 403
              ? 'ไม่มีสิทธิ์เปลี่ยนสถานะงาน'
              : 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง',
    };
  }
  revalidatePath(`/m/events/${listingId}`);
  revalidatePath('/m/events');
  return { ok: true, message: to === 'open' ? 'เปิดรับฝากกดแล้ว' : 'ประกาศล่วงหน้าแล้ว' };
}

/**
 * จำนวนงานค้างต่อเมนู (ตัวเลขสีแดงบนแถบเมนู) — แถบเรียกซ้ำทุก 30 วิ และทุกครั้งที่เปลี่ยนหน้า
 * ไม่ redirect เมื่อ token หมดอายุ (เป็นแค่ตัวเลขประกอบเมนู หน้าที่เปิดอยู่จะพาไป login เอง)
 */
export async function fetchNavCounts(): Promise<Record<string, number> | null> {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token) return null;
  try {
    return (await api<{ counts: Record<string, number> }>('/admin/nav-counts', { token })).counts;
  } catch {
    return null;
  }
}
