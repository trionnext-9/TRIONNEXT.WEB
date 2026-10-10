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

## บันทึกรอบ 2026-10-10

**ตัดสินใจ/เปลี่ยน**
- ชุดสีหน้าเว็บลูกค้า (`apps/web`) ตามที่ผู้ใช้กำหนด: Primary `#2563EB`, Accent (token `marquee`) `#EF4444`, Background `#FFFFFF` — override ใน `apps/web/src/app/globals.css`; admin ยังใช้ tokens เดิมใน `packages/ui`
- Dark mode ของ web ใช้ค่าที่สว่างขึ้นของสีเดียวกัน (`#60A5FA`, `#F87171`) — ผู้ใช้ไม่ได้กำหนด

**ค้าง / ต้องถาม**
- `#EF4444` บนพื้นขาว contrast 3.8:1 ต่ำกว่า WCAG AA (4.5:1) สำหรับข้อความเล็ก (`text-marquee`: นับถอยหลัง, ลำดับขั้นตอน, badge) — รอผู้ใช้เลือกว่าจะใช้แดงเข้มขึ้นสำหรับข้อความหรือไม่
- ปุ่มทั้งหมดในเว็บลูกค้าเป็นสีน้ำเงิน primary: `Button` variant `secondary` = ขอบ+ตัวอักษรน้ำเงิน, `ghost` = ตัวอักษรน้ำเงิน (`packages/ui`); ปุ่มค้นหา, ปุ่มเข้าสู่ระบบ, ปุ่มออกจากระบบ/เปลี่ยนภาษา, แท็บตัวกรองที่เลือกอยู่ เปลี่ยนจากดำ (`bg-ink`) เป็นน้ำเงิน; variant `danger` คงเป็นแดง
- หน้าแรก: Event เร็วๆ นี้ ย้ายขึ้นมาอยู่ถัดจาก Banner (ก่อน Search); Promotion ไม่มี section แยกแล้ว แต่รวมเข้า Banner carousel ต่อจาก Campaign พร้อมหัวข้อใหญ่ "โปรโมชั่น" ด้านบนของ Banner — แก้ลำดับใน `01-sitemap.md` แล้ว
- Banner หน้าแรกเต็มความกว้างจอ ชิดใต้ header ทีละ 1 สไลด์ (`components/banner-carousel.tsx`: ปุ่มก่อนหน้า/ถัดไป + จุดบอกตำแหน่ง); ข้อความแนะนำบริการ (h1) ย้ายไปอยู่ใต้ Event เร็วๆ นี้
- Redesign โทน friendly (อ้างอิงภาพตัวอย่างจากผู้ใช้) ใช้สีเดิม: header แคปซูลลอย, ปุ่มแคปซูล (`Button` rounded-full), มุมโค้งขึ้น (`--radius-lg` 24px ใน web), token ใหม่ `deep` #0B1F4F (การ์ดเด่น + footer), Banner การ์ดโค้งพร้อมปุ่มบนสไลด์, งานเร็วๆ นี้ซ้อนขอบล่าง Banner, การ์ดบริการ bento, timeline 4 ขั้น, แถบแพลตฟอร์ม (จากข้อมูลงานจริง), ส่วนชวนเริ่มใช้งาน, footer น้ำเงินเข้มพร้อมชื่อแบรนด์ตัวใหญ่
- ไม่ได้ทำส่วนรีวิวลูกค้าแบบภาพตัวอย่าง เพราะยังไม่มีข้อมูลรีวิวจริง
- หน้าแรกบนสุด: โชว์รีลงานคอนเสิร์ตแบบเกลียว 3 มิติ ธีมมืด (อ้างอิงพอร์ตโฟลิโอ Pacôme Pertant) — `components/showreel-spiral.tsx` ใช้ CSS 3D ล้วน ไม่เพิ่ม dependency (three.js ต้องขออนุมัติตาม CLAUDE.md §5); หมุนได้ด้วยลาก/ปัด, เลื่อนหน้า, ปุ่มก่อนหน้า/ถัดไป, หมุนเองช้าๆ ตอนว่าง (ปิดเมื่อ prefers-reduced-motion); คลิกการ์ดหน้าสุดเปิดหน้างาน; ข้อมูลจาก `GET /v1/events` (งานมีน้อยจะวนซ้ำการ์ดให้เกลียวเต็ม)
- ไม่ได้ทำปุ่มเสียงแบบภาพอ้างอิง เพราะยังไม่มีไฟล์เสียง/วิดีโอ
- โชว์รีล: เอาตัวสลับ "หมุน • รายการ" และมุมมองรายการออกตามที่ผู้ใช้ขอ
