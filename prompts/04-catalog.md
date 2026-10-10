# Prompt 04 — Source Platforms & Event Listings (งานที่เปิดรับฝากกด)

## Goal
Admin ลงแพลตฟอร์มต้นทางและงานที่เปิดรับฝากกด (รอบ, โซน, ราคา, capacity, เวลาปิดรับ) ได้; ลูกค้าดูรายการงานและรายละเอียดได้

## Context
- `CLAUDE.md` (โดยเฉพาะ “Trion Next ไม่ขายบัตรเอง”)
- `docs/05-business-rules.md` §1.1, §1.4, §4 (Event Listing state machine)
- `docs/01-sitemap.md` §A.2 (Event ทั้งหมด, Event Detail) และ §B (Source Platforms, Manage Events)
- `docs/03-data-model.md` (SourcePlatform, EventListing, Showtime, Zone, WaitlistEntry) + constraint §4 ข้อ 1
- `docs/04-api-spec.md` Catalog, Admin Platforms / Event listings

## Tasks
1. Admin Source Platforms CRUD: ชื่อ, เว็บไซต์, `supportsTransfer`, `allowedMethods`, `deliveryMethods`, หมายเหตุเงื่อนไข (แสดงให้ทีมงานเห็นใน Agent Console)
2. Admin Event Listing CRUD: ข้อมูลงาน (ไทย/อังกฤษ), poster, ประเภทงาน, ศิลปิน, สถานที่ (ข้อความ), แพลตฟอร์ม + ลิงก์ต้นทาง, `onSaleAt`, `requestCloseAt` (ค่าเริ่มต้นจาก setting), รอบ (หลายรอบ), โซน + ราคาหน้าบัตร + ค่าธรรมเนียมแพลตฟอร์มโดยประมาณ, limit ต่อบัญชีของแพลตฟอร์ม, `capacity`, `feePercent`, วิธีกดที่อนุญาต (subset ของแพลตฟอร์ม), resale policy; รูปผังของผู้จัด (ภาพ) ได้
3. Workflow สถานะตาม §4: DRAFT → OPEN → FULL ⇄ OPEN → CLOSED (worker `listing-close`) → ENDED; CANCELLED (outbox `listing.cancelled` — consumer จะทำใน 08)
4. `remainingCapacity = capacity − confirmedCount` (อัปเดตใน transaction เดียวกับการยืนยันคำขอใน 06; CHECK constraint กันเกิน)
5. Waitlist: ผู้ใช้กดติดตามเมื่อ FULL; เมื่อมีที่ว่าง (`listing.capacity_freed`) แจ้งตามลำดับ
6. Public API: `/events` (filter + cursor), `/events/:slug` (SSR/ISR 60 วิ, JSON-LD Event), `/events/:slug/waitlist`
7. Web: `/events` (filter UI, countdown วันเปิดขาย, badge เปิดรับ/ใกล้เต็ม/เต็ม/ปิดรับ), `/events/[slug]` (ตารางรอบ × โซน × ราคา, ค่าบริการ %, ตัวอย่างการคำนวณยอด, วิธีกด/ส่งมอบ, ปุ่ม “ฝากกดบัตร” / “เข้า waitlist”, แท็บบัตรฝากขาย)
8. Outbox `listing.opened` / `listing.updated` (consumer search ทำใน 05)

## Acceptance criteria
- [ ] Admin สร้างงาน 2 รอบ × 3 โซน → เปิดรับ → หน้า `/events/[slug]` แสดงถูกต้อง พร้อมจำนวนที่รับเหลือ
- [ ] ถึง `requestCloseAt` → สถานะ CLOSED อัตโนมัติภายใน 1 นาที และปุ่มฝากกดหายไป
- [ ] `confirmed_count > capacity` ทำไม่ได้ในระดับ DB (integration test)
- [ ] Role CONTENT แก้ข้อมูลงานได้แต่แก้ capacity/ยกเลิกงานไม่ได้
- [ ] Lighthouse หน้า event detail: Performance ≥ 85 บน mobile

## Finish
อัปเดต `docs/progress.md`
