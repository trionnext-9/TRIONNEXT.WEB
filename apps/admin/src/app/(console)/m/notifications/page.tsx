import {
  type Column,
  DataTable,
  FilterTabs,
  Forbidden,
  ModuleHeader,
  PendingAction,
  Pill,
  type PillTone,
  Section,
  StatGrid,
} from '@/components/admin-ui';
import { InfoCard } from '@/components/system-ui';
import { adminApi } from '@/lib/admin-api';
import { dateTime } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface CatalogRow {
  key: string;
  sample: string;
  channels: string;
  category: string;
  inDb: boolean;
  dbTitle: string | null;
  updatedAt: string | null;
  sent: number;
}

interface NotificationsRes {
  stats: {
    catalogSize: number;
    templatesInDb: number;
    totalSent: number;
    unread: number;
    marketingConsentUsers: number;
    deliveries: Record<string, number>;
  };
  catalog: CatalogRow[];
  extraTemplates: {
    key: string;
    category: string;
    title: string | null;
    updatedAt: string;
    sent: number;
  }[];
}

const CATEGORY: Record<string, { label: string; tone: PillTone; note: string }> = {
  TRANSACTIONAL: {
    label: 'ธุรกรรม',
    tone: 'primary',
    note: 'ปิดไม่ได้ (ลูกค้าปิดได้เฉพาะช่องทาง Push/LINE)',
  },
  REMINDER: { label: 'เตือนความจำ', tone: 'warning', note: 'ลูกค้าเลือกปิดได้' },
  MARKETING: { label: 'การตลาด', tone: 'danger', note: 'ส่งเฉพาะผู้ที่ยินยอมรับข่าวสาร' },
};

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const ctx = await moduleContext('notifications');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { category = '' } = await searchParams;
  const cat = CATEGORY[category] ? category : '';
  const res = await adminApi<NotificationsRes>('/admin/notifications');
  const s = res.stats;
  const rows = cat ? res.catalog.filter((c) => c.category === cat) : res.catalog;
  const countOf = (c: string) => res.catalog.filter((r) => r.category === c).length;
  const failed = s.deliveries.FAILED ?? 0;

  const columns: Column<CatalogRow>[] = [
    {
      key: 'key',
      label: 'Template',
      render: (c) => (
        <span className="flex flex-col gap-1">
          <span className="font-mono text-xs font-semibold">{c.key}</span>
          <span className="text-sm">{c.dbTitle ?? c.sample}</span>
        </span>
      ),
    },
    { key: 'channels', label: 'ช่องทาง default', wide: true, render: (c) => c.channels },
    {
      key: 'category',
      label: 'ประเภท',
      render: (c) => (
        <Pill tone={CATEGORY[c.category]?.tone}>{CATEGORY[c.category]?.label ?? c.category}</Pill>
      ),
    },
    {
      key: 'source',
      label: 'ข้อความ',
      wide: true,
      render: (c) =>
        c.inDb ? (
          <span className="flex flex-col gap-0.5">
            <Pill tone="success">แก้ไขแล้วในระบบ</Pill>
            <span className="text-xs text-muted">{dateTime(c.updatedAt)}</span>
          </span>
        ) : (
          <Pill>ค่าตั้งต้นตามเอกสาร</Pill>
        ),
    },
    {
      key: 'sent',
      label: 'ส่งแล้ว',
      align: 'right',
      wide: true,
      render: (c) => <span className="tabular-nums">{c.sent.toLocaleString('th-TH')}</span>,
    },
  ];

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader
        ctx={ctx}
        actions={<PendingAction label="แก้ไข template" prompt="10" variant="secondary" />}
      />
      <StatGrid
        items={[
          { label: 'Template ในแคตตาล็อก', value: s.catalogSize, tone: 'primary' },
          {
            label: 'แจ้งเตือนที่ส่งแล้ว',
            value: s.totalSent.toLocaleString('th-TH'),
            hint: `ยังไม่อ่าน ${s.unread.toLocaleString('th-TH')}`,
          },
          {
            label: 'ส่งไม่สำเร็จ (ทุกช่องทาง)',
            value: failed,
            tone: failed ? 'danger' : 'navy',
            hint: `สำเร็จ ${s.deliveries.SENT ?? 0} · รอคิว ${s.deliveries.QUEUED ?? 0}`,
          },
          {
            label: 'ผู้ยินยอมรับข่าวสาร',
            value: s.marketingConsentUsers.toLocaleString('th-TH'),
            hint: 'กลุ่มเป้าหมาย Broadcast',
          },
        ]}
      />
      <InfoCard
        title="Broadcast ส่งได้เฉพาะผู้ที่ยินยอมรับข่าวสาร (PDPA)"
        actions={<PendingAction label="สร้าง Broadcast" prompt="10" />}
      >
        ตอนนี้มีผู้ใช้ที่ consent ล่าสุดประเภท MARKETING เป็น “ยินยอม” อยู่{' '}
        <strong className="tabular-nums">{s.marketingConsentUsers.toLocaleString('th-TH')}</strong>{' '}
        คน — ผู้ที่ถอนความยินยอมหรือบัญชีถูกระงับจะไม่ได้รับ broadcast
        {s.marketingConsentUsers === 0 ? ' (ยังไม่มีผู้ยินยอม จึงยังส่งไม่ได้)' : ''}
      </InfoCard>
      <Section
        title="แคตตาล็อกการแจ้งเตือน"
        sub={`ตาม docs/05 §7 · Template ที่แก้ไขในระบบแล้ว ${s.templatesInDb} รายการ · ตัวแก้ template เปิดใช้ใน Prompt 10`}
      >
        <FilterTabs
          base="/m/notifications"
          param="category"
          current={cat}
          options={[
            { value: '', label: 'ทั้งหมด', count: res.catalog.length },
            ...Object.entries(CATEGORY).map(([value, c]) => ({
              value,
              label: c.label,
              count: countOf(value),
            })),
          ]}
        />
        {cat ? <p className="text-xs text-muted">{CATEGORY[cat]?.note}</p> : null}
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(c) => c.key}
          empty="ไม่มี template ในประเภทนี้"
        />
      </Section>
      {res.extraTemplates.length ? (
        <Section title="Template อื่นในระบบ" sub="มีในฐานข้อมูลแต่ไม่อยู่ในแคตตาล็อกของเอกสาร">
          <DataTable
            rows={res.extraTemplates}
            rowKey={(t) => t.key}
            columns={[
              {
                key: 'key',
                label: 'Template',
                render: (t) => <span className="font-mono text-xs">{t.key}</span>,
              },
              { key: 'title', label: 'หัวข้อ', render: (t) => t.title ?? '–' },
              {
                key: 'category',
                label: 'ประเภท',
                render: (t) => (
                  <Pill tone={CATEGORY[t.category]?.tone}>
                    {CATEGORY[t.category]?.label ?? t.category}
                  </Pill>
                ),
              },
              { key: 'at', label: 'แก้ไขล่าสุด', wide: true, render: (t) => dateTime(t.updatedAt) },
            ]}
          />
        </Section>
      ) : null}
    </div>
  );
}
