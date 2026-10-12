import Link from 'next/link';

import {
  type Column,
  DataTable,
  Forbidden,
  ModuleHeader,
  PendingAction,
  Pill,
  type PillTone,
  Section,
  StatGrid,
} from '@/components/admin-ui';
import { adminApi } from '@/lib/admin-api';
import { date, dateTime } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface UserRow {
  id: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  phoneVerified: boolean;
  kycStatus: string;
  status: string;
  createdAt: string;
  lastLoginAt: string | null;
  counts: { orders: number; requests: number; rentals: number; resales: number };
}

const KYC: Record<string, { label: string; tone: PillTone }> = {
  NONE: { label: 'ยังไม่ยืนยัน', tone: 'neutral' },
  PENDING: { label: 'รอตรวจ', tone: 'warning' },
  APPROVED: { label: 'ยืนยันแล้ว', tone: 'success' },
  REJECTED: { label: 'ไม่ผ่าน', tone: 'danger' },
};

/** ตัวอย่างอ้างอิงของหน้าเมนูหลังบ้าน: moduleContext → Forbidden → adminApi → ModuleHeader / StatGrid / DataTable / PendingAction */
export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const ctx = await moduleContext('users');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { q = '' } = await searchParams;
  const res = await adminApi<{
    stats: { total: number; kycApproved: number; suspended: number };
    data: UserRow[];
  }>(`/admin/users${q ? `?q=${encodeURIComponent(q)}` : ''}`);

  const columns: Column<UserRow>[] = [
    {
      key: 'name',
      label: 'ผู้ใช้',
      render: (u) => (
        <Link href={`/m/users/${u.id}`} className="flex flex-col hover:underline">
          <span className="font-semibold">{u.displayName}</span>
          <span className="text-xs text-muted">{u.email ?? '–'}</span>
        </Link>
      ),
    },
    {
      key: 'phone',
      label: 'โทรศัพท์',
      wide: true,
      render: (u) => (u.phone ? `${u.phone}${u.phoneVerified ? ' ✓' : ''}` : '–'),
    },
    {
      key: 'kyc',
      label: 'KYC',
      render: (u) => (
        <Pill tone={KYC[u.kycStatus]?.tone}>{KYC[u.kycStatus]?.label ?? u.kycStatus}</Pill>
      ),
    },
    {
      key: 'status',
      label: 'สถานะ',
      render: (u) => (
        <Pill tone={u.status === 'ACTIVE' ? 'primary' : 'danger'}>
          {u.status === 'ACTIVE' ? 'ใช้งาน' : u.status}
        </Pill>
      ),
    },
    {
      key: 'activity',
      label: 'คำขอ / ออเดอร์ / เช่า / ฝากขาย',
      wide: true,
      align: 'center',
      render: (u) => (
        <span className="tabular-nums">{`${u.counts.requests} / ${u.counts.orders} / ${u.counts.rentals} / ${u.counts.resales}`}</span>
      ),
    },
    { key: 'joined', label: 'สมัครเมื่อ', wide: true, render: (u) => date(u.createdAt) },
    { key: 'login', label: 'เข้าใช้ล่าสุด', wide: true, render: (u) => dateTime(u.lastLoginAt) },
  ];

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader
        ctx={ctx}
        actions={
          ctx.level === 'full' ? (
            <PendingAction label="ระงับบัญชี" prompt="03" variant="danger" />
          ) : null
        }
      />
      <StatGrid
        items={[
          { label: 'ผู้ใช้ทั้งหมด', value: res.stats.total, tone: 'primary' },
          { label: 'ยืนยันตัวตนแล้ว', value: res.stats.kycApproved },
          {
            label: 'ถูกระงับ',
            value: res.stats.suspended,
            tone: res.stats.suspended ? 'danger' : 'navy',
          },
          { label: 'ผลการค้นหา', value: res.data.length },
        ]}
      />
      <Section title="รายชื่อผู้ใช้" sub="เบอร์โทรแสดงเฉพาะ 4 ตัวท้าย · คลิกชื่อเพื่อดูรายละเอียด">
        <form className="flex max-w-md gap-2">
          <label htmlFor="q" className="sr-only">
            ค้นหาผู้ใช้
          </label>
          <input
            id="q"
            name="q"
            defaultValue={q}
            placeholder="ค้นหาชื่อหรืออีเมล"
            className="min-h-11 flex-1 rounded-full border border-line bg-surface px-4 text-sm focus-visible:outline-2 focus-visible:outline-primary"
          />
          <button
            type="submit"
            className="min-h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-ink"
          >
            ค้นหา
          </button>
        </form>
        <DataTable columns={columns} rows={res.data} rowKey={(u) => u.id} empty="ไม่พบผู้ใช้" />
      </Section>
    </div>
  );
}
