# Prompt 13 — Resale (ฝากขายบัตร) with Escrow

## Goal
ฝากขายบัตรได้ทั้งบัตร Verified (ได้ผ่านบริการกดแทน — ข้ามการตรวจ) และบัตรที่ผู้ใช้ซื้อเอง (Admin verify) โดยทุกรายการผ่าน Escrow + ส่งมอบ + ยืนยัน และมี Dispute

## Context
- `CLAUDE.md`
- `docs/05-business-rules.md` §3 Resale (ทั้งหมด), §5 Ledger (แถว resale)
- `docs/01-sitemap.md` §A.4 (ทั้งฝั่งผู้ขายและผู้ซื้อ) และ Admin (Manage/Verify Resale, Disputes)
- `docs/03-data-model.md` ResaleListing, ResaleEvidence, Dispute, Ticket
- `docs/04-api-spec.md` Resale
- `docs/05-business-rules.md` §3.4 (Escrow flow diagram)

## Tasks
1. `ResaleFeeService` (pure): เพดานราคา, ราคาขั้นต่ำ, ค่าธรรมเนียมผู้ขาย/ผู้ซื้อ, payout — endpoint `/resale/fee-quote` และ unit test
2. Seller flow: เลือกบัตรจาก My Tickets (`VIA_TRION`, ข้อมูล/faceValue ล็อก) หรือค้นงาน (`EXTERNAL`) → รายละเอียด → evidence upload (EXTERNAL) → ตั้งราคา (ยอดสุทธิ realtime) → review + ยอมรับ policy → submit (VIA_TRION → LISTED + Ticket LISTED_FOR_RESALE; EXTERNAL → PENDING_REVIEW)
3. แก้ไข/ยกเลิกตามสถานะที่อนุญาต; ปิดรับอัตโนมัติก่อนงาน (`EXPIRED`); VIA_TRION ที่ยกเลิก/หมดอายุ → Ticket กลับ DELIVERED/HELD_BY_COMPANY
4. Admin verify queue: ดูหลักฐาน (signed URL), เทียบงาน/รอบ/ราคา, approve/reject ด้วยเหตุผล template, SLA badge (> 24 ชม. แดง)
5. Buyer: `/resale`, `/events/[slug]/resale`, `/resale/[id]` (badge Verified, เทียบราคาหน้าบัตร), purchase 🔁 → listing RESERVED + Order RESALE (hold 10 นาที, lock listing `FOR UPDATE`) → order.paid → SOLD, ledger GW→ESCROW, แจ้งผู้ขายส่งมอบภายใน deadline
6. Delivery: ผู้ขายอัปโหลดหลักฐานส่งมอบ (VIA_TRION ที่อยู่บัญชีบริษัท → ทีมงานโอนให้ผ่านหน้า Deliveries) → DELIVERED → ผู้ซื้อยืนยัน → COMPLETED (ปล่อย escrow → USER_PENDING ผู้ขาย) หรือเปิด Dispute; Ticket ของผู้ขาย → TRANSFERRED_OUT
7. Workers: `resale-delivery-timeout` (refund ผู้ซื้อ + flag ผู้ขาย), `resale-auto-complete` (หลัง `startsAt + disputeWindowHours`), pending → available หลัง `resale.releaseHours`
8. Disputes (admin): ดูหลักฐานทั้งสองฝ่าย, ตัดสิน BUYER (refund) / SELLER (ปล่อยเงิน), บันทึกเหตุผล, แจ้งทั้งสองฝ่าย

## Acceptance criteria
- [ ] VIA_TRION E2E: A ได้บัตรจากบริการกดแทน → ฝากขาย (LISTED ทันที, badge Verified) → B ซื้อ → ส่งมอบ → B ยืนยัน → A มียอด Pending แล้วกลายเป็น Available ตามเวลา
- [ ] EXTERNAL E2E: ลงขาย → admin approve → ซื้อ → ส่งมอบ → ยืนยัน → ผู้ขายถอนเงินได้
- [ ] ราคาเกินเพดาน → 400 `PRICE_ABOVE_CAP`
- [ ] 2 คนซื้อ listing เดียวกันพร้อมกัน → สำเร็จ 1
- [ ] Dispute ตัดสินให้ผู้ซื้อ → refund ครบ + ค่าธรรมเนียมผู้ซื้อคืน, ledger สมดุล
- [ ] ผู้ขายไม่ส่งมอบตามเวลา → ผู้ซื้อได้เงินคืนอัตโนมัติ

ขายไม่ส่งมอบตามเวลา → ผู้ซื้อได้เงินคืนอัตโนมัติ

## Finish
อัปเดต `docs/progress.md`
