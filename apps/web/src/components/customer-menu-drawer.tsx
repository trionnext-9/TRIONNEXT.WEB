'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { AccountSideNav, type SideNavGroup } from './account-side-nav';

/** ปุ่ม ☰ หน้าโลโก้บน header: กดเปิด-ปิดแถบเมนูของลูกค้าจากด้านซ้าย (ทุกขนาดจอ) */
export function CustomerMenuDrawer({
  label,
  closeLabel,
  name,
  email,
  groups,
  logoutLabel,
  logoutAction,
  desktopHidden = false,
}: {
  label: string;
  closeLabel: string;
  name: string;
  email?: string | null;
  groups: SideNavGroup[];
  logoutLabel: string;
  logoutAction: () => Promise<void>;
  /** ซ่อนปุ่ม ☰ ที่จอ ≥1280px (ทีมงานมีแถบเมนูค้างทางซ้ายแล้ว — StaffSidebar) */
  desktopHidden?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-controls="customer-menu"
        aria-label={label}
        className={`-ml-2 grid size-11 shrink-0 place-items-center rounded-full hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary ${desktopHidden ? 'xl:hidden' : ''}`}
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
      {/* render ที่ body: header มี backdrop-blur ซึ่งทำให้ position:fixed อ้างอิงกรอบ header แทนหน้าจอ */}
      {open
        ? createPortal(
            <div className="fixed inset-0 z-50">
              <button
                type="button"
                aria-label={closeLabel}
                tabIndex={-1}
                onClick={() => setOpen(false)}
                className="absolute inset-0 bg-black/40 motion-safe:animate-[tn-fade-in_200ms_ease-out]"
              />
              <div
                id="customer-menu"
                role="dialog"
                aria-modal="true"
                aria-label={label}
                className="absolute inset-y-0 left-0 flex w-[min(20rem,85vw)] flex-col gap-3 overflow-y-auto bg-surface p-4 shadow-2xl motion-safe:animate-[tn-slide-in_200ms_ease-out]"
              >
                <div className="flex items-center justify-between gap-2 px-3">
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-semibold">{name}</span>
                    {email ? <span className="truncate text-xs text-ink">{email}</span> : null}
                  </span>
                  <button
                    ref={closeRef}
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label={closeLabel}
                    className="grid size-11 place-items-center rounded-full text-xl hover:bg-surface-2"
                  >
                    <span aria-hidden>×</span>
                  </button>
                </div>
                <AccountSideNav label={label} groups={groups} onNavigate={() => setOpen(false)} />
                <form action={logoutAction} className="mt-auto border-t border-line pt-3">
                  <button
                    type="submit"
                    className="flex min-h-11 w-full items-center rounded-xl px-3 text-sm font-medium text-danger hover:bg-marquee-soft"
                  >
                    {logoutLabel}
                  </button>
                </form>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
