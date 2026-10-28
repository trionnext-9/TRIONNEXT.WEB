-- งานประกาศล่วงหน้า "เร็วๆ นี้" (ผู้ใช้ขอ 2026-10-26): ลูกค้าเห็นงานในหน้าเว็บ แต่ยังส่งคำขอฝากกดไม่ได้จนกว่า Admin เปิดรับ
-- DRAFT → COMING_SOON → OPEN · ถึง requestCloseAt แล้วยังไม่เปิดรับ → CLOSED (worker listing-close)
ALTER TYPE "ListingStatus" ADD VALUE 'COMING_SOON' BEFORE 'OPEN';
