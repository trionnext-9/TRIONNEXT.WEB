import Link from 'next/link';

import { groupsOf, MODULES, moduleAccess, ROLE_INFO } from '@/lib/rbac-ui';
import { requireAdmin } from '@/lib/session';

export default async function Dashboard() {
  const admin = await requireAdmin();
  const rows = MODULES.map((m) => ({ m, ...moduleAccess(admin.roles, m, admin.hiddenModules) }));
  const visible = rows.filter((r) => r.level !== 'none');
  const hidden = rows.filter((r) => r.level === 'none');

  return (
    <div className="flex max-w-5xl flex-col gap-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">สวัสดี {admin.name}</h1>
        {admin.roles.map((r) => (
          <p key={r} className="max-w-[65ch] text-muted">
            <span className="font-semibold text-ink">{ROLE_INFO[r].label}:</span>{' '}
            {ROLE_INFO[r].summary}
          </p>
        ))}
      </header>

      {admin.roles.includes('ADMIN') &&
      !admin.roles.includes('SUPER_ADMIN') &&
      !admin.teams.length ? (
        <p className="max-w-[65ch] rounded-2xl bg-warning-soft px-4 py-3 text-sm text-warning">
          บัญชีของคุณยังไม่อยู่ทีมใด จึงยังไม่เห็นเมนูหลังบ้าน — ติดต่อ Super Admin ให้ใส่ทีม (เช่น
          CRM, ACC)
        </p>
      ) : null}

      <section aria-labelledby="visible-title" className="flex flex-col gap-4">
        <h2 id="visible-title" className="text-lg font-semibold">
          เมนูที่คุณเห็น <span className="text-muted tabular-nums">({visible.length})</span>
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map(({ m, level, notes }) => (
            <li key={m.key}>
              <Link
                href={`/m/${m.key}`}
                className="flex h-full flex-col gap-2 rounded-2xl border border-line bg-surface p-4 transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-primary"
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{m.label}</span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                      level === 'full'
                        ? 'bg-success-soft text-success'
                        : 'bg-warning-soft text-warning'
                    }`}
                  >
                    {level === 'full' ? 'เต็ม' : 'จำกัด'}
                  </span>
                </span>
                <span className="text-sm text-muted">{m.desc}</span>
                {notes.length ? (
                  <span className="text-xs text-warning">{notes.join(' · ')}</span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {hidden.length ? (
        <section aria-labelledby="hidden-title" className="flex flex-col gap-3">
          <h2 id="hidden-title" className="text-lg font-semibold">
            เมนูที่ Role นี้มองไม่เห็น{' '}
            <span className="text-muted tabular-nums">({hidden.length})</span>
          </h2>
          <p className="text-sm text-muted">
            ซ่อนจากเมนูแล้ว และถ้าเปิดลิงก์ตรงก็จะเจอหน้า &quot;ไม่มีสิทธิ์เข้าถึง&quot;
          </p>
          {Object.entries(groupsOf(hidden.map((h) => h.m))).map(([group, mods]) => (
            <div key={group} className="flex flex-wrap items-center gap-2">
              <span className="w-28 shrink-0 text-xs font-semibold text-muted">{group}</span>
              {mods.map((m) => (
                <Link
                  key={m.key}
                  href={`/m/${m.key}`}
                  className="inline-flex min-h-9 items-center rounded-full border border-dashed border-line px-3 text-xs text-muted line-through decoration-line hover:text-ink"
                >
                  {m.label}
                </Link>
              ))}
            </div>
          ))}
        </section>
      ) : null}
    </div>
  );
}
