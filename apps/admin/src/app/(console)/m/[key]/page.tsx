import { notFound } from 'next/navigation';

import { Forbidden } from '@/components/admin-ui';
import { MODULES, moduleAccess } from '@/lib/rbac-ui';
import { requireAdmin } from '@/lib/session';

export default async function ModulePage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const m = MODULES.find((x) => x.key === key);
  if (!m) notFound();
  const admin = await requireAdmin();
  const { level, notes } = moduleAccess(admin.roles, m, admin.hiddenModules);
  const hidden = admin.hiddenModules.includes(m.key);

  // ตรวจสิทธิ์ที่ server ก่อน render — เปิดลิงก์ตรงก็เข้าไม่ได้
  if (level === 'none')
    return <Forbidden ctx={{ admin, module: m, level, notes, roles: admin.roles, hidden }} />;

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
