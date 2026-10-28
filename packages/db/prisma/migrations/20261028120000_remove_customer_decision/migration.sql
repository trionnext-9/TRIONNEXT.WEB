-- ตัดการเสนอทางเลือกออก (D18, ผู้ใช้ขอ 2026-10-28): กดไม่ได้ทั้ง 4 ข้อ = FAILED ทันที ไม่ถามลูกค้า
-- ข้อมูลเดิม: คำขอที่รอลูกค้าตอบทางเลือก → IN_PROGRESS ให้ทีมงานบันทึกผลใหม่ (ได้ตามเงื่อนไข หรือ FAILED → คืนค่าบัตรตามปกติ)
UPDATE "booking_requests" SET "status" = 'IN_PROGRESS' WHERE "status" = 'NEEDS_CUSTOMER_DECISION';
DELETE FROM "booking_attempts" WHERE "outcome" = 'ALTERNATIVE_OFFERED';
DELETE FROM "system_settings" WHERE "key" = 'agent.decisionTimeoutMinutes';

-- AlterEnum
BEGIN;
CREATE TYPE "BookingRequestStatus_new" AS ENUM ('DRAFT', 'QUOTE_PENDING', 'QUOTED', 'REJECTED', 'PENDING_PAYMENT', 'EXPIRED', 'CONFIRMED', 'CANCELLED', 'ASSIGNED', 'IN_PROGRESS', 'RESULT_SUBMITTED', 'SECURED', 'FAILED', 'DELIVERED', 'DISPUTED', 'COMPLETED', 'REFUNDED');
ALTER TABLE "public"."booking_requests" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "booking_requests" ALTER COLUMN "status" TYPE "BookingRequestStatus_new" USING ("status"::text::"BookingRequestStatus_new");
ALTER TYPE "BookingRequestStatus" RENAME TO "BookingRequestStatus_old";
ALTER TYPE "BookingRequestStatus_new" RENAME TO "BookingRequestStatus";
DROP TYPE "public"."BookingRequestStatus_old";
ALTER TABLE "booking_requests" ALTER COLUMN "status" SET DEFAULT 'DRAFT';
COMMIT;

-- AlterTable
ALTER TABLE "booking_attempts" DROP COLUMN "alternative_detail",
DROP COLUMN "customer_decision";

-- AlterTable
ALTER TABLE "booking_requests" DROP COLUMN "decision_deadline";
