# Prompt 01 — Database Schema, Migrations & Seed

## Goal
สร้าง Prisma schema ครบทุกโมดูล + constraint ระดับ DB ที่กัน oversell/double booking + seed ข้อมูลทดสอบ

## Context
- `CLAUDE.md` (§2 กฎเงิน, ความถูกต้องของข้อมูล)
- `docs/03-data-model.md` (ทั้งไฟล์)
- `docs/05-business-rules.md` §8 System Settings
- `docs/02-architecture.md` §8 (รายการ seed)

## Tasks
1. คัดลอก schema จาก `03-data-model.md` §3 ไปที่ `packages/db/prisma/schema.prisma` แล้วรัน `prisma validate` / `prisma format` แก้จนผ่าน (ถ้าต้องเปลี่ยนโครงสร้างจากเอกสาร → อธิบายเหตุผลและแก้เอกสารด้วย)
2. สร้าง migration แรก แล้วเพิ่ม migration SQL สำหรับ constraint ใน §4 ทุกข้อ (extension `btree_gist`, `pg_trgm`)
3. สร้าง PostgreSQL sequences และ helper `nextDocumentNo(type)` สำหรับ orderNo/requestNo/bookingNo/payoutNo ตาม §5
4. `packages/db` export: Prisma client singleton, type helpers, `withTransaction(fn, { isolationLevel })`
5. `packages/shared/state-machines/`: นิยาม transition table ของ BookingRequest, EventListing, Order, Payment, Refund, Ticket, Rental, Resale, Dispute, KYC, Payout ตาม `05-business-rules.md` + ฟังก์ชัน `assertTransition(machine, from, to)` + unit test ครบทุกแถว และกรณีห้าม
6. Seed (`packages/db/prisma/seed.ts`, idempotent รันซ้ำได้):
   - System settings ทุก key ใน §8
   - Admin 6 คน (1 ต่อ role) password `Admin#1234` + TOTP secret พิมพ์ใน console
   - Source platform 2 แห่ง (โอนบัตรได้ / ต้องใช้บัญชีลูกค้า) + บัญชีบริษัท 3 บัญชี (ข้อมูลปลอม เข้ารหัสด้วย vault key ของ dev)
   - Event listing 4 งาน: เปิดรับ, ใกล้เต็ม, เต็ม+waitlist, ปิดรับแล้ว (แต่ละงาน 2 รอบ × 3 โซน)
   - Booking request ตัวอย่างทุกสถานะหลัก (CONFIRMED, ASSIGNED, NEEDS_CUSTOMER_DECISION, SECURED, DELIVERED, FAILED) พร้อมเงื่อนไข 1–4
   - Branch 1 สาขา, กล้อง/เลนส์/มือถือ 10 รุ่น × 2–3 units, accessories 5 รายการ
   - ผู้ใช้ทดสอบ 3 คน (ผ่าน KYC แล้ว 1 คน, มีบัตรในมือ 1 คน)
   - Resale listings 5 รายการ (สถานะต่างกัน), coupons 3 แบบ, banners 3 อัน
7. Integration test ด้วย Testcontainers: ยืนยันว่า constraint ทำงานจริง (confirmed_count เกิน capacity → error; rental ทับช่วงเวลา → error; preference rank 5 → error; audit_logs UPDATE → error)

## Acceptance criteria
- [ ] `pnpm db:migrate && pnpm db:seed` บน DB ว่างสำเร็จ และรัน seed ซ้ำไม่ error
- [ ] Integration test ของ constraint หลัก (listing capacity, rental overlap, resale active ticket, preference rank, audit append-only) ผ่าน
- [ ] State machine test ครอบคลุมทุก transition ที่อนุญาต + ตัวอย่างที่ห้ามอย่างน้อย 3 กรณีต่อ machine
- [ ] `pnpm db:studio` เห็นข้อมูล seed ครบ

## Finish
อัปเดต `docs/progress.md`; ถ้า schema ต่างจากเอกสาร ให้แก้ `docs/03-data-model.md` ใน PR เดียวกัน
