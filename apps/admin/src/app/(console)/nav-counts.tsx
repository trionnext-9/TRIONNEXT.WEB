'use client';

import { CountBadge } from '@trionnext/ui';
import { usePathname } from 'next/navigation';
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from 'react';

type Counts = Record<string, number>;
const NavCountsContext = createContext<Counts>({});

/**
 * จำนวนงานค้างต่อเมนู (ตัวเลขสีแดงบนแถบเมนู — ผู้ใช้ขอ 2026-10-28)
 * เริ่มจากค่าที่ layout ดึงมา แล้วดึงใหม่: ทุก 30 วิขณะแท็บเปิดอยู่ · ทุกครั้งที่เปลี่ยนหน้า (เช่น เพิ่งอนุมัติ/มอบหมาย) · เมื่อกลับมาที่แท็บ
 */
export function NavCountsProvider({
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

  return <NavCountsContext.Provider value={counts}>{children}</NavCountsContext.Provider>;
}

export function NavCount({ moduleKey, active = false }: { moduleKey: string; active?: boolean }) {
  const n = useContext(NavCountsContext)[moduleKey] ?? 0;
  return <CountBadge count={n} label={`ค้าง ${n} รายการ`} onAccent={active} />;
}
