import { Badge, Card, CardContent, CardHeader, CardTitle } from '@trionnext/ui';

// หน้า placeholder ของ prompt 00 — เมนูจริงตาม docs/01-sitemap.md §B มาใน prompt 03, 08, 14
const MODULES = [
  ['On-sale Planner', 'มอบหมายคำขอให้ทีมงาน + บัญชีที่ใช้กด', 'Prompt 08'],
  ['Agent Console', 'หน้าทำงานวันเปิดขาย: เงื่อนไข 1–4, เปิด credential, บันทึกผล', 'Prompt 08'],
  ['Result Review', 'Supervisor ตรวจผลก่อนตัด escrow (maker ≠ checker)', 'Prompt 08'],
  ['Event Listings', 'ลงงาน รอบ โซน ราคา capacity เวลาปิดรับ', 'Prompt 04'],
  ['Refund / Payout', 'Maker–Checker, batch export, upload สลิป', 'Prompt 12'],
  ['Audit Log', 'append-only ทุก admin action', 'Prompt 03'],
];

export default function AdminHome() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-10">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold">Trion Next Admin</h1>
        <Badge tone="marquee">Login + TOTP · Prompt 03</Badge>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MODULES.map(([title, body, when]) => (
          <Card key={title}>
            <CardHeader>
              <CardTitle>{title}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm text-muted">
              <p>{body}</p>
              <span className="font-mono text-xs">{when}</span>
            </CardContent>
          </Card>
        ))}
      </div>
    </main>
  );
}
