'use client';

import { useEffect, useState } from 'react';

const KEY = 'tn-admin-nav';

/**
 * ปุ่ม ☰ เปิด-ปิดแถบเมนูข้างของหลังบ้าน — จอใหญ่เปิดไว้เป็นค่าเริ่มต้น, มือถือปิดไว้
 * จำสถานะไว้ในเครื่อง (localStorage) ใช้ data attribute บน <html> + CSS ใน globals.css
 */
export function SidebarToggle({ label }: { label: string }) {
  const [open, setOpen] = useState(true);

  const isVisible = () => {
    const aside = document.getElementById('admin-sidebar');
    return !!aside && getComputedStyle(aside).display !== 'none';
  };

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved === 'open' || saved === 'closed') document.documentElement.dataset.adminNav = saved;
    } catch {
      // ไม่มี localStorage (โหมดส่วนตัว ฯลฯ) ใช้ค่าเริ่มต้น
    }
    setOpen(isVisible());
  }, []);

  const toggle = () => {
    const next = isVisible() ? 'closed' : 'open';
    document.documentElement.dataset.adminNav = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // ไม่เป็นไร
    }
    setOpen(next === 'open');
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-controls="admin-sidebar"
      aria-expanded={open}
      aria-label={label}
      className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-primary"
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
