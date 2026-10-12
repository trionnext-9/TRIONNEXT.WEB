import {
  Empty,
  Forbidden,
  ModuleHeader,
  PendingAction,
  Pill,
  Section,
  StatGrid,
} from '@/components/admin-ui';
import { BOOKING_METHOD, DELIVERY_METHOD, Note } from '@/components/ops-ui';
import { adminApi } from '@/lib/admin-api';
import { moduleContext } from '@/lib/module';

interface PlatformRow {
  id: string;
  name: string;
  website: string;
  supportsTransfer: boolean;
  allowedMethods: string[];
  deliveryMethods: string[];
  termsNote: string | null;
  isActive: boolean;
  listings: number;
  openListings: number;
  limitPerAccount: { min: number; max: number } | null;
  bookingAccounts: number;
  activeBookingAccounts: number;
}

interface PlatformsRes {
  stats: { total: number; active: number; transferable: number };
  data: PlatformRow[];
}

export default async function PlatformsPage() {
  const ctx = await moduleContext('platforms');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const res = await adminApi<PlatformsRes>('/admin/platforms');

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader
        ctx={ctx}
        actions={
          <>
            <PendingAction label="เพิ่มแพลตฟอร์ม" prompt="04" />
            <PendingAction label="แก้ไขเงื่อนไข" prompt="04" variant="secondary" />
          </>
        }
      />
      <Note>
        บันทึกให้ชัดว่าแต่ละแพลตฟอร์มอนุญาตการกดแบบไหน —
        การกดแทนหรือใช้บัญชีลูกค้าอาจขัดเงื่อนไขของบางแพลตฟอร์ม ควรให้ที่ปรึกษากฎหมายตรวจก่อนเปิดใช้
      </Note>
      <StatGrid
        items={[
          { label: 'แพลตฟอร์มทั้งหมด', value: res.stats.total, tone: 'primary' },
          { label: 'ใช้งานอยู่', value: res.stats.active },
          { label: 'โอนบัตรได้', value: res.stats.transferable },
          { label: 'โอนไม่ได้', value: res.stats.total - res.stats.transferable },
        ]}
      />
      <Section
        title="แพลตฟอร์มต้นทาง"
        sub="วิธีกดที่อนุญาต · วิธีส่งมอบ · ข้อจำกัดที่ทีมงานต้องรู้"
      >
        {res.data.length === 0 ? (
          <Empty text="ยังไม่มีแพลตฟอร์ม — เพิ่มแพลตฟอร์มขายบัตรต้นทางก่อนสร้างงาน" />
        ) : (
          <ul className="grid gap-4 lg:grid-cols-2">
            {res.data.map((p) => (
              <li
                key={p.id}
                className="flex flex-col gap-4 rounded-[1.5rem] border border-line bg-surface p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-col">
                    <span className="text-lg font-bold">{p.name}</span>
                    <a
                      href={p.website}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="break-all text-xs text-primary hover:underline"
                    >
                      {p.website}
                    </a>
                  </div>
                  <span className="flex flex-wrap gap-1">
                    <Pill tone={p.isActive ? 'success' : 'neutral'}>
                      {p.isActive ? 'ใช้งาน' : 'ปิดใช้'}
                    </Pill>
                    <Pill tone={p.supportsTransfer ? 'primary' : 'danger'}>
                      {p.supportsTransfer ? 'โอนบัตรได้' : 'โอนบัตรไม่ได้'}
                    </Pill>
                  </span>
                </div>
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  <div className="flex flex-col gap-1">
                    <dt className="text-xs font-semibold text-muted">วิธีกดที่อนุญาต</dt>
                    <dd className="flex flex-wrap gap-1">
                      {p.allowedMethods.length
                        ? p.allowedMethods.map((m) => <Pill key={m}>{BOOKING_METHOD[m] ?? m}</Pill>)
                        : '–'}
                    </dd>
                  </div>
                  <div className="flex flex-col gap-1">
                    <dt className="text-xs font-semibold text-muted">วิธีส่งมอบ</dt>
                    <dd className="flex flex-wrap gap-1">
                      {p.deliveryMethods.length
                        ? p.deliveryMethods.map((m) => (
                            <Pill key={m}>{DELIVERY_METHOD[m] ?? m}</Pill>
                          ))
                        : '–'}
                    </dd>
                  </div>
                  <div className="flex flex-col gap-1">
                    <dt className="text-xs font-semibold text-muted">Limit ใบต่อบัญชี (ตามงาน)</dt>
                    <dd className="tabular-nums">
                      {p.limitPerAccount
                        ? p.limitPerAccount.min === p.limitPerAccount.max
                          ? `${p.limitPerAccount.min} ใบ`
                          : `${p.limitPerAccount.min}–${p.limitPerAccount.max} ใบ`
                        : '–'}
                    </dd>
                  </div>
                  <div className="flex flex-col gap-1">
                    <dt className="text-xs font-semibold text-muted">งาน · บัญชีบริษัท</dt>
                    <dd className="tabular-nums">
                      {p.listings} งาน (เปิด {p.openListings}) · {p.activeBookingAccounts}/
                      {p.bookingAccounts} บัญชี
                    </dd>
                  </div>
                </dl>
                {p.termsNote ? (
                  <p className="rounded-xl bg-surface-2 px-3 py-2 text-sm">
                    <span className="font-semibold">ข้อจำกัด: </span>
                    {p.termsNote}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
