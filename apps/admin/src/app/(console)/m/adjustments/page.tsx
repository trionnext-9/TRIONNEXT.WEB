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
import {
  ADJUSTMENT_STATUS,
  EmptyExplain,
  Note,
  StatusPill,
  statusOptions,
} from '@/components/finance-ui';
import { adminApi } from '@/lib/admin-api';
import { dateTime, money } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface AdjustmentRow {
  id: string;
  user: { id: string; displayName: string | null };
  amountSatang: number;
  reason: string;
  status: string;
  maker: string | null;
  checker: string | null;
  makerIsChecker: boolean;
  hasLedger: boolean;
  createdAt: string;
  decidedAt: string | null;
}

interface LedgerTx {
  id: string;
  memo: string | null;
  referenceType: string;
  createdAt: string;
  entries: {
    id: string;
    direction: 'DEBIT' | 'CREDIT';
    amountSatang: number;
    account: string;
    owner: string;
  }[];
}

interface AdjustmentsRes {
  stats: {
    total: number;
    byStatus: Record<string, number>;
    awaitingApproval: number;
    creditSatang: number;
    debitSatang: number;
    ledgerTransactions: number;
  };
  data: AdjustmentRow[];
  ledger: LedgerTx[];
}

export default async function AdjustmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const ctx = await moduleContext('adjustments');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { status = '' } = await searchParams;
  const res = await adminApi<AdjustmentsRes>(
    `/admin/adjustments${status ? `?status=${encodeURIComponent(status)}` : ''}`,
  );

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader
        ctx={ctx}
        actions={
          <>
            <PendingAction label="สร้างคำขอปรับยอด" prompt="12" />
            <PendingAction label="อนุมัติ" prompt="12" variant="secondary" />
          </>
        }
      />
      <Note tone="warning" title="ผู้สร้าง ≠ ผู้อนุมัติ (Maker–Checker)">
        <p>
          ห้ามแก้ยอด Wallet ตรงๆ — การปรับยอดต้องมีเหตุผล สร้างโดยคนหนึ่งและอนุมัติโดยอีกคน
          เมื่ออนุมัติแล้วระบบจึงบันทึกรายการคู่ (debit = credit) ลง ledger
        </p>
      </Note>
      <StatGrid
        items={[
          { label: 'คำขอปรับยอดทั้งหมด', value: res.stats.total, tone: 'primary' },
          {
            label: 'รออนุมัติ',
            value: res.stats.awaitingApproval,
            tone: res.stats.awaitingApproval ? 'danger' : 'navy',
          },
          {
            label: 'เพิ่มยอด (อนุมัติแล้ว)',
            value: money(res.stats.creditSatang),
            hint: 'จาก 100 รายการล่าสุด',
          },
          {
            label: 'ลดยอด (อนุมัติแล้ว)',
            value: money(res.stats.debitSatang),
            hint: 'จาก 100 รายการล่าสุด',
          },
        ]}
      />

      <Section title="คำขอปรับยอด Wallet" sub="ล่าสุด 100 รายการ">
        <FilterTabs
          base="/m/adjustments"
          param="status"
          current={status}
          options={statusOptions(ADJUSTMENT_STATUS, res.stats.byStatus, res.stats.total, status)}
        />
        {res.data.length === 0 ? (
          <EmptyExplain title={status ? 'ไม่มีคำขอในสถานะนี้' : 'ยังไม่มีการปรับยอด Wallet'}>
            เมื่อ Finance สร้างคำขอปรับยอด (เช่น ชดเชยลูกค้า หรือแก้รายการผิด)
            จะแสดงที่นี่พร้อมเหตุผล ผู้สร้าง ผู้อนุมัติ และลิงก์ไปยังรายการใน ledger
          </EmptyExplain>
        ) : (
          <DataTable
            rows={res.data}
            rowKey={(a) => a.id}
            columns={[
              {
                key: 'user',
                label: 'ผู้ใช้',
                render: (a) => (
                  <span className="flex flex-col">
                    <span className="font-semibold">{a.user.displayName ?? a.user.id}</span>
                    <span className="text-xs text-muted">{dateTime(a.createdAt)}</span>
                  </span>
                ),
              },
              {
                key: 'amount',
                label: 'ยอด',
                align: 'right',
                render: (a) => (
                  <span
                    className={`tabular-nums font-semibold ${a.amountSatang < 0 ? 'text-danger' : 'text-success'}`}
                  >
                    {a.amountSatang > 0 ? '+' : ''}
                    {money(a.amountSatang)}
                  </span>
                ),
              },
              { key: 'reason', label: 'เหตุผล', wide: true, render: (a) => a.reason },
              {
                key: 'status',
                label: 'สถานะ',
                render: (a) => (
                  <span className="flex flex-col gap-1">
                    <StatusPill map={ADJUSTMENT_STATUS} value={a.status} />
                    {a.hasLedger ? (
                      <span className="text-xs text-muted">ลง ledger แล้ว</span>
                    ) : null}
                  </span>
                ),
              },
              {
                key: 'mc',
                label: 'ผู้สร้าง / ผู้อนุมัติ',
                wide: true,
                render: (a) =>
                  a.makerIsChecker ? (
                    <Pill tone="danger">ผิดกฎ: ผู้สร้าง = ผู้อนุมัติ</Pill>
                  ) : (
                    <span className="text-xs">
                      {a.maker ?? '–'} / {a.checker ?? 'ยังไม่อนุมัติ'}
                    </span>
                  ),
              },
            ]}
          />
        )}
      </Section>

      <Section title="รายการใน ledger ประเภทปรับยอด" sub="LedgerTransaction kind = ADJUSTMENT">
        {res.ledger.length === 0 ? (
          <EmptyExplain title="ยังไม่มีรายการปรับยอดใน ledger">
            รายการจะเกิดขึ้นเมื่อคำขอปรับยอดได้รับอนุมัติ — แต่ละรายการมี debit และ credit
            เท่ากันเสมอ
          </EmptyExplain>
        ) : (
          <ul className="flex flex-col gap-3">
            {res.ledger.map((tx) => (
              <li key={tx.id} className="rounded-2xl border border-line bg-surface p-4 text-sm">
                <div className="mb-2 flex flex-wrap justify-between gap-2">
                  <span className="font-semibold">{tx.memo ?? tx.referenceType}</span>
                  <span className="text-xs text-muted">{dateTime(tx.createdAt)}</span>
                </div>
                <ul className="flex flex-col gap-1">
                  {tx.entries.map((e) => (
                    <li key={e.id} className="flex justify-between gap-3 text-xs">
                      <span>
                        <Pill tone={e.direction === 'DEBIT' ? 'primary' : 'neutral'}>
                          {e.direction === 'DEBIT' ? 'Dr' : 'Cr'}
                        </Pill>{' '}
                        {e.account} · {e.owner}
                      </span>
                      <span className="tabular-nums">{money(e.amountSatang)}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
