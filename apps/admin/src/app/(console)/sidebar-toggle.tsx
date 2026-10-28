'use client';

import { useEffect, useState } from 'react';

const KEY = 'tn-admin-nav';

/**
 * ปุ่ม ☰ ปิด-เปิดแถบเมนูที่ค้างทางซ้าย (จอ ≥1280px) — หน้าตา/พฤติกรรมเดียวกับ StaffSidebarToggle ของหน้าเว็บ
 * จำสถานะใน localStorage key เดียวกับหน้าเว็บ (โดเมนเดียวกัน) ผ่าน data-admin-nav บน <html> + CSS ใน globals.css
 */
export function SidebarToggle({ label }: { label: string }) {
  const [open, setOpen] = useState(true);

  useEffect(() => {
    setOpen(document.documentElement.dataset.adminNav !== 'closed');
  }, []);

  const toggle = () => {
    const next = open ? 'closed' : 'open';
    document.documentElement.dataset.adminNav = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // ไม่มี localStorage (โหมดส่วนตัว ฯลฯ) — ปิด/เปิดได้เฉพาะหน้านี้
    }
    setOpen(!open);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-controls="admin-sidebar"
      aria-expanded={open}
      aria-label={label}
      className="-ml-2 hidden size-11 shrink-0 place-items-center rounded-full hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary xl:grid"
    >
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        className="size-5"
      >
        <path d="M4 7h16M4 12h16M4 17h16" />
      </svg>
    </button>
  );
}
