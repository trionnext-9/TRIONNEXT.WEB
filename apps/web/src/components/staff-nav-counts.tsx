'use client';

import { CountBadge } from '@trionnext/ui';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from 'react';

type Counts = Record<string, number>;
const StaffNavCountsContext = createContext<Counts>({});

/**
 * จำนวนงานค้างต่อเมนูหลังบ้าน (ตัวเลขสีแดงบนแถบเมนูทีมงาน — ผู้ใช้ขอ 2026-10-28) ใช้ร่วมกันทั้งแถบข้างและเมนู ☰
 * ดึงใหม่ทุก 30 วิขณะแท็บเปิดอยู่ · ทุกครั้งที่เปลี่ยนหน้า · เมื่อกลับมาที่แท็บ — หน้าตา/จังหวะเดียวกับแถบของหลังบ้าน
 */
export function StaffNavCountsProvider({
  initial,
  load,
  children,
}: {
  initial: Counts;
  load: () => Promise<Counts | null>;
  children: ReactNode;
}) {
  const [counts, setCounts] = useState(initial);
  const pathname = usePathname();
  const firstPath = useRef(pathname);

  useEffect(() => {
    if (pathname === firstPath.current) return;
    firstPath.current = pathname;
    void load().then((c) => c && setCounts(c));
  }, [pathname, load]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') void load().then((c) => c && setCounts(c));
    };
    const id = setInterval(refresh, 30_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [load]);

  return <StaffNavCountsContext.Provider value={counts}>{children}</StaffNavCountsContext.Provider>;
}

/** ไม่มี provider (ลูกค้า/ผู้ชมทั่วไป) = ไม่แสดงอะไร */
export function StaffNavCount({ moduleKey, active = false }: { moduleKey: string; active?: boolean }) {
  const t = useTranslations('nav');
  const n = useContext(StaffNavCountsContext)[moduleKey] ?? 0;
  return <CountBadge count={n} label={t('pendingCount', { n })} onAccent={active} />;
}
