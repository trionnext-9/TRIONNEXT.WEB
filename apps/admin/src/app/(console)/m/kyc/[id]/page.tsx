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
import { KYC_STATUS, PolicyNote, StatusPill } from '@/components/customers-ui';
import { adminApi } from '@/lib/admin-api';
import { ApiError } from '@/lib/api';
import { date, dateTime } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface KycDetail {
  id: string;
  status: string;
  fullNameTh: string;
  fullNameEn: string | null;
  nationalIdLast4: string;
  dateOfBirth: string;
  rejectReason: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  retainUntil: string | null;
  documents: { kind: 'ID_CARD' | 'SELFIE'; available: boolean }[];
  customer: {
    id: string;
    displayName: string;
    email: string | null;
    phone: string | null;
    kycStatus: string;
    createdAt: string;
  };
  history: { id: string; status: string; submittedAt: string; rejectReason: string | null }[];
}

const DOC_LABEL = { ID_CARD: 'รูปบัตรประชาชน', SELFIE: 'เซลฟี่คู่บัตร' } as const;

export default async function KycDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await moduleContext('kyc');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { id } = await params;
  const k = await adminApi<KycDetail>(`/admin/kyc/${encodeURIComponent(id)}`).catch((err) => {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  });
  const pending = k.status === 'PENDING';

  return (
    <div className="flex max-w-5xl flex-col gap-8">
      <Link href="/m/kyc" className="w-fit text-sm font-semibold text-primary hover:underline">
        ← คิวตรวจ KYC
      </Link>
      <ModuleHeader
        ctx={ctx}
        actions={
          pending ? (
            <>
              <PendingAction label="อนุมัติ" prompt="03" />
              <PendingAction label="ปฏิเสธ" prompt="03" variant="danger" />
            </>
          ) : null
        }
      />
      <DetailList
        items={[
          {
            label: 'สถานะคำขอ',
            value: <StatusPill map={KYC_STATUS} value={k.status} />,
          },
          { label: 'ส่งเมื่อ', value: dateTime(k.submittedAt) },
          {
            label: 'ชื่อ-นามสกุล (ไทย)',
            value: <span className="font-semibold">{k.fullNameTh}</span>,
          },
          { label: 'ชื่อ-นามสกุล (อังกฤษ)', value: k.fullNameEn ?? '–' },
          {
            label: 'เลขบัตรประชาชน',
            value: <span className="font-mono">•••• {k.nationalIdLast4}</span>,
          },
          { label: 'วันเกิด', value: date(k.dateOfBirth) },
          {
            label: 'ผลการตรวจ',
            value: k.reviewedAt
              ? `${k.reviewedBy ?? '–'} · ${dateTime(k.reviewedAt)}`
              : 'ยังไม่ตรวจ',
          },
          {
            label: 'เหตุผลที่ไม่ผ่าน',
            value: k.rejectReason ?? '–',
          },
          {
            label: 'เก็บข้อมูลถึง (PDPA)',
            value: k.retainUntil ? date(k.retainUntil) : 'ยังไม่กำหนด',
          },
        ]}
      />

      <Section
        title="เอกสารยืนยันตัวตน"
        sub="ไฟล์อยู่ใน private bucket — เปิดได้ผ่านลิงก์ชั่วคราว ≤ 5 นาที และบันทึก audit ทุกครั้ง"
      >
        <ul className="grid gap-3 sm:grid-cols-2">
          {k.documents.map((d) => (
            <li
              key={d.kind}
              className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4"
            >
              <div
                aria-hidden
                className="flex h-28 items-center justify-center rounded-xl bg-surface-2 text-xs text-muted"
              >
                ซ่อนไว้จนกว่าจะขอเปิดดู
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold">{DOC_LABEL[d.kind]}</span>
                {d.available ? (
                  <PendingAction label="เปิดดูรูป" prompt="03" variant="secondary" />
                ) : (
                  <Pill tone="danger">ไม่มีไฟล์</Pill>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="ข้อมูลบัญชีลูกค้า">
        <DetailList
          items={[
            {
              label: 'ชื่อที่แสดง',
              value: (
                <Link
                  href={`/m/users/${k.customer.id}`}
                  className="font-semibold text-primary hover:underline"
                >
                  {k.customer.displayName}
                </Link>
              ),
            },
            { label: 'อีเมล', value: k.customer.email ?? '–' },
            { label: 'โทรศัพท์', value: k.customer.phone ?? '–' },
            {
              label: 'สถานะ KYC ของบัญชี',
              value: <StatusPill map={KYC_STATUS} value={k.customer.kycStatus} />,
            },
            { label: 'สมัครเมื่อ', value: date(k.customer.createdAt) },
          ]}
        />
      </Section>

      <Section title="คำขอก่อนหน้าของลูกค้ารายนี้">
        <DataTable
          rows={k.history}
          rowKey={(h) => h.id}
          empty="นี่คือคำขอแรกของลูกค้ารายนี้"
          columns={[
            { key: 'at', label: 'ส่งเมื่อ', render: (h) => dateTime(h.submittedAt) },
            {
              key: 'status',
              label: 'สถานะ',
              render: (h) => <StatusPill map={KYC_STATUS} value={h.status} />,
            },
            { key: 'reason', label: 'เหตุผล', render: (h) => h.rejectReason ?? '–' },
          ]}
        />
      </Section>

      <PolicyNote title="ก่อนตัดสิน">
        ตรวจชื่อ-วันเกิดกับรูปบัตร และใบหน้าในเซลฟี่ให้ตรงกัน ·
        การอนุมัติ/ปฏิเสธจะส่งแจ้งเตือนลูกค้าและบันทึก audit (เปิดใช้ใน Prompt 03)
      </PolicyNote>
    </div>
  );
}
