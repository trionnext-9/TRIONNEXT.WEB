import { type AdminRoleName, isAdminRole } from '@trionnext/shared';
import { EmptyState } from '@trionnext/ui';
import { type Metadata } from 'next';

import { demoLogin } from '@/lib/actions';
import { api } from '@/lib/api';
import { groupsOf, MODULES, moduleAccessForRole, ROLE_INFO } from '@/lib/rbac-ui';

export const metadata: Metadata = { title: 'Demo Mode · Trion Next Admin' };

interface DemoAdmin {
  id: string;
  email: string;
  name: string;
  roles: string[];
}

/** สิ่งที่ลูกค้าเห็นบนหน้าเว็บ (ฝั่งลูกค้าไม่มี role ย่อย — ต่างกันแค่ยืนยันตัวตนแล้วหรือยัง) */
const CUSTOMER_SEES = [
  'ฝากกดบัตร',
  'เช่ากล้อง',
  'ซื้อบัตรต่อ',
  'ขายบัตรต่อ (ต้องยืนยันตัวตน)',
  'คำขอ / บัตร / การเช่าของฉัน',
];

function Mark({ level, notes }: { level: 'full' | 'limited' | 'none'; notes: string[] }) {
  if (level === 'full') return <span className="font-semibold text-success">✓</span>;
  if (level === 'limited')
    return (
      <span className="inline-flex flex-col items-center gap-0.5">
        <span className="font-semibold text-warning">◐</span>
        <span className="max-w-32 text-[11px] leading-tight text-muted">{notes.join(' · ')}</span>
      </span>
    );
  return <span className="text-line">–</span>;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string }>;
}) {
  const { expired } = await searchParams;
  const res = await api<{ data: DemoAdmin[] }>('/dev/admins', { revalidate: false }).catch(
    () => null,
  );
  const webLogin = `${process.env.WEB_URL ?? 'http://localhost:3002'}/login`;

  if (!res) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <EmptyState
          title="Demo Mode ปิดอยู่"
          description="เปิดได้เฉพาะเครื่อง dev ที่ตั้ง DEV_LOGIN_ENABLED=true (ห้ามเปิดใน production)"
        />
      </main>
    );
  }

  const staff = res.data
    .map((a) => ({ ...a, role: a.roles.find(isAdminRole) }))
    .filter((a): a is DemoAdmin & { role: AdminRoleName } => a.role !== undefined);
  const roles = staff.map((s) => s.role);
  const groups = groupsOf(MODULES);

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-10">
      <header className="flex flex-col gap-3">
        <span className="flex w-fit items-center gap-2 rounded-full bg-marquee-soft px-3 py-1 text-xs font-semibold text-danger">
          <span aria-hidden className="size-2 rounded-full bg-danger" />
          Demo Mode — สำหรับทดลอง ไม่ต้องใช้รหัสผ่าน/TOTP
        </span>
        <h1 className="text-3xl font-bold tracking-tight">เลือก Role เพื่อทดลองเข้าระบบ</h1>
        <p className="max-w-[65ch] text-muted">
          แต่ละ Role เห็นเมนูต่างกันตามตารางสิทธิ์ (docs/06 §4) และ API ตรวจสิทธิ์ซ้ำที่ server
          ทุกครั้ง — ลองเข้าหลาย Role แล้วเทียบได้
        </p>
        {expired ? (
          <p className="w-fit rounded-xl bg-warning-soft px-3 py-2 text-sm text-warning">
            เซสชันหมดอายุ กรุณาเลือก Role อีกครั้ง
          </p>
        ) : null}
      </header>

      <section aria-labelledby="roles-title" className="flex flex-col gap-4">
        <h2 id="roles-title" className="sr-only">
          Role ทั้งหมด
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {staff.map((s) => {
            const visible = MODULES.map((m) => ({ m, ...moduleAccessForRole(s.role, m) })).filter(
              (x) => x.level !== 'none',
            );
            const info = ROLE_INFO[s.role];
            return (
              <li
                key={s.id}
                className="flex flex-col gap-4 rounded-[1.5rem] border border-line bg-surface p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span
                      className={`w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold ${info.tone}`}
                    >
                      {info.label}
                    </span>
                    <span className="font-semibold">{s.name}</span>
                    <span className="truncate text-xs text-muted">{s.email}</span>
                  </div>
                  <span className="shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold tabular-nums">
                    {visible.length}/{MODULES.length} เมนู
                  </span>
                </div>
                <p className="text-sm text-muted">{info.summary}</p>
                <details className="group text-sm">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 font-semibold text-primary">
                    <span aria-hidden className="transition-transform group-open:rotate-90">
                      ›
                    </span>
                    สิทธิ์การมองเห็น
                  </summary>
                  <ul className="mt-1 flex flex-wrap gap-1.5">
                    {visible.map(({ m, level, notes }) => (
                      <li
                        key={m.key}
                        title={notes.join(' · ') || undefined}
                        className={`rounded-full px-2.5 py-1 text-xs ${level === 'full' ? 'bg-primary-soft text-primary' : 'border border-dashed border-line text-muted'}`}
                      >
                        {m.label}
                        {level === 'limited' ? ' (จำกัด)' : ''}
                      </li>
                    ))}
                  </ul>
                </details>
                <form action={demoLogin} className="mt-auto">
                  <input type="hidden" name="email" value={s.email} />
                  <button
                    type="submit"
                    className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-ink hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    เข้าสู่ระบบเป็น {info.label}
                  </button>
                </form>
              </li>
            );
          })}

          {/* ลูกค้า: ใช้หน้าเว็บลูกค้า ไม่ได้เข้าหลังบ้าน */}
          <li className="flex flex-col gap-4 rounded-[1.5rem] border border-dashed border-primary/40 bg-primary-soft/40 p-5">
            <div className="flex flex-col gap-1">
              <span className="w-fit rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold text-primary ring-1 ring-primary/30">
                ลูกค้า
              </span>
              <span className="font-semibold">มินตรา · กฤต · พลอย</span>
              <span className="text-xs text-muted">
                บัญชีทดลอง 3 คน (ยืนยันตัวตนแล้ว / ยังไม่ยืนยัน)
              </span>
            </div>
            <p className="text-sm text-muted">ใช้หน้าเว็บลูกค้า ไม่เห็นหลังบ้านเลย</p>
            <ul className="flex flex-wrap gap-1.5 text-xs">
              {CUSTOMER_SEES.map((c) => (
                <li key={c} className="rounded-full bg-surface px-2.5 py-1 text-primary">
                  {c}
                </li>
              ))}
            </ul>
            <a
              href={webLogin}
              className="mt-auto inline-flex min-h-11 w-full items-center justify-center rounded-full border border-primary bg-surface px-5 text-sm font-semibold text-primary hover:bg-primary-soft"
            >
              เข้าหน้าเว็บลูกค้า ↗
            </a>
          </li>
        </ul>
      </section>

      <section aria-labelledby="matrix-title" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="matrix-title" className="text-xl font-bold tracking-tight">
            ตารางสิทธิ์การมองเห็นของแต่ละ Role
          </h2>
          <p className="text-sm text-muted">
            <span className="font-semibold text-success">✓</span> เต็ม ·{' '}
            <span className="font-semibold text-warning">◐</span> จำกัด (มีเงื่อนไขใต้เครื่องหมาย) ·{' '}
            <span>–</span> มองไม่เห็นเมนู · งานเงินและผลการกดบัตรใช้หลักผู้ทำ ≠ ผู้อนุมัติ (Super
            Admin ก็อนุมัติงานตัวเองไม่ได้)
          </p>
        </div>
        <div className="overflow-x-auto rounded-[1.5rem] border border-line">
          <table className="w-full min-w-[52rem] border-collapse text-sm">
            <thead className="bg-surface-2">
              <tr>
                <th scope="col" className="px-4 py-3 text-left font-semibold">
                  เมนู
                </th>
                {roles.map((r) => (
                  <th key={r} scope="col" className="px-2 py-3 text-center font-semibold">
                    {ROLE_INFO[r].label}
                  </th>
                ))}
              </tr>
            </thead>
            {Object.entries(groups).map(([group, mods]) => (
              <tbody key={group}>
                <tr>
                  <th
                    colSpan={roles.length + 1}
                    scope="colgroup"
                    className="bg-surface px-4 pb-1 pt-4 text-left text-xs font-semibold text-muted"
                  >
                    {group}
                  </th>
                </tr>
                {mods.map((m) => (
                  <tr key={m.key} className="border-t border-line">
                    <th scope="row" className="px-4 py-2.5 text-left font-medium">
                      {m.label}
                    </th>
                    {roles.map((r) => (
                      <td key={r} className="px-2 py-2.5 text-center align-top">
                        <Mark {...moduleAccessForRole(r, m)} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </section>
    </main>
  );
}
