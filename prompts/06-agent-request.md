# Prompt 06 — Booking Request (คำขอกดแทน), เงื่อนไข 1–4, Quote, Credential Vault & Cart

## Goal
ลูกค้าสร้างคำขอกดบัตรแทนได้ทั้งแบบเลือกงาน (Curated) และส่งลิงก์งานเอง (Custom) เรียงเงื่อนไข 1–4 เห็นยอดชำระที่ถูกต้อง และระบบไม่รับคำขอเกิน capacity

## Context
- `CLAUDE.md`
- `docs/05-business-rules.md` §1.1–1.4, §1.7 (state machine), §6, §8 (`agent.*`)
- `docs/04-api-spec.md` Booking Agent, Cart & Checkout, Idempotency, Errors
- `docs/03-data-model.md` BookingRequest, BookingPreference, CustomerCredential, RequestMessage, Order
- `docs/06-security-nfr.md` §6 Credential Vault

## Tasks
1. `IdempotencyInterceptor` (ใช้ซ้ำทุก endpoint 🔁)
2. `AgentPricingService` (pure function, unit test หนัก): จากเงื่อนไข 1–4 → `maxTicketSatang = max(rank: maxPricePerTicket × quantity + platformFee × quantity)`, `estFee = max(feePercent × maxTicket, minFee)`, total; และฟังก์ชันปิดงาน `settle(actualTicket, actualPlatformFee, paid)` → ค่าบริการจริง + ยอดคืน (ห้ามติดลบ; ถ้าเกินยอดที่จ่ายต้องเป็น topup) และ `settleFailed(paid, feePaid)` → ยอดคืน = paid − ค่าบริการ (กดไม่สำเร็จไม่คืนค่าบริการ ตาม `05` §1.3)
3. Validation เงื่อนไข: 1–4 ข้อ, rank ไม่ซ้ำ, zone/showtime อยู่ในงาน, `maxPricePerTicket ≥ faceValue` ของโซน (เตือนถ้าต่ำกว่า), จำนวนไม่เกิน `platformLimitPerAccount` (ถ้าเกินระบบแจ้งว่าอาจต้องใช้หลายบัญชี), `minQuantity ≤ quantity`
4. `POST /agent/quote` และ `POST /agent/requests` 🔁: ตรวจงาน OPEN + ยังไม่ปิดรับ, ผู้ใช้มีคำขอค้างชำระของงานนี้ไม่เกิน 1, **lock แถว EventListing (`FOR UPDATE`) → นับ capacity (รวมคำขอ PENDING_PAYMENT ที่ยังไม่หมดเวลา)** → สร้าง request + preferences + Order (`AGENT_REQUEST`, hold 30 นาที); `confirmedCount` เพิ่มตอน order.paid (07) — FULL เมื่อ CONFIRMED + PENDING_PAYMENT = capacity
5. Custom request: `POST /agent/requests/custom` → QUOTE_PENDING (ไม่เก็บเงิน); Admin หน้า `/requests/[id]` เสนอราคา: เลือก/สร้าง EventListing (`kind = CUSTOM`), โซน, fee → QUOTED → แจ้งลูกค้า → `accept-quote` → PENDING_PAYMENT
6. `VaultService` + `PUT/DELETE /agent/requests/:id/credential`: AES-256-GCM ด้วย `VAULT_ENCRYPTION_KEYS`, ตั้ง `revealFrom/Until/purgeAt`, consent version; ไม่มีทางอ่านกลับฝั่งลูกค้า; ลง audit (ไม่ log ค่า)
7. Request messages (แชตลูกค้า ↔ ทีมงาน) + แนบรูป (presign `REQUEST_MESSAGE`)
8. Cancel ก่อน `requestCloseAt` → CANCELLED (คืนเงินทำใน 07/08), `DELETE /orders/:id` คืน capacity ทันที; worker `expire-holds` คืน capacity เมื่อหมดเวลา
9. Web: ปุ่มฝากกดจากหน้า event → `/agent/new` (เพิ่ม/ลบ/เรียงเงื่อนไขด้วยการลากและปุ่มขึ้น-ลง, ตัวเลือกโซน “ใดก็ได้ในงบ”), `/agent/new/method` (แสดงเฉพาะวิธีที่งานรองรับ; CUSTOMER_ACCOUNT มีหน้าคำอธิบายความปลอดภัย + consent), attendees, review (ยอดชำระ + อธิบายการคืนส่วนต่าง + เลือกคืนเข้า wallet/ช่องทางเดิม), `/agent/custom`, `/cart`
10. Metrics: `agent_requests_total{status}`

## Acceptance criteria
- [ ] **Concurrency**: capacity 20, ยิงสร้างคำขอพร้อมกัน 200 คน → สำเร็จ 20 พอดี ที่เหลือ 409 `LISTING_FULL`
- [ ] Order หมดอายุ → capacity คืนภายใน 60 วิ และผู้ใช้ waitlist คนแรกได้แจ้งเตือน
- [ ] Client ส่งยอดเงินมาเอง → ถูกเพิกเฉย (test)
- [ ] Unit test AgentPricingService ≥ 20 กรณี (หลายเงื่อนไข, partial, ขั้นต่ำค่าบริการ, ปัดเศษ, settle ทุกกรณี)
- [ ] Credential ใน DB อ่านไม่ออก, ไม่ปรากฏใน log, API ไม่มี endpoint คืนค่าให้ลูกค้า
- [ ] Custom request → admin quote → ลูกค้ายอมรับ → ชำระได้ (E2E กับ mock payment)

## Finish
อัปเดต `docs/progress.md`
