import { type AdminRoleName } from '@trionnext/shared';

import {
  type Column,
  DataTable,
  Forbidden,
  ModuleHeader,
  PendingAction,
  Pill,
  Section,
  StatGrid,
} from '@/components/admin-ui';
import { RoleBadges } from '@/components/system-ui';
import { adminApi } from '@/lib/admin-api';
import { date, dateTime } from '@/lib/format';
import { moduleContext } from '@/lib/module';
import { ROLE_INFO } from '@/lib/rbac-ui';

interface AdminRow {
  id: string;
  name: string;
  email: string;
  roles: string[];
  isActive: boolean;
  totpEnabled: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  assignedRequests: number;
  auditEntries: number;
}

interface AdminsRes {
  stats: {
    total: number;
    active: number;
    totpEnabled: number;
    superAdmins: number;
    byRole: Record<string, number>;
  };
  data: AdminRow[];
}

export default async function AdminsPage() {
  const ctx = await moduleContext('admins');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const res = await adminApi<AdminsRes>('/admin/admins');
  const s = res.stats;
  const noTotp = s.total - s.totpEnabled;

  const columns: Column<AdminRow>[] = [
    {
      key: 'name',
      label: 'ทีมงาน',
      render: (a) => (
        <span className="flex flex-col gap-0.5">
          <span className="font-semibold">
            {a.name}
            {a.id === ctx.admin.id ? <span className="ml-1 text-xs text-muted">(คุณ)</span> : null}
          </span>
          <span className="break-all text-xs text-muted">{a.email}</span>
        </span>
      ),
    },
    { key: 'roles', label: 'Role', render: (a) => <RoleBadges roles={a.roles} /> },
    {
      key: 'status',
      label: 'สถานะ',
      render: (a) =>
        a.isActive ? <Pill tone="success">ใช้งาน</Pill> : <Pill tone="danger">ปิดบัญชี</Pill>,
    },
    {
      key: 'totp',
      label: 'TOTP (2FA)',
      wide: true,
      render: (a) =>
        a.totpEnabled ? (
          <Pill tone="primary">ตั้งแล้ว</Pill>
        ) : (
          <Pill tone="warning">ยังไม่ตั้ง</Pill>
        ),
    },
    {
      key: 'work',
      label: 'งานที่รับ / log',
      align: 'center',
      wide: true,
      render: (a) => (
        <span className="tabular-nums">
          {a.assignedRequests} / {a.auditEntries}
        </span>
      ),
    },
    { key: 'login', label: 'เข้าใช้ล่าสุด', wide: true, render: (a) => dateTime(a.lastLoginAt) },
    { key: 'created', label: 'เพิ่มเมื่อ', wide: true, render: (a) => date(a.createdAt) },
  ];

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader
        ctx={ctx}
        actions={
          <>
            <PendingAction label="เชิญทีมงาน" prompt="03" />
            <PendingAction label="เปลี่ยน role / ปิดบัญชี" prompt="03" variant="secondary" />
          </>
        }
      />
      <StatGrid
        items={[
          { label: 'ทีมงานทั้งหมด', value: s.total, tone: 'primary', hint: `ใช้งาน ${s.active}` },
          { label: 'Super Admin', value: s.superAdmins },
          { label: 'ตั้ง TOTP แล้ว', value: `${s.totpEnabled}/${s.total}` },
          {
            label: 'ยังไม่ตั้ง TOTP',
            value: noTotp,
            tone: noTotp ? 'danger' : 'navy',
            hint: 'ทีมงานทุกคนต้องเปิด 2FA',
          },
        ]}
      />
      <Section
        title="รายชื่อทีมงาน"
        sub="ไม่แสดงรหัสผ่านหรือ TOTP secret · สิทธิ์ถูกตรวจจาก DB ทุก request (ถอด role มีผลทันที)"
      >
        <DataTable columns={columns} rows={res.data} rowKey={(a) => a.id} empty="ยังไม่มีทีมงาน" />
      </Section>
      <Section title="Role ในระบบ" sub="จำนวนทีมงานที่ใช้งานอยู่ในแต่ละ role">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(Object.keys(ROLE_INFO) as AdminRoleName[]).map((r) => (
            <li
              key={r}
              className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <RoleBadges roles={[r]} />
                <span className="text-sm font-semibold tabular-nums">{s.byRole[r] ?? 0} คน</span>
              </div>
              <p className="text-xs text-muted">{ROLE_INFO[r].summary}</p>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
