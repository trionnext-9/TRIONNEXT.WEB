import {
  DataTable,
  Forbidden,
  ModuleHeader,
  PendingAction,
  Pill,
  Section,
  StatGrid,
} from '@/components/admin-ui';
import { InfoCard, SettingValue } from '@/components/system-ui';
import { adminApi } from '@/lib/admin-api';
import { dateTime } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface SettingItem {
  key: string;
  value: unknown;
  masked: boolean;
  description: string | null;
  default: unknown;
  isDefault: boolean | null;
  updatedAt: string;
  updatedBy: string | null;
}

interface SettingsRes {
  stats: { total: number; groups: number; changedFromDefault: number; masked: number };
  groups: { prefix: string; label: string; items: SettingItem[] }[];
}

const short = (v: unknown) => (typeof v === 'object' ? JSON.stringify(v) : String(v));

export default async function SettingsPage() {
  const ctx = await moduleContext('settings');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const res = await adminApi<SettingsRes>('/admin/system-settings');
  const s = res.stats;
  const maintenance = res.groups
    .flatMap((g) => g.items)
    .find((i) => i.key === 'system.maintenanceMode');

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader ctx={ctx} actions={<PendingAction label="แก้ไขค่า" prompt="03" />} />
      <StatGrid
        items={[
          { label: 'ค่าตั้งทั้งหมด', value: s.total, tone: 'primary', hint: `${s.groups} หมวด` },
          {
            label: 'ต่างจากค่าตั้งต้น',
            value: s.changedFromDefault,
            hint: 'เทียบกับ docs/05 §8',
          },
          {
            label: 'Maintenance mode',
            value: maintenance?.value === true ? 'เปิด' : 'ปิด',
            tone: maintenance?.value === true ? 'danger' : 'navy',
          },
          {
            label: 'ค่าที่ถูกซ่อน',
            value: s.masked,
            tone: s.masked ? 'danger' : 'navy',
            hint: 'secret ต้องไม่อยู่ใน DB',
          },
        ]}
      />
      <InfoCard title="ค่าเงินเก็บเป็นสตางค์">
        key ที่ลงท้าย <code className="font-mono">Satang</code> เป็นหน่วยสตางค์ (เช่น 20000 = ฿200)
        · secret ของ payment provider อยู่ใน env/vault ไม่ได้เก็บในตารางนี้ ·
        การแก้ไขทุกครั้งจะถูกบันทึกใน Audit log (Prompt 03)
      </InfoCard>
      {res.groups.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">
          ยังไม่มีค่าตั้งในระบบ — รัน seed เพื่อใส่ค่าตั้งต้นตาม docs/05 §8
        </p>
      ) : null}
      {res.groups.map((g) => (
        <Section key={g.prefix} title={g.label} sub={`${g.prefix}.* · ${g.items.length} ค่า`}>
          <DataTable
            rows={g.items}
            rowKey={(i) => i.key}
            columns={[
              {
                key: 'key',
                label: 'ค่าตั้ง',
                render: (i) => (
                  <span className="flex flex-col gap-0.5">
                    <span className="text-sm">{i.description ?? 'ไม่มีคำอธิบาย'}</span>
                    <span className="break-all font-mono text-xs text-muted">{i.key}</span>
                  </span>
                ),
              },
              {
                key: 'value',
                label: 'ค่าปัจจุบัน',
                render: (i) => <SettingValue value={i.value} masked={i.masked} />,
              },
              {
                key: 'default',
                label: 'เทียบค่าตั้งต้น',
                wide: true,
                render: (i) =>
                  i.isDefault == null ? (
                    <span className="text-xs text-muted">–</span>
                  ) : i.isDefault ? (
                    <Pill>ตามค่าตั้งต้น</Pill>
                  ) : (
                    <span className="flex flex-col gap-0.5">
                      <Pill tone="warning">ปรับแล้ว</Pill>
                      <span className="font-mono text-xs text-muted">เดิม {short(i.default)}</span>
                    </span>
                  ),
              },
              {
                key: 'updated',
                label: 'แก้ไขล่าสุด',
                wide: true,
                render: (i) => (
                  <span className="flex flex-col gap-0.5">
                    <span>{dateTime(i.updatedAt)}</span>
                    <span className="text-xs text-muted">
                      {i.updatedBy ?? 'ค่าเริ่มต้นจาก seed'}
                    </span>
                  </span>
                ),
              },
            ]}
          />
        </Section>
      ))}
    </div>
  );
}
