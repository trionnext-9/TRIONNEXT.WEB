-- รวม role OPS / AGENT / FINANCE / CONTENT / SUPPORT เป็น ADMIN (ผู้ใช้ขอ 2026-10-24)
-- แปลงข้อมูลเดิมก่อนเปลี่ยน enum: SUPER_ADMIN คงเดิม, role อื่นทั้งหมด → ADMIN (ไม่ซ้ำ)
-- (ALTER COLUMN ... USING ใช้ subquery ไม่ได้ จึงเพิ่มคอลัมน์ใหม่ → เติมค่า → สลับแทน)
CREATE TYPE "AdminRole_new" AS ENUM ('SUPER_ADMIN', 'ADMIN');

ALTER TABLE "admin_users" ADD COLUMN "roles_new" "AdminRole_new"[];

UPDATE "admin_users"
SET "roles_new" = COALESCE(
  (
    SELECT array_agg(DISTINCT (CASE WHEN r::text = 'SUPER_ADMIN' THEN 'SUPER_ADMIN' ELSE 'ADMIN' END)::"AdminRole_new")
    FROM unnest("roles") AS r
  ),
  '{}'
)
WHERE "roles" IS NOT NULL;

ALTER TABLE "admin_users" DROP COLUMN "roles";
ALTER TABLE "admin_users" RENAME COLUMN "roles_new" TO "roles";
DROP TYPE "AdminRole";
ALTER TYPE "AdminRole_new" RENAME TO "AdminRole";

-- เมนูหลังบ้านที่ SUPER_ADMIN ปิดไม่ให้ role เห็น/เข้า (ไม่มีแถว = เห็นตามตาราง RBAC)
CREATE TABLE "role_hidden_modules" (
    "role" "AdminRole" NOT NULL,
    "module_key" TEXT NOT NULL,
    "hidden_by_id" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_hidden_modules_pkey" PRIMARY KEY ("role","module_key"),
    -- SUPER_ADMIN เห็นทุกเมนูเสมอ — ด่านสุดท้ายกันถูกล็อกออกจากหน้าตั้งค่าสิทธิ์
    CONSTRAINT "role_hidden_modules_not_super_admin" CHECK ("role" <> 'SUPER_ADMIN')
);
