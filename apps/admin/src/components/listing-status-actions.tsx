'use client';

import { type MouseEvent, useActionState } from 'react';

import { changeListingStatus, type ListingStatusState } from '@/lib/actions';

const idle: ListingStatusState = { ok: null, message: '' };

const CONFIRM = {
  announce: 'ประกาศงานนี้ล่วงหน้า? ลูกค้าจะเห็นงานในหมวด "เร็วๆ นี้" แต่ยังส่งคำขอไม่ได้',
  open: 'เปิดรับฝากกดงานนี้? ลูกค้าจะส่งคำขอและชำระเงินได้ทันที',
} as const;

/**
 * ปุ่มเปลี่ยนสถานะงานบนหน้ารายละเอียดงาน (ผู้ใช้ขอ 2026-10-26)
 * ร่าง → ประกาศล่วงหน้า (เร็วๆ นี้) หรือเปิดรับเลย · เร็วๆ นี้ → เปิดรับฝากกด · สถานะอื่นไม่มีปุ่ม
 */
export function ListingStatusActions({ listingId, status }: { listingId: string; status: string }) {
  const [state, action, pending] = useActionState(
    changeListingStatus.bind(null, listingId),
    idle,
  );
  const canAnnounce = status === 'DRAFT';
  const canOpen = status === 'DRAFT' || status === 'COMING_SOON';
  // เปิดรับแล้วปุ่มหายไป แต่ยังแสดงผลลัพธ์ "เปิดรับฝากกดแล้ว" ให้เห็น
  if (!canAnnounce && !canOpen && !state.message) return null;

  const ask = (to: keyof typeof CONFIRM) => (e: MouseEvent<HTMLButtonElement>) => {
    if (!window.confirm(CONFIRM[to])) e.preventDefault();
  };

  return (
    <form action={action} className="flex flex-col items-start gap-2 sm:items-end">
      {canAnnounce || canOpen ? (
        <div className="flex flex-wrap gap-2">
          {canAnnounce ? (
            <button
              type="submit"
              name="to"
              value="announce"
              disabled={pending}
              onClick={ask('announce')}
              className="inline-flex min-h-11 items-center rounded-full border border-primary px-4 text-sm font-semibold text-primary hover:bg-primary-soft disabled:cursor-wait disabled:opacity-60"
            >
              ประกาศล่วงหน้า (เร็วๆ นี้)
            </button>
          ) : null}
          {canOpen ? (
            <button
              type="submit"
              name="to"
              value="open"
              disabled={pending}
              onClick={ask('open')}
              className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-ink hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
            >
              เปิดรับฝากกด
            </button>
          ) : null}
        </div>
      ) : null}
      {state.message ? (
        <p role="status" className={`text-sm ${state.ok ? 'text-success' : 'text-danger'}`}>
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
