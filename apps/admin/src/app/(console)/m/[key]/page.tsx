import Link from 'next/link';
import { notFound } from 'next/navigation';

import { MODULES, moduleAccess, ROLE_INFO, rolesFor } from '@/lib/rbac-ui';
import { requireAdmin } from '@/lib/session';

export default async function ModulePage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const m = MODULES.find((x) => x.key === key);
  if (!m) notFound();
  const admin = await requireAdmin();
  const { level, notes } = moduleAccess(admin.roles, m);

  // ตรวจสิทธิ์ที่ server ก่อน render — เปิดลิงก์ตรงก็เข้าไม่ได้
  if (level === 'none') {
    return (
      <div className="flex max-w-xl flex-col gap-4 rounded-[1.5rem] border border-line bg-surface p-6">
        <span className="w-fit rounded-full bg-marquee-soft px-3 py-1 text-xs font-semibold text-danger">
          403 · ไม่มีสิทธิ์เข้าถึง
        </span>
        <h1 className="text-2xl font-bold tracking-tight">{m.label}</h1>
        <p className="text-muted">
          Role ของคุณ ({admin.roles.map((r) => ROLE_INFO[r].label).join(', ')}) มองไม่เห็นเมนูนี้
        </p>
        <p className="text-sm">
          <span className="font-semibold">Role ที่เข้าได้:</span>{' '}
          {rolesFor(m)
            .map((r) => ROLE_INFO[r].label)
            .join(', ')}
        </p>
        <Link
          href="/"
          className="inline-flex min-h-11 w-fit items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-ink hover:bg-primary/90"
        >
          กลับหน้าหลักหลังบ้าน
        </Link>
      </div>
    );
  }

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <header className="flex flex-col gap-2">
        <span className="text-xs font-semibold text-muted">{m.group}</span>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{m.label}</h1>
        <p className="text-muted">{m.desc}</p>
      </header>

      <div className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-5">
        <span className="text-sm font-semibold">สิทธิ์ของคุณในหน้านี้</span>
        <span
          className={`w-fit rounded-full px-3 py-1 text-sm font-semibold ${
            level === 'full' ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning'
          }`}
        >
          {level === 'full' ? 'สิทธิ์เต็ม' : `จำกัด: ${notes.join(' · ')}`}
        </span>
        {m.key === 'refunds' || m.key === 'result-review' ? (
          <span className="text-xs text-muted">
            หลักผู้ทำ ≠ ผู้อนุมัติ: อนุมัติงานที่ตัวเองสร้างไม่ได้ (รวม Super Admin)
          </span>
        ) : null}
      </div>

      <div className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">
        หน้าจริงของเมนูนี้จะเปิดใช้ใน Prompt {m.prompt} —
        ตอนนี้เป็นหน้าตัวอย่างสำหรับทดสอบสิทธิ์การมองเห็น
      </div>
    </div>
  );
}
