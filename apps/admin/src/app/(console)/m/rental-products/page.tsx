import {
  type Column,
  DataTable,
  FilterTabs,
  Forbidden,
  ModuleHeader,
  PendingAction,
  Pill,
  Section,
  StatGrid,
} from '@/components/admin-ui';
import { PRODUCT_TYPE } from '@/components/customers-ui';
import { adminApi } from '@/lib/admin-api';
import { money } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface ProductRow {
  id: string;
  slug: string;
  name: string;
  brand: string;
  type: string;
  tiers: { days: number; priceSatang: number }[];
  extraDaySatang: number;
  depositSatang: number;
  replacementValueSatang: number;
  isActive: boolean;
  imageCount: number;
  updatedAt: string;
  units: { available: number; total: number };
  accessories: { id: string; name: string; pricePerDaySatang: number }[];
}

export default async function RentalProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const ctx = await moduleContext('rental-products');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { type = '' } = await searchParams;
  const res = await adminApi<{
    stats: {
      products: number;
      active: number;
      unitsTotal: number;
      unitsAvailable: number;
      byType: Record<string, number>;
    };
    data: ProductRow[];
  }>(`/admin/rental-products${type ? `?type=${encodeURIComponent(type)}` : ''}`);

  const columns: Column<ProductRow>[] = [
    {
      key: 'name',
      label: 'รุ่น',
      render: (p) => (
        <span className="flex flex-col gap-1">
          <span className="font-semibold">{p.name}</span>
          <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
            {p.brand} · {PRODUCT_TYPE[p.type] ?? p.type}
            {p.isActive ? null : <Pill tone="neutral">ปิดการแสดง</Pill>}
          </span>
        </span>
      ),
    },
    {
      key: 'tiers',
      label: 'ค่าเช่าตามจำนวนวัน',
      render: (p) => (
        <ul className="flex min-w-36 flex-col gap-0.5 whitespace-nowrap text-xs tabular-nums">
          {p.tiers.map((t) => (
            <li key={t.days} className="flex justify-between gap-3">
              <span className="text-muted">{t.days} วัน</span>
              <span className="font-semibold">{money(t.priceSatang)}</span>
            </li>
          ))}
          <li className="flex justify-between gap-3">
            <span className="text-muted">วันถัดไป</span>
            <span>+{money(p.extraDaySatang)}</span>
          </li>
        </ul>
      ),
    },
    {
      key: 'deposit',
      label: 'มัดจำ',
      align: 'right',
      wide: true,
      render: (p) => (
        <span className="flex flex-col tabular-nums">
          <span className="font-semibold">{money(p.depositSatang)}</span>
          <span className="text-xs text-muted">
            มูลค่าเครื่อง {money(p.replacementValueSatang)}
          </span>
        </span>
      ),
    },
    {
      key: 'units',
      label: 'เครื่องว่าง / ทั้งหมด',
      align: 'center',
      render: (p) => (
        <span
          className={`font-semibold tabular-nums ${p.units.available === 0 ? 'text-danger' : 'text-ink'}`}
        >
          {p.units.available} / {p.units.total}
        </span>
      ),
    },
    {
      key: 'acc',
      label: 'อุปกรณ์เสริมที่ใช้ร่วมได้',
      wide: true,
      render: (p) =>
        p.accessories.length ? (
          <ul className="flex flex-wrap gap-1">
            {p.accessories.map((a) => (
              <li key={a.id}>
                <Pill tone="neutral">
                  {a.name} · {money(a.pricePerDaySatang)}/วัน
                </Pill>
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-muted">–</span>
        ),
    },
  ];

  const typeOptions = [
    { value: '', label: 'ทั้งหมด', count: res.stats.products },
    ...Object.entries(res.stats.byType).map(([k, n]) => ({
      value: k,
      label: PRODUCT_TYPE[k] ?? k,
      count: n,
    })),
  ];

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader ctx={ctx} actions={<PendingAction label="เพิ่มรุ่น" prompt="11" />} />
      <StatGrid
        items={[
          { label: 'รุ่นในแคตตาล็อก', value: res.stats.products, tone: 'primary' },
          { label: 'เปิดให้เช่า', value: res.stats.active },
          {
            label: 'เครื่องพร้อมให้เช่า',
            value: res.stats.unitsAvailable,
            hint: `จากทั้งหมด ${res.stats.unitsTotal} เครื่อง (ไม่รวมปลดระวาง)`,
          },
          { label: 'ประเภท', value: Object.keys(res.stats.byType).length },
        ]}
      />
      <Section
        title="รุ่นที่ให้เช่า"
        sub="ราคาจริงคำนวณที่ server ตอนจอง · จำนวนเครื่องนับเฉพาะที่ยังไม่ปลดระวาง"
      >
        <FilterTabs base="/m/rental-products" param="type" current={type} options={typeOptions} />
        <DataTable
          columns={columns}
          rows={res.data}
          rowKey={(p) => p.id}
          empty="ยังไม่มีรุ่นในประเภทนี้ — เมื่อเพิ่มรุ่นจะเห็นราคา 1/3/7 วัน มัดจำ และจำนวนเครื่องที่นี่"
        />
      </Section>
    </div>
  );
}
