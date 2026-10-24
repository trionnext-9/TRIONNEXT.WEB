import {
  type Column,
  DataTable,
  Forbidden,
  ModuleHeader,
  Pill,
  Section,
} from '@/components/admin-ui';
import { RoleBadges } from '@/components/system-ui';
import {
  type TeamAdmin,
  type TeamDto,
  type TeamModule,
  TeamsEditor,
} from '@/components/team-visibility';
import { adminApi } from '@/lib/admin-api';
import { moduleContext } from '@/lib/module';

interface VisibilityRes {
  superAdmin: { label: string; summary: string; members: number; modules: number };
  modules: TeamModule[];
  teams: TeamDto[];
  admins: (TeamAdmin & { visible: string[] })[];
}

/**
 * สิทธิ์การมองเห็นแบบทีม (SUPER_ADMIN เท่านั้น — ผู้ใช้ขอ 2026-10-24)
 * ทีม (CRM, ACC, …) = ชุดเมนูที่เห็น + สมาชิก; บัญชี ADMIN เห็นเมนูของทุกทีมที่อยู่รวมกัน, ไม่มีทีม = ไม่เห็นเมนู
 */
export default async function RoleVisibilityPage() {
  const ctx = await moduleContext('role-visibility');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const res = await adminApi<VisibilityRes>('/admin/role-visibility');
  const label = new Map(res.modules.map((m) => [m.key, m.label]));
  const teamName = new Map(res.teams.map((t) => [t.id, t.name]));

  const columns: Column<VisibilityRes['admins'][number]>[] = [
    {
      key: 'account',
      label: 'บัญชี',
      render: (a) => (
        <span className="flex flex-col gap-0.5">
          <span className="font-semibold">{a.name}</span>
          <span className="break-all text-xs text-muted">{a.email}</span>
        </span>
      ),
    },
    {
      key: 'teams',
      label: 'ทีม',
      render: (a) =>
        a.teamIds.length ? (
          <span className="flex flex-wrap gap-1">
            {a.teamIds.map((id) => (
              <Pill key={id} tone="primary">
                {teamName.get(id)}
              </Pill>
            ))}
          </span>
        ) : (
          <Pill tone="warning">ไม่มีทีม</Pill>
        ),
    },
    {
      key: 'visible',
      label: 'เมนูที่เห็น',
      render: (a) =>
        a.visible.length ? (
          <details className="group">
            <summary className="cursor-pointer list-none whitespace-nowrap font-semibold text-primary [&::-webkit-details-marker]:hidden">
              {a.visible.length}/{res.modules.length} เมนู{' '}
              <span aria-hidden className="inline-block transition-transform group-open:rotate-90">
                ›
              </span>
            </summary>
            <p className="mt-1 max-w-md text-xs text-muted">
              {a.visible.map((k) => label.get(k)).join(' · ')}
            </p>
          </details>
        ) : (
          <span className="text-xs text-muted">ไม่เห็นเมนูหลังบ้าน</span>
        ),
    },
  ];

  return (
    <div className="flex max-w-4xl flex-col gap-10">
      <ModuleHeader ctx={ctx} />

      <Section
        title="บัญชีไหนเห็นเมนูอะไร"
        sub="บัญชี Admin เห็นเมนูของทุกทีมที่อยู่รวมกัน · ไม่อยู่ทีมใด = ไม่เห็นเมนูหลังบ้าน · เมนูที่ไม่เห็นเปิดลิงก์ตรงก็เข้าไม่ได้"
      >
        <DataTable
          columns={columns}
          rows={res.admins}
          rowKey={(a) => a.id}
          empty="ยังไม่มีบัญชี Admin ที่ใช้งานอยู่"
        />
        <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <RoleBadges roles={['SUPER_ADMIN']} />
          {res.superAdmin.members} คน — เห็นทุกเมนูเสมอ ({res.superAdmin.modules} เมนู) ไม่อยู่ในทีม
        </p>
      </Section>

      <Section
        title="ทีม"
        sub="เลือกสมาชิกและเปิด/ปิดเมนูของแต่ละทีม แล้วกดบันทึก — มีผลกับสมาชิกทันที (ลง Audit log)"
      >
        <TeamsEditor teams={res.teams} modules={res.modules} admins={res.admins} />
      </Section>
    </div>
  );
}
