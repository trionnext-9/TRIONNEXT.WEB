import {
  DataTable,
  FilterTabs,
  Forbidden,
  ModuleHeader,
  PendingAction,
  Pill,
  Section,
  StatGrid,
} from '@/components/admin-ui';
import { Period, ScheduleTag } from '@/components/system-ui';
import { adminApi } from '@/lib/admin-api';
import { date, dateTime } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface BannerRow {
  id: string;
  title: string;
  placement: string;
  sortOrder: number;
  linkUrl: string | null;
  hasMobileImage: boolean;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  schedule: string;
}

interface PageRow {
  id: string;
  kind: string;
  slug: string;
  locale: string;
  title: string;
  version: string;
  publishedAt: string | null;
  createdAt: string;
  bodyChars: number;
  isCurrent: boolean;
}

interface FaqRow {
  id: string;
  category: string;
  slug: string;
  locale: string;
  title: string;
  sortOrder: number;
  isPublished: boolean;
  updatedAt: string;
}

interface ContentRes {
  stats: {
    banners: number;
    bannersLive: number;
    bannersUpcoming: number;
    bannersExpired: number;
    pages: number;
    faq: number;
    faqPublished: number;
  };
  banners: BannerRow[];
  pages: PageRow[];
  faq: FaqRow[];
}

const PLACEMENT: Record<string, string> = {
  HOME_HERO: 'หน้าแรก · Hero',
  HOME_STRIP: 'หน้าแรก · แถบ',
  RENTAL_TOP: 'เช่ากล้อง · บนสุด',
};
const KIND: Record<string, string> = { LEGAL: 'กฎหมาย', PAGE: 'หน้าทั่วไป', CAMPAIGN: 'แคมเปญ' };
const FAQ_CAT: Record<string, string> = {
  agent: 'กดบัตรแทน',
  rental: 'เช่ากล้อง',
  resale: 'ฝากขาย',
  account: 'บัญชี',
  payment: 'การชำระเงิน',
};

const BANNER_TABS = ['LIVE', 'UPCOMING', 'EXPIRED', 'INACTIVE'] as const;

export default async function ContentPage({
  searchParams,
}: {
  searchParams: Promise<{ banner?: string }>;
}) {
  const ctx = await moduleContext('content');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { banner = '' } = await searchParams;
  const bf = (BANNER_TABS as readonly string[]).includes(banner) ? banner : '';
  const res = await adminApi<ContentRes>('/admin/content');
  const s = res.stats;
  const banners = bf ? res.banners.filter((b) => b.schedule === bf) : res.banners;

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader
        ctx={ctx}
        actions={
          <>
            <PendingAction label="เพิ่ม Banner" prompt="05" />
            <PendingAction label="แก้หน้าเนื้อหา" prompt="05" variant="secondary" />
          </>
        }
      />
      <StatGrid
        items={[
          {
            label: 'Banner กำลังแสดง',
            value: s.bannersLive,
            tone: 'primary',
            hint: `จากทั้งหมด ${s.banners}`,
          },
          { label: 'Banner ตั้งเวลาไว้', value: s.bannersUpcoming },
          { label: 'หน้าเนื้อหา / legal', value: s.pages },
          { label: 'บทความ FAQ', value: s.faq, hint: `เผยแพร่ ${s.faqPublished}` },
        ]}
      />

      <Section
        title="Banner"
        sub="แสดงเฉพาะช่วงเวลาที่ตั้งไว้ · หมดเวลาแล้วระบบไม่แสดงหน้าเว็บอัตโนมัติ"
      >
        <FilterTabs
          base="/m/content"
          param="banner"
          current={bf}
          options={[
            { value: '', label: 'ทั้งหมด', count: s.banners },
            { value: 'LIVE', label: 'กำลังแสดง', count: s.bannersLive },
            { value: 'UPCOMING', label: 'ตั้งเวลาไว้', count: s.bannersUpcoming },
            { value: 'EXPIRED', label: 'หมดเวลา', count: s.bannersExpired },
            {
              value: 'INACTIVE',
              label: 'ปิดอยู่',
              count: res.banners.filter((b) => b.schedule === 'INACTIVE').length,
            },
          ]}
        />
        <DataTable
          rows={banners}
          rowKey={(b) => b.id}
          empty={bf ? 'ไม่มี Banner ในสถานะนี้' : 'ยังไม่มี Banner'}
          columns={[
            {
              key: 'title',
              label: 'Banner',
              render: (b) => (
                <span className="flex flex-col gap-0.5">
                  <span className="font-semibold">{b.title}</span>
                  {b.linkUrl ? (
                    <span className="break-all font-mono text-xs text-muted">{b.linkUrl}</span>
                  ) : null}
                </span>
              ),
            },
            {
              key: 'placement',
              label: 'ตำแหน่ง',
              wide: true,
              render: (b) => (
                <span className="flex flex-col gap-0.5">
                  <span>{PLACEMENT[b.placement] ?? b.placement}</span>
                  <span className="text-xs text-muted">
                    ลำดับ {b.sortOrder} · {b.hasMobileImage ? 'มีภาพมือถือ' : 'ใช้ภาพเดียวกัน'}
                  </span>
                </span>
              ),
            },
            {
              key: 'period',
              label: 'ช่วงเวลา',
              wide: true,
              render: (b) => <Period from={b.startsAt} to={b.endsAt} />,
            },
            { key: 'schedule', label: 'สถานะ', render: (b) => <ScheduleTag state={b.schedule} /> },
          ]}
        />
      </Section>

      <Section
        title="หน้าเนื้อหา & เอกสารกฎหมาย"
        sub="หน้า legal เก็บแยกตาม version — “ใช้อยู่” คือ version ล่าสุดที่เผยแพร่แล้ว"
      >
        <DataTable
          rows={res.pages}
          rowKey={(p) => p.id}
          empty="ยังไม่มีหน้าเนื้อหา"
          columns={[
            {
              key: 'title',
              label: 'หน้า',
              render: (p) => (
                <span className="flex flex-col gap-0.5">
                  <span className="font-semibold">{p.title}</span>
                  <span className="font-mono text-xs text-muted">
                    /{p.slug} · {p.locale.toUpperCase()}
                  </span>
                </span>
              ),
            },
            { key: 'kind', label: 'ประเภท', wide: true, render: (p) => KIND[p.kind] ?? p.kind },
            {
              key: 'version',
              label: 'Version',
              render: (p) => (
                <span className="flex flex-wrap items-center gap-1">
                  <span className="font-mono text-xs font-semibold">{p.version}</span>
                  {p.isCurrent ? <Pill tone="success">ใช้อยู่</Pill> : null}
                </span>
              ),
            },
            {
              key: 'published',
              label: 'เผยแพร่',
              wide: true,
              render: (p) =>
                p.publishedAt ? dateTime(p.publishedAt) : <Pill tone="warning">ฉบับร่าง</Pill>,
            },
            {
              key: 'len',
              label: 'ความยาว',
              align: 'right',
              wide: true,
              render: (p) => (
                <span className="tabular-nums">{p.bodyChars.toLocaleString('th-TH')} ตัวอักษร</span>
              ),
            },
          ]}
        />
      </Section>

      <Section title="FAQ" sub="เรียงตามหมวดและลำดับที่แสดงในศูนย์ช่วยเหลือ">
        <DataTable
          rows={res.faq}
          rowKey={(f) => f.id}
          empty="ยังไม่มีบทความ FAQ"
          columns={[
            {
              key: 'title',
              label: 'คำถาม',
              render: (f) => (
                <span className="flex flex-col gap-0.5">
                  <span className="font-semibold">{f.title}</span>
                  <span className="font-mono text-xs text-muted">
                    {f.slug} · {f.locale.toUpperCase()}
                  </span>
                </span>
              ),
            },
            {
              key: 'cat',
              label: 'หมวด',
              render: (f) => <Pill tone="primary">{FAQ_CAT[f.category] ?? f.category}</Pill>,
            },
            {
              key: 'order',
              label: 'ลำดับ',
              align: 'center',
              wide: true,
              render: (f) => <span className="tabular-nums">{f.sortOrder}</span>,
            },
            {
              key: 'pub',
              label: 'สถานะ',
              render: (f) =>
                f.isPublished ? <Pill tone="success">เผยแพร่</Pill> : <Pill>ซ่อน</Pill>,
            },
            { key: 'at', label: 'แก้ไขล่าสุด', wide: true, render: (f) => date(f.updatedAt) },
          ]}
        />
      </Section>
    </div>
  );
}
