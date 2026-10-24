-- สิทธิ์การมองเห็นแบบทีม (ผู้ใช้ขอ 2026-10-24): แทนการปิดเมนูราย role (role_hidden_modules)
-- ADMIN เห็นเฉพาะเมนูที่ทีมที่ตัวเองอยู่เปิดให้ (หลายทีม = รวมกัน, ไม่มีทีม = ไม่เห็นเมนูหลังบ้าน); SUPER_ADMIN เห็นทุกเมนู
DROP TABLE "role_hidden_modules";

CREATE TABLE "admin_teams" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "admin_teams_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "admin_teams_name_key" ON "admin_teams"("name");

CREATE TABLE "admin_team_modules" (
    "team_id" TEXT NOT NULL,
    "module_key" TEXT NOT NULL,

    CONSTRAINT "admin_team_modules_pkey" PRIMARY KEY ("team_id","module_key")
);
ALTER TABLE "admin_team_modules" ADD CONSTRAINT "admin_team_modules_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "admin_teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "admin_team_members" (
    "team_id" TEXT NOT NULL,
    "admin_id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_team_members_pkey" PRIMARY KEY ("team_id","admin_id")
);
CREATE INDEX "admin_team_members_admin_id_idx" ON "admin_team_members"("admin_id");
ALTER TABLE "admin_team_members" ADD CONSTRAINT "admin_team_members_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "admin_teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "admin_team_members" ADD CONSTRAINT "admin_team_members_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "admin_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ทีมเริ่มต้น (ผู้ใช้เลือก 2026-10-24) — Super Admin แก้เมนู/สมาชิก/ชื่อ หรือเพิ่ม-ลบทีมได้ภายหลัง
INSERT INTO "admin_teams" ("id", "name", "description", "updated_at") VALUES
  ('team_crm', 'CRM', 'ดูแลลูกค้า: คำขอ ส่งมอบบัตร ผู้ใช้/KYC การจองเช่า ฝากขาย ข้อพิพาท ออเดอร์ คืนเงิน แจ้งเตือน', CURRENT_TIMESTAMP),
  ('team_acc', 'ACC', 'บัญชี/การเงิน: ออเดอร์ การชำระเงิน คืนเงิน Payout กระทบยอด ปรับยอด Wallet รายงาน Audit log', CURRENT_TIMESTAMP);

INSERT INTO "admin_team_modules" ("team_id", "module_key") VALUES
  ('team_crm', 'requests'), ('team_crm', 'deliveries'), ('team_crm', 'tickets'),
  ('team_crm', 'users'), ('team_crm', 'kyc'), ('team_crm', 'rental-bookings'),
  ('team_crm', 'resale-listings'), ('team_crm', 'disputes'), ('team_crm', 'orders'),
  ('team_crm', 'refunds'), ('team_crm', 'notifications'),
  ('team_acc', 'orders'), ('team_acc', 'payments'), ('team_acc', 'refunds'),
  ('team_acc', 'payouts'), ('team_acc', 'reconciliation'), ('team_acc', 'adjustments'),
  ('team_acc', 'reports'), ('team_acc', 'audit-log');
