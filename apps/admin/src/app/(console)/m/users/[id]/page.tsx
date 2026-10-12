import Link from 'next/link';
import { notFound } from 'next/navigation';

import {
  DataTable,
  DetailList,
  Forbidden,
  ModuleHeader,
  PendingAction,
  Pill,
  Section,
} from '@/components/admin-ui';
import { adminApi } from '@/lib/admin-api';
import { ApiError } from '@/lib/api';
import { dateTime, money } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface UserDetail {
  id: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  phoneVerified: boolean;
  emailVerified: boolean;
  kycStatus: string;
  status: string;
  locale: string;
  createdAt: string;
  lastLoginAt: string | null;
  logins: string[];
  orders: { id: string; orderNo: string; status: string; totalSatang: number; createdAt: string }[];
  requests: { id: string; requestNo: string; status: string; createdAt: string }[];
}

export default async function UserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await moduleContext('users');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { id } = await params;
  const u = await adminApi<UserDetail>(`/admin/users/${encodeURIComponent(id)}`).catch((err) => {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  });

  return (
    <div className="flex max-w-5xl flex-col gap-8">
      <Link href="/m/users" className="w-fit text-sm font-semibold text-primary hover:underline">
        ← ผู้ใช้ทั้งหมด
      </Link>
      <ModuleHeader
        ctx={ctx}
        actions={
          ctx.level === 'full' ? (
            <PendingAction label="ระงับบัญชี" prompt="03" variant="danger" />
          ) : null
        }
      />
      <DetailList
        items={[
          { label: 'ชื่อ', value: <span className="font-semibold">{u.displayName}</span> },
          { label: 'อีเมล', value: `${u.email ?? '–'}${u.emailVerified ? ' ✓' : ''}` },
          { label: 'โทรศัพท์', value: `${u.phone ?? '–'}${u.phoneVerified ? ' ✓' : ''}` },
          {
            label: 'KYC',
            value: (
              <Pill tone={u.kycStatus === 'APPROVED' ? 'success' : 'neutral'}>{u.kycStatus}</Pill>
            ),
          },
          {
            label: 'สถานะบัญชี',
            value: <Pill tone={u.status === 'ACTIVE' ? 'primary' : 'danger'}>{u.status}</Pill>,
          },
          { label: 'วิธีเข้าสู่ระบบ', value: u.logins.join(', ') || '–' },
          { label: 'สมัครเมื่อ', value: dateTime(u.createdAt) },
          { label: 'เข้าใช้ล่าสุด', value: dateTime(u.lastLoginAt) },
        ]}
      />
      <Section title="คำขอฝากกดล่าสุด">
        <DataTable
          rows={u.requests}
          rowKey={(r) => r.id}
          empty="ยังไม่มีคำขอ"
          columns={[
            {
              key: 'no',
              label: 'เลขที่',
              render: (r) => <span className="font-mono text-xs">{r.requestNo}</span>,
            },
            { key: 'status', label: 'สถานะ', render: (r) => <Pill>{r.status}</Pill> },
            { key: 'at', label: 'สร้างเมื่อ', render: (r) => dateTime(r.createdAt) },
          ]}
        />
      </Section>
      <Section title="ออเดอร์ล่าสุด">
        <DataTable
          rows={u.orders}
          rowKey={(o) => o.id}
          empty="ยังไม่มีออเดอร์"
          columns={[
            {
              key: 'no',
              label: 'เลขที่',
              render: (o) => <span className="font-mono text-xs">{o.orderNo}</span>,
            },
            { key: 'status', label: 'สถานะ', render: (o) => <Pill>{o.status}</Pill> },
            {
              key: 'total',
              label: 'ยอด',
              align: 'right',
              render: (o) => <span className="tabular-nums">{money(o.totalSatang)}</span>,
            },
            { key: 'at', label: 'สร้างเมื่อ', render: (o) => dateTime(o.createdAt) },
          ]}
        />
      </Section>
    </div>
  );
}
