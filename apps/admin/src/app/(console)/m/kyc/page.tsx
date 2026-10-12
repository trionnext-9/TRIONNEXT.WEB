import Link from 'next/link';

import {
  type Column,
  DataTable,
  FilterTabs,
  Forbidden,
  ModuleHeader,
  Section,
  StatGrid,
} from '@/components/admin-ui';
import { KYC_STATUS, PolicyNote, StatusPill, statusOptions } from '@/components/customers-ui';
import { adminApi } from '@/lib/admin-api';
import { dateTime } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface KycRow {
  id: string;
  status: string;
  documentType: string;
  nationalIdLast4: string;
  submittedAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  customer: { id: string; displayName: string; email: string | null };
}

export default async function KycPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const ctx = await moduleContext('kyc');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { status = '' } = await searchParams;
  const res = await adminApi<{ stats: Record<string, number>; data: KycRow[] }>(
    `/admin/kyc${status ? `?status=${encodeURIComponent(status)}` : ''}`,
  );
  const total = Object.values(res.stats).reduce((a, b) => a + b, 0);

  const columns: Column<KycRow>[] = [
    {
      key: 'customer',
      label: 'ลูกค้า',
      render: (k) => (
        <Link href={`/m/kyc/${k.id}`} className="flex flex-col hover:underline">
          <span className="font-semibold">{k.customer.displayName}</span>
          <span className="text-xs text-muted">{k.customer.email ?? '–'}</span>
        </Link>
      ),
    },
    {
      key: 'status',
      label: 'สถานะ',
      render: (k) => <StatusPill map={KYC_STATUS} value={k.status} />,
    },
    {
      key: 'doc',
      label: 'เอกสาร',
      wide: true,
      render: () => <span className="text-xs">บัตรประชาชน + เซลฟี่</span>,
    },
    {
      key: 'id',
      label: 'เลขบัตร',
      render: (k) => <span className="font-mono text-xs">•••• {k.nationalIdLast4}</span>,
    },
    { key: 'submitted', label: 'ส่งเมื่อ', wide: true, render: (k) => dateTime(k.submittedAt) },
    {
      key: 'reviewed',
      label: 'ตรวจโดย',
      wide: true,
      render: (k) =>
        k.reviewedAt ? (
          <span className="flex flex-col">
            <span>{k.reviewedBy ?? '–'}</span>
            <span className="text-xs text-muted">{dateTime(k.reviewedAt)}</span>
          </span>
        ) : (
          <span className="text-muted">ยังไม่ตรวจ</span>
        ),
    },
  ];

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader ctx={ctx} />
      <StatGrid
        items={[
          {
            label: 'รอตรวจ',
            value: res.stats.PENDING ?? 0,
            tone: res.stats.PENDING ? 'danger' : 'navy',
            hint: 'เก่าสุดขึ้นก่อนเมื่อกรอง “รอตรวจ”',
          },
          { label: 'ผ่านแล้ว', value: res.stats.APPROVED ?? 0, tone: 'primary' },
          { label: 'ไม่ผ่าน', value: res.stats.REJECTED ?? 0 },
          { label: 'คำขอทั้งหมด', value: total },
        ]}
      />
      <PolicyNote title="ข้อมูลส่วนบุคคล (PDPA)">
        เลขบัตรประชาชนแสดงเฉพาะ 4 ตัวท้าย · รูปบัตรและเซลฟี่อยู่ใน private bucket
        เปิดดูผ่านลิงก์ชั่วคราว ≤ 5 นาทีและบันทึก audit ทุกครั้ง (เปิดใช้ใน Prompt 03)
      </PolicyNote>
      <Section title="คิวตรวจ KYC" sub="คลิกชื่อลูกค้าเพื่อดูรายละเอียดคำขอ">
        <FilterTabs
          base="/m/kyc"
          param="status"
          current={status}
          options={statusOptions(
            {
              PENDING: KYC_STATUS.PENDING!,
              APPROVED: KYC_STATUS.APPROVED!,
              REJECTED: KYC_STATUS.REJECTED!,
            },
            res.stats,
            status,
            'ทั้งหมด',
            ['PENDING'],
          )}
        />
        <DataTable
          columns={columns}
          rows={res.data}
          rowKey={(k) => k.id}
          empty={
            status === 'PENDING'
              ? 'ไม่มีคำขอรอตรวจ — คำขอใหม่จากลูกค้าจะเข้าคิวนี้ทันที'
              : 'ยังไม่มีคำขอยืนยันตัวตนในสถานะนี้'
          }
        />
      </Section>
    </div>
  );
}
