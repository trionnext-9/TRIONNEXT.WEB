'use client';

import { EmptyState } from '@trionnext/ui';
import { useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';

import {
  DEFAULT_UPCOMING_FILTER,
  filterUpcoming,
  isFiltered,
  UPCOMING_SORTS,
  type UpcomingFilter,
  type UpcomingItem,
  type UpcomingStatus,
  upcomingQuery,
} from '@/lib/upcoming-filter';

export interface FilterOption {
  value: string;
  label: string;
}

// สีจุดหน้าชิปสถานะ: เปิดรับ = เขียว, ใกล้เต็ม = ส้ม, เต็ม = แดง, ปิดรับ = เทาเดียวกับปุ่มการ์ด
const STATUS_DOT: Record<UpcomingStatus, string> = {
  open: 'bg-success',
  nearly_full: 'bg-warning',
  full: 'bg-marquee',
  closed: 'bg-[#6B7280]',
  ended: 'bg-muted',
  cancelled: 'bg-muted',
};
const CORE_STATUSES: UpcomingStatus[] = ['open', 'nearly_full', 'full', 'closed'];

/**
 * แผงตัวกรองหน้า /upcoming + grid การ์ด (การ์ด render ที่ server แล้วส่งมาเป็น ReactNode ตาม id)
 * ค้นหา · ชิปสถานะพร้อมจำนวน · ประเภท/จังหวัด/เดือน · เรียงลำดับ — กรองทันทีไม่ต้องโหลดหน้าใหม่
 */
export function UpcomingBrowser({
  items,
  cards,
  types,
  provinces,
  months,
  initial,
}: {
  items: UpcomingItem[];
  cards: Record<string, ReactNode>;
  types: FilterOption[];
  provinces: FilterOption[];
  months: FilterOption[];
  initial: UpcomingFilter;
}) {
  const t = useTranslations('upcoming');
  const tst = useTranslations('status');
  const [f, setF] = useState(initial);
  const { results, counts } = useMemo(() => filterUpcoming(items, f), [items, f]);
  const set = (patch: Partial<UpcomingFilter>) => setF((prev) => ({ ...prev, ...patch }));
  const clear = () => setF((prev) => ({ ...DEFAULT_UPCOMING_FILTER, sort: prev.sort }));

  // เก็บตัวกรองใน URL (replace ไม่เพิ่ม history) — หน่วงไว้นิดหน่อยตอนพิมพ์ค้นหา
  useEffect(() => {
    const id = setTimeout(() => {
      const qs = upcomingQuery(f);
      if (qs === new URLSearchParams(window.location.search).toString()) return;
      window.history.replaceState(null, '', qs ? `?${qs}` : window.location.pathname);
    }, 250);
    return () => clearTimeout(id);
  }, [f]);

  // มือถือ: ชิปสถานะเลื่อนแนวนอน — เปิดจากลิงก์ที่เลือกสถานะไว้ ให้เลื่อนชิปนั้นเข้ามาในจอ
  const chipsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = chipsRef.current;
    const chip = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (row && chip && chip.offsetLeft + chip.offsetWidth > row.clientWidth)
      row.scrollLeft = chip.offsetLeft - 12;
  }, []);

  const statuses = [
    ...CORE_STATUSES,
    ...(['ended', 'cancelled'] as const).filter((s) => counts[s] > 0 || f.status === s),
  ];
  const selects = [
    { key: 'type', label: t('type'), all: t('typeAll'), options: types },
    { key: 'province', label: t('province'), all: t('provinceAll'), options: provinces },
    { key: 'month', label: t('month'), all: t('monthAll'), options: months },
  ] as const;

  return (
    <div className="flex flex-col gap-6">
      <div
        role="search"
        aria-label={t('panelLabel')}
        className="flex flex-col gap-3 rounded-[1.75rem] border border-line bg-surface p-3 shadow-[0_24px_48px_-36px_rgba(15,23,42,0.45)] sm:p-4"
      >
        <div className="flex min-h-14 items-center gap-2 rounded-full border border-line bg-surface-2 pl-5 pr-1.5 transition-shadow focus-within:border-primary focus-within:bg-surface focus-within:shadow-[0_0_0_4px_rgba(37,99,235,0.15)]">
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className="size-5 shrink-0 text-muted"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <label htmlFor="upcoming-q" className="sr-only">
            {t('searchLabel')}
          </label>
          <input
            id="upcoming-q"
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            value={f.q}
            onChange={(e) => set({ q: e.target.value })}
            placeholder={t('searchPlaceholder')}
            className="min-h-11 w-full min-w-0 bg-transparent text-base text-ink placeholder:text-muted focus:outline-none [&::-webkit-search-cancel-button]:appearance-none"
          />
          {f.q ? (
            <button
              type="button"
              onClick={() => set({ q: '' })}
              aria-label={t('clearSearch')}
              className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                className="size-4"
              >
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          ) : null}
        </div>

        {/* มือถือ: เลื่อนชิปแนวนอน · จอใหญ่: ตัดบรรทัด */}
        <div
          ref={chipsRef}
          role="group"
          aria-label={t('statusLabel')}
          className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:-mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
        >
          {(['', ...statuses] as const).map((s) => {
            const active = f.status === s;
            const count = counts[s];
            return (
              <button
                key={s || 'all'}
                type="button"
                aria-pressed={active}
                disabled={!active && count === 0}
                onClick={() => set({ status: s })}
                className={`flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border pl-4 pr-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-45 ${
                  active
                    ? 'border-primary bg-primary text-primary-ink'
                    : 'border-line bg-surface hover:enabled:border-primary hover:enabled:bg-primary-soft'
                }`}
              >
                {s ? <span aria-hidden className={`size-2 rounded-full ${STATUS_DOT[s]}`} /> : null}
                {s ? tst(s.toUpperCase()) : t('all')}
                <span
                  className={`min-w-7 rounded-full px-2 py-0.5 text-center text-xs tabular-nums ${
                    active ? 'bg-white/20' : 'bg-surface-2 text-muted'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          {/* ตัวเลือกที่มีค่าเดียวกรองอะไรไม่ได้ — ไม่ต้องแสดง */}
          {selects
            .filter((s) => s.options.length > 1 || f[s.key])
            .map((s) => (
              <PillSelect
                key={s.key}
                id={`upcoming-${s.key}`}
                label={s.label}
                value={f[s.key]}
                onChange={(v) => set({ [s.key]: v })}
                highlight={Boolean(f[s.key])}
              >
                <option value="">{s.all}</option>
                {s.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </PillSelect>
            ))}
          <PillSelect
            id="upcoming-sort"
            label={t('sortLabel')}
            value={f.sort}
            onChange={(v) => set({ sort: v as UpcomingFilter['sort'] })}
            className="odd:col-span-2 sm:ml-auto"
            icon={<path d="M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3" />}
          >
            {UPCOMING_SORTS.map((s) => (
              <option key={s} value={s}>
                {t(`sort_${s}`)}
              </option>
            ))}
          </PillSelect>
        </div>
      </div>

      <div className="flex min-h-11 items-center justify-between gap-3">
        <p aria-live="polite" className="text-sm text-muted">
          {t.rich('resultCount', {
            count: results.length,
            b: (chunks) => <strong className="font-semibold text-ink">{chunks}</strong>,
          })}
        </p>
        {isFiltered(f) ? (
          <button
            type="button"
            onClick={clear}
            className="flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              className="size-4"
            >
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
            {t('clear')}
          </button>
        ) : null}
      </div>

      {results.length === 0 ? (
        <EmptyState
          title={t('noMatchTitle')}
          description={t('noMatchBody')}
          action={
            <button
              type="button"
              onClick={clear}
              className="mt-1 flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-ink hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {t('clear')}
            </button>
          }
        />
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((i) => (
            <li
              key={i.id}
              className="transition-[opacity,translate] duration-300 ease-out starting:translate-y-2 starting:opacity-0 motion-reduce:transition-none"
            >
              {cards[i.id]}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** native select ทรงแคปซูล (มือถือเปิดตัวเลือกของระบบ) — ไฮไลต์เมื่อเลือกค่าที่ไม่ใช่ "ทั้งหมด" */
function PillSelect({
  id,
  label,
  value,
  onChange,
  highlight = false,
  icon,
  className = '',
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  highlight?: boolean;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`relative min-w-0 ${className}`}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      {icon ? (
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="pointer-events-none absolute left-3.5 top-1/2 hidden size-4 -translate-y-1/2 text-muted sm:block"
        >
          {icon}
        </svg>
      ) : null}
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`min-h-11 w-full cursor-pointer appearance-none truncate rounded-full border py-2 pr-9 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:w-auto ${
          icon ? 'pl-4 sm:pl-10' : 'pl-4'
        } ${highlight ? 'border-primary bg-primary-soft text-primary' : 'border-line bg-surface text-ink hover:bg-surface-2'}`}
      >
        {children}
      </select>
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 ${highlight ? 'text-primary' : 'text-muted'}`}
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </div>
  );
}
