import {
  type Column,
  DataTable,
  Forbidden,
  ModuleHeader,
  PendingAction,
  Pill,
  Section,
  StatGrid,
} from '@/components/admin-ui';
import { Note } from '@/components/ops-ui';
import { adminApi } from '@/lib/admin-api';
import { moduleContext } from '@/lib/module';

interface AccountRow {
  id: string;
  label: string;
  platform: { id: string; name: string };
  ownerNote: string | null;
  maxRequestsPerOnSale: number;
  isActive: boolean;
  credentialStored: boolean;
  jobsTotal: number;
  jobsWorking: number;
}

interface AccountsRes {
  scope: 'ALL' | 'VIA_CONSOLE';
  stats: { total: number; active: number; platforms: number; working: number };
  data: AccountRow[];
}

export default async function BookingAccountsPage() {
  const ctx = await moduleContext('booking-accounts');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const res = await adminApi<AccountsRes>('/admin/booking-accounts');
  const viaConsole = res.scope === 'VIA_CONSOLE';

  const columns: Column<AccountRow>[] = [
    {
      key: 'label',
      label: 'บัญชี',
      render: (a) => (
        <span className="flex flex-col">
          <span className="font-semibold">{a.label}</span>
          {a.ownerNote ? <span className="text-xs text-muted">{a.ownerNote}</span> : null}
        </span>
      ),
    },
    { key: 'platform', label: 'แพลตฟอร์ม', render: (a) => a.platform.name },
    {
      key: 'login',
      label: 'Username / รหัสผ่าน',
      wide: true,
      render: (a) => (
        <span className="flex flex-col">
          <span className="font-mono tracking-widest text-muted" aria-label="ซ่อนข้อมูลเข้าสู่ระบบ">
            ••••••••
          </span>
          <span className="text-xs text-muted">
            {a.credentialStored ? 'เข้ารหัสใน Vault' : 'ยังไม่ตั้งค่า'}
          </span>
        </span>
      ),
    },
    {
      key: 'jobs',
      label: 'งานที่กำลังใช้ / รับได้ต่อรอบ',
      align: 'center',
      render: (a) => (
        <span
          className={`tabular-nums ${a.jobsWorking > a.maxRequestsPerOnSale ? 'font-semibold text-danger' : ''}`}
        >
          {a.jobsWorking} / {a.maxRequestsPerOnSale}
        </span>
      ),
    },
    {
      key: 'total',
      label: 'งานทั้งหมด',
      align: 'center',
      wide: true,
      render: (a) => <span className="tabular-nums">{a.jobsTotal}</span>,
    },
    {
      key: 'status',
      label: 'สถานะ',
      render: (a) => (
        <Pill tone={a.isActive ? 'success' : 'neutral'}>{a.isActive ? 'ใช้งาน' : 'ปิดใช้'}</Pill>
      ),
    },
  ];

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader
        ctx={ctx}
        actions={
          viaConsole ? null : (
            <>
              <PendingAction label="เพิ่มบัญชี" prompt="06" />
              <PendingAction label="แก้ไข / ปิดใช้" prompt="06" variant="secondary" />
            </>
          )
        }
      />
      <Note>
        {viaConsole
          ? 'แสดงเฉพาะบัญชีที่ผูกกับงานที่คุณได้รับมอบหมาย · ใช้บัญชีผ่าน Agent Console เท่านั้น — '
          : 'OPS สร้าง/แก้บัญชีได้แต่อ่านรหัสผ่านไม่ได้ — '}
        username และรหัสผ่านเก็บเข้ารหัสใน Vault ไม่ส่งออกมาที่หน้าเว็บในทุกกรณี
      </Note>
      <StatGrid
        items={[
          { label: 'บัญชีทั้งหมด', value: res.stats.total, tone: 'primary' },
          { label: 'ใช้งานได้', value: res.stats.active },
          { label: 'แพลตฟอร์ม', value: res.stats.platforms },
          { label: 'กำลังใช้กับงาน', value: res.stats.working },
        ]}
      />
      <Section
        title="บัญชีบริษัทบนแพลตฟอร์มต้นทาง"
        sub="จำกัดจำนวนคำขอต่อบัญชีต่อรอบเปิดขายตาม limit ของแพลตฟอร์ม"
      >
        <DataTable
          columns={columns}
          rows={res.data}
          rowKey={(a) => a.id}
          empty={
            viaConsole
              ? 'ยังไม่มีบัญชีที่ผูกกับงานของคุณ'
              : 'ยังไม่มีบัญชีบริษัท — เพิ่มบัญชีสำหรับแพลตฟอร์มที่อนุญาตการกดด้วยบัญชีบริษัท'
          }
        />
      </Section>
    </div>
  );
}
