# Progress Log

AI agent: อัปเดตไฟล์นี้ทุกครั้งที่จบ prompt (เพิ่มแถวบนสุด) · ห้ามลบประวัติ

| วันที่ | Prompt | สถานะ | สิ่งที่ทำ | ค้าง / หมายเหตุ |
| --- | --- | --- | --- | --- |
| 2026-10-08 | 00, 01 (+ หน้าเว็บจาก 04/05 บางส่วน) | 🟡 | Monorepo (pnpm + Turborepo), Docker services, Prisma schema 63 ตาราง + constraint §4 + sequence เลขเอกสาร + seed, state machines ทุกตัว, money/pricing/settlement, API (NestJS: health, catalog, agent quote, me/requests, me/tickets, dev login), worker (`listing-close`), UI tokens/components, เว็บลูกค้า 15 หน้า (ไทย/อังกฤษ) | ดูหัวข้อ "บันทึกรอบ 2026-10-08" ด้านล่าง |
| 2026-10-06 | — | ✅ | D15: กดไม่สำเร็จ = คืนค่าบัตรเต็ม ไม่คืนค่าบริการ (แก้ `00`, `01`, `02`, `04`, `05`, `07`, `08`, `09`, prompts 06/08) | รอยืนยัน Q1g (ฐานคิดค่าบริการที่เก็บ), Q1h (ปฏิเสธ/ไม่ตอบทางเลือก + คูปอง) |
| 2026-10-06 | — | ✅ | v1.1: เปลี่ยนบริการบัตรเป็น Booking Agent (กดบัตรแทน), แก้ความไม่สอดคล้องจาก review | รอเริ่ม `prompts/00-bootstrap.md` |
| 2026-10-05 | — | ✅ | สร้างชุดเอกสาร v1.0 | |

## Checklist ตาม Prompt

- [x] 00 Bootstrap monorepo (ยกเว้น admin ยังไม่มี next-intl, ยังไม่ได้รัน CI บน GitHub)
- [x] 01 Database schema & seed
- [ ] 02 Auth & account
- [ ] 03 Admin foundation (RBAC, 2FA, audit, settings)
- [ ] 04 Source platforms & event listings
- [ ] 05 Home, CMS & search
- [ ] 06 Booking request, preferences, quote, vault & cart
- [ ] 07 Checkout & payment adapter
- [ ] 08 Agent operations (planner, console, review, decision, delivery, refund)
- [ ] 09 On-sale day readiness, anti-abuse & rehearsal
- [ ] 10 Notifications
- [ ] 11 Rental
- [ ] 12 Wallet, ledger & payout
- [ ] 13 Resale
- [ ] 14 Admin reports, reconciliation & PWA
- [ ] 15 Hardening & go-live

## บันทึกรอบ 2026-10-08

**ตัดสินใจ/เปลี่ยนจากเอกสาร**
- Schema: เพิ่ม `@map` snake_case ให้ทุกคอลัมน์ (เดิม map แค่ชื่อตาราง ทำให้ SQL ใน `03` §4 ที่ใช้ `confirmed_count` รันไม่ได้) — แก้ใน `03-data-model.md` แล้ว
- Storage dev: ใช้ SeaweedFS แทน MinIO เพราะ MinIO เลิกเผยแพร่ docker image สาธารณะ (S3 API เหมือนกัน, credential dev อยู่ `infra/seaweedfs/s3.json`)
- `.env` ไม่ตั้ง `NODE_ENV` (ถ้าตั้งเป็น development แล้ว `next build` จะพัง)
- Auth ชั่วคราว: `/v1/dev/login` (เปิดเฉพาะ `DEV_LOGIN_ENABLED=true` และไม่ใช่ production) ออก JWT HS256 — prompt 02 จะแทนด้วยระบบจริง
- ค่าบริการตอน SECURED คิดจากฐานเดียวกับตอนเสนอราคา (ค่าบัตร + ค่าธรรมเนียมแพลตฟอร์ม) และไม่เกินค่าบริการที่จ่ายไว้ (`settleSecured` ใน packages/shared)
- "โซนใดก็ได้" ประมาณค่าธรรมเนียมแพลตฟอร์มด้วยค่าสูงสุดของงาน

**ค้าง / ต้องถาม**
- ID: เอกสารบอก `cuid2` แต่ schema ใช้ `cuid()` ของ Prisma (ใช้ตาม schema ไปก่อน)
- Ticket 1 แถว = 1 ใบ (seed ทำแบบนี้) ยังไม่ได้ยืนยัน
- Ticket state: ถ้าประกาศฝากขายถูกยกเลิก บัตรกลับไปสถานะไหน (ยังไม่มีในเอกสาร จึงยังไม่อนุญาต `LISTED_FOR_RESALE → DELIVERED`)
- 5 ตารางที่เสนอเพิ่ม (ticket_deliveries, receipts, admin_sessions, rental_booking_addons, booking_request_status_history) และ ESCROW แยกรายคำขอ ยังไม่ได้ทำ — รออนุมัติ
- ปุ่มที่ยังไม่มี backend (ส่งคำขอ/ชำระเงิน, ตอบทางเลือก, Waitlist, จองเช่า, ซื้อ/ลงขาย resale) แสดงเป็นปุ่ม disabled พร้อมบอก sprint
- ยังไม่ได้ทำ: orval API client, Meilisearch (ตอนนี้ค้นด้วย PostgreSQL), PWA/Serwist, next-intl ใน admin, Playwright E2E
