# 09 — การตีความ Master System Specification v2.0 ในโมเดลกดบัตรแทน

> **สถานะ**: ผูกกับ `docs/reference/MASTER_SYSTEM_SPECIFICATION_v2.0.pdf` · อัปเดต 2026-10-06
> **หลักการเดียวที่ต้องจำ**: Trion Next คือ **ผู้ให้บริการกดบัตรคอนเสิร์ตแทน** (แบบคนรับกดบัตรบน X/Twitter) **ไม่ใช่ผู้ขายบัตร** แบบ ThaiTicketMajor / Eventpop
> บัตรทุกใบเกิดและอยู่บนแพลตฟอร์มของผู้จัด เราไม่มีสต็อกบัตร ไม่มีผังที่นั่ง ไม่ออก QR ไม่สแกนเข้างาน

PDF v2.0 เขียนบางหัวข้อด้วยศัพท์ของระบบ "ออกบัตรเอง" (Seat Map, Seat Hold, Ticket Issuance, QR) ไฟล์นี้กำหนดว่า **แต่ละหัวข้อของ PDF ต้องอ่านเป็นอะไรในระบบจริง** ถ้า PDF กับไฟล์นี้ขัดกัน ให้ยึดไฟล์นี้และ `05-business-rules.md`

สัญลักษณ์: ✅ ใช้ตาม PDF ได้ตรงๆ · 🔁 ใช้ได้แต่ต้องแปลศัพท์ · ✂️ ตัดออก (ไม่มีในธุรกิจนี้) · ➕ ของใหม่ที่ PDF ไม่มีแต่ repo มี

---

## ตารางแปลศัพท์ (ใช้ทั้งไฟล์)

| ศัพท์ใน PDF | ความหมายใน Trion Next | อ้างอิง repo |
| --- | --- | --- |
| Buy Ticket / Purchase | **ฝากกดบัตร** (สร้าง Booking Request) | `05` §1 |
| Event (ที่ขาย) | **Event Listing** = งานที่เราเปิดรับฝากกด (Curated/Custom) | `03` EventListing |
| Showtime | รอบการแสดง (ข้อมูลอ้างอิงจากผู้จัด) | `03` Showtime |
| Seat Map / Zone / Section / Row / Seat | **Zone + ราคาหน้าบัตร** (ตาราง รอบ × โซน × ราคา) ผังของผู้จัดแสดงเป็น "รูปภาพ" เท่านั้น | `03` Zone |
| Seat Hold | **Request Hold** = จอง capacity คำขอไว้ 30 นาทีระหว่างรอชำระ (`agent.paymentHoldMinutes`) | `05` §1.1, §1.7 |
| Availability (ที่นั่งว่าง) | **remainingCapacity** = จำนวนคำขอที่ยังรับได้ต่องาน/รอบ | `05` R-A1 |
| Sold Out | **FULL** (เปิด Waitlist) | `05` §4 Event Listing |
| Sale Not Started / Sale Ended | **ยังไม่เปิดรับ / CLOSED** (ปิดรับที่ `requestCloseAt`) — ต่างจาก `onSaleAt` ซึ่งคือเวลาที่ *ผู้จัด* เปิดขาย | `05` R-A2 |
| Ticket Type + Quota | **Zone + faceValue** (quota เป็นของผู้จัด เราไม่คุม) | `03` Zone |
| Price (ที่ลูกค้าจ่าย) | **ยอดสูงสุดของเงื่อนไข 1–4 + ค่าบริการ** (จ่ายเต็มเข้า Escrow แล้วคืนส่วนต่าง) | `05` §1.3 |
| Ticket Issuance | **SECURED** = Supervisor ตรวจผลการกดผ่าน แล้วระบบสร้าง `Ticket` (บันทึกบัตรที่กดได้) | `05` §1.5, §1.7 |
| QR / QR Validation / Gate Scan | ✂️ ไม่มี — บัตรจริงอยู่กับผู้จัด | — |
| E-Ticket | **ไฟล์/หลักฐานบัตรที่ส่งมอบ** (PDF/ภาพ จากผู้จัด) ใน "บัตรของฉัน" | `05` §1.6 |
| Ownership Transfer (Resale) | **ส่งมอบบัตรบนแพลตฟอร์มผู้จัด + หลักฐาน + ผู้ซื้อยืนยัน** ผ่าน Escrow | `05` §3.3 |
| Fulfillment หลังจ่ายเงิน | **Request CONFIRMED** (รับคำขอแล้ว) — *ไม่ใช่* ได้บัตรแล้ว | `05` §1.7 |

---

## ส่วนที่ 1–3: บทนำ, Vision, Personas

| หัวข้อ PDF | การตีความ |
| --- | --- |
| 01 How to read ([MUST]/[SHOULD]/[DECISION]…) | ✅ ใช้สัญลักษณ์ชุดนี้ในเอกสาร repo ต่อไป |
| 2.1 Product Vision "ค้นหา ซื้อ เช่า ขายต่อ" | 🔁 "ค้นหา **ฝากกด** เช่า ขายต่อ" ผู้ใช้คนเดียวเป็น ผู้ฝากกด / ผู้เช่า / ผู้ขายต่อ ได้ |
| 2.2 Domain "Ticketing — ประเภทบัตร ผังที่นั่ง การถือครอง QR" | 🔁 **Booking Agent — Event Listing, คำขอ, เงื่อนไข 1–4, การมอบหมาย, ผลการกด, ส่งมอบ** |
| 2.2 Domain อื่น (Identity, Commerce, Payment, Rental, Resale, Wallet, Marketing, Notification, Admin) | ✅ |
| 2.3 Out of scope | ✅ และ ➕ เพิ่ม: ขายบัตรเอง, ผังที่นั่ง, ระบบคิว, สแกนเข้างาน, bot กดบัตร (`00-overview.md` §2) |
| 3.1 Guest "เริ่ม Checkout ได้แต่ต้อง Login" | 🔁 ดูงาน/คำนวณยอดได้ (`POST /agent/quote` Public) สร้างคำขอต้อง Login + ยืนยันเบอร์ |
| 3.2 Customer "ซื้อ Ticket, ดู E-Ticket" | 🔁 ฝากกดบัตร, ตอบทางเลือก, ยืนยันรับบัตร, ดูบัตรของฉัน |
| 3.3 Seller | ✅ + ต้องผ่าน KYC |
| 3.4–3.5 Admin / Super Admin | ✅ และ ➕ **Agent (ทีมงานกดบัตร)** เป็น role ที่ 6 ใช้ Agent Console (`06` §4) |

---

## ส่วนที่ 4: End-to-End Journeys

### 4.1 "Buy Primary Ticket" → **ฝากกดบัตร (Booking Agent)** 🔁

```
Home → Event Listing → Event Detail (รอบ × โซน × ราคา, countdown วันเปิดขาย)
→ เรียงเงื่อนไข 1–4 → เลือกวิธีกด/ส่งมอบ (บัญชีบริษัท / บัญชีลูกค้า+Vault / บัตรกระดาษ)
→ Review ยอด (เงื่อนไขแพงสุด + ค่าบริการ) → Checkout → Payment → Webhook ยืนยัน
→ Request CONFIRMED (เงินเข้า Escrow) → Admin มอบหมายทีมงาน (ASSIGNED)
→ วันเปิดขาย: ทีมงานกดตามลำดับ 1→4 (IN_PROGRESS)
   ├ ได้ข้อใดข้อหนึ่ง → บันทึกผล + หลักฐาน → Supervisor ตรวจ → SECURED → คืนส่วนต่าง → สร้าง Ticket
   ├ ไม่ได้ทั้ง 4 แต่มีทางเลือก → ลูกค้าตอบใน 15 นาที → รับ (จ่ายเพิ่ม/คืนส่วนต่าง) หรือ ปฏิเสธ (คืนค่าบัตรเต็ม ไม่คืนค่าบริการ)
   └ ไม่ได้เลย → FAILED → คืนค่าบัตรเต็ม ไม่คืนค่าบริการ
→ ส่งมอบ (DELIVERED) → ลูกค้ายืนยัน → COMPLETED → บัตรของฉัน
```

กฎจาก PDF ที่ยังใช้: "ระบบต้องไม่ถือว่าการจ่ายเงินสำเร็จเพียงเพราะ Frontend ได้รับหน้าสำเร็จ" ✅ (ต้องรอ webhook)

### 4.2 Rent Camera ✅ ตาม PDF ทั้งหมด (state ละเอียดดู `05` §2.3)

### 4.3 Resale 🔁

| ขั้นใน PDF | ความหมายจริง |
| --- | --- |
| Select Eligible Ticket | เลือกจาก "บัตรของฉัน" (`VIA_TRION` → Verified) หรือกรอกบัตรที่ซื้อเอง (`EXTERNAL`) |
| Upload Evidence → Admin Verification | เฉพาะ `EXTERNAL`; `VIA_TRION` ข้ามไป LISTED ทันที |
| Buyer Checkout → Payment | เงินผู้ซื้อเข้า **Escrow** |
| Ownership Transfer | **ผู้ขายส่งมอบ** (โอนบนแพลตฟอร์ม / ส่งไฟล์ / ส่งบัตรกระดาษ) + หลักฐาน → ผู้ซื้อยืนยัน หรือ Dispute |
| Seller Earnings → Payout Eligibility | COMPLETED → `USER_PENDING` → `USER_AVAILABLE` หลัง 24 ชม. |

---

## ส่วนที่ 5: Global Screen Specification ✅ (ของดีที่ repo ยังไม่มี — นำเข้าทั้งหมด)

- **5.1 UI states 11 แบบ** (Initial Loading, Loaded, Empty, Validation Error, Server Error, Unauthorized, Forbidden, Unavailable, Processing, Success, Partial Failure) → เพิ่มเข้า Definition of Done ใน `07-roadmap.md` §2
- **5.2 Global rules** ✅ ทั้ง 6 ข้อ ตรงกับ CLAUDE.md อยู่แล้ว (ราคาคำนวณที่ server, FE ไม่ใช่ SoT ของ availability, กัน double click, confirm destructive, error message, reference ID)
  - "Availability" ในที่นี้ = remainingCapacity และ unit ว่างของการเช่า

---

## ส่วนที่ 6–8: Home, Event Discovery, Event Detail

| หัวข้อ PDF | การตีความ |
| --- | --- |
| 6.1 CTA หลัก "Buy Ticket, Rent Camera, Sell Ticket" | 🔁 **ฝากกดบัตร**, เช่ากล้อง, ฝากขายบัตร |
| 6.2 "Events Currently on Sale / Upcoming Events" | 🔁 **งานที่เปิดรับฝากกด (ใกล้เปิดขาย)** / งานที่กำลังจะเปิดรับ — ลำดับ section ตาม `01-sitemap.md` §A.1 |
| 6.3 Dynamic content, 6.4 Acceptance | ✅ ("Event ที่ขายหมดต้องแสดงสถานะตาม Policy" = แสดง FULL + ปุ่ม Waitlist) |
| 7.1 Listing card: Starting price / Availability / Event status | 🔁 ราคาหน้าบัตรเริ่มต้น + ค่าบริการ % / จำนวนที่รับเหลือ / OPEN · FULL · CLOSED · ENDED |
| 7.2 Filters | 🔁 เพิ่ม "วันเปิดขาย (onSaleAt)" และ "แพลตฟอร์มต้นทาง"; "Availability" = เปิดรับ/ใกล้เต็ม/เต็ม |
| 7.3 Sort, 7.4 Pagination | ✅ (cursor-based ตาม `04` §1) |
| 8.2 Required data | 🔁 เพิ่ม: แพลตฟอร์มต้นทาง + ลิงก์, `onSaleAt` (countdown), ค่าบริการ %, วิธีกด/ส่งมอบที่รองรับ, limit ใบต่อบัญชี, resale policy; "Map reference" = รูปผังของผู้จัด (ภาพ ไม่ interactive) |
| 8.3 Showtime selector "Availability + สถานะการขาย" | 🔁 ตาราง **รอบ × โซน × ราคาหน้าบัตร** + remainingCapacity ต่อรอบ |
| 8.4 CTA: เลือก Showtime → Seat Map | 🔁 เลือกรอบ/โซนเป็น **เงื่อนไขข้อ 1** ใน request builder |
| 8.4 Sold Out → ปิด CTA | 🔁 FULL → ปุ่ม "เข้า Waitlist" |
| 8.4 Sale Not Started → แสดงวันเปิดขาย | 🔁 แสดง countdown `onSaleAt` ของผู้จัด **และ** `requestCloseAt` ของเรา (ปิดรับก่อนเปิดขาย 24 ชม.) |
| 8.4 Sale Ended → ไม่อนุญาตให้ซื้อ | 🔁 CLOSED/ENDED → ปุ่มหาย เหลือแท็บ "บัตรฝากขาย" |

---

## ส่วนที่ 9: Venue & Seat Map → **Capacity & Request Hold** 🔁/✂️

| หัวข้อ PDF | การตีความ |
| --- | --- |
| 9.1 Hierarchy Venue → Seat Map → Zone → Section → Row → Seat | ✂️ ไม่มี model ที่นั่ง เหลือ **EventListing → Showtime → Zone** (Zone = ชื่อโซน + faceValue + platformFee โดยประมาณ) ส่วน section/row/seat เป็น **ข้อความในผลการกด** (`BookingAttempt.seats`) เท่านั้น |
| 9.2 Seat states (AVAILABLE/HELD/SOLD/BLOCKED/RESERVED) | ✂️ แทนด้วยสถานะงาน DRAFT/OPEN/FULL/CLOSED/ENDED/CANCELLED |
| 9.3 "กด Seat ต้องเรียก Server สร้าง Hold" | 🔁 **สร้างคำขอต้องเรียก Server** ซึ่ง lock แถว EventListing (`FOR UPDATE`) นับ capacity แล้วสร้าง Order PENDING_PAYMENT — FE ห้ามคำนวณ capacity เอง |
| 9.4 Hold rules | 🔁 ใช้กับ **Request Hold**: หมดอายุ 30 นาที · เจ้าของเห็นคำขอค้างชำระใน `/cart` · คนอื่นใช้ capacity ส่วนนี้ไม่ได้ · หมดเวลา → worker `expire-holds` คืน capacity · จ่ายสำเร็จ → CONFIRMED + `confirmedCount += 1` ใน transaction เดียว |
| 9.5 Concurrency "หลายคนกด Seat เดียวกัน" | 🔁 **หลายคนสร้างคำขอพร้อมกันตอน capacity ใกล้เต็ม** → ต้องผ่านพอดี capacity (AC: 200 คน / capacity 20 → สำเร็จ 20) + CHECK constraint `confirmed_count ≤ capacity` เป็นด่านสุดท้าย |

---

## ส่วนที่ 10: Ticket Type & Pricing → **Zone & Request Pricing** 🔁

| หัวข้อ PDF | การตีความ |
| --- | --- |
| 10.1 Ticket Type fields (ID, Name, Price, Quota, Sale Start/End, Zone rule, Status) | 🔁 = **Zone**: id, name, faceValueSatang, platformFeeSatang (ประมาณ), platformLimitPerAccount · **Quota ไม่มี** (ผู้จัดคุม) · Sale Start/End = `onSaleAt` ของผู้จัด (ข้อมูลอ้างอิง) + `requestCloseAt` ของเรา |
| 10.2 "ราคา FE แสดงผล ยอดสุดท้ายคำนวณที่ Server" | ✅ |
| 10.2 สูตร Base + Service Fee + Fees − Discount | 🔁 สูตรจริง (`05` §1.3): **ยอดชำระ = max ต่อเงื่อนไข(maxPricePerTicket × qty + platformFee × qty) + ค่าบริการ (10% ของยอดสูงสุด, ขั้นต่ำ 200 บาท) − คูปอง (ลดได้เฉพาะค่าบริการ)** · ตอน SECURED คำนวณใหม่จากราคาจริง แล้ว **คืนส่วนต่าง** |

---

## ส่วนที่ 11–14: Cart, Checkout, Payment, Order

| หัวข้อ PDF | การตีความ |
| --- | --- |
| 11.1 Cart "แสดง Seat/Showtime, ตรวจ availability" | 🔁 `/cart` = Order PENDING_PAYMENT ทุกใบ (คำขอกดแทน / เช่า / resale) พร้อม countdown; แสดงสรุปเงื่อนไข 1–4 |
| 11.2 "Cart หมดอายุตาม Seat Hold ไม่ให้เข้าใจว่าจองถาวร" | 🔁 หมดอายุตาม `holdExpiresAt` และ UI ต้องบอกชัดว่า "จ่ายแล้ว = รับคำขอ ไม่ใช่ได้บัตรแน่นอน" |
| 12.1 Checkout sections "Seat" | 🔁 "เงื่อนไข 1–4 + วิธีกด/ส่งมอบ + ชื่อผู้ถือบัตร + ช่องทางรับเงินคืน (`refundTo`)" |
| 12.2 Server validation "Seat hold validity" | 🔁 **request hold ยังไม่หมดอายุ + งานยัง OPEN + ยังไม่ถึง requestCloseAt + capacity ยังพอ** |
| 12.2 อื่นๆ (auth, price, coupon, total, agreement) | ✅ + ➕ consent พิเศษถ้าใช้ `CUSTOMER_ACCOUNT` |
| 12.3 "ห้ามรับ Total จาก FE" | ✅ (CLAUDE.md) |
| 13.1 Payment lifecycle | 🔁 ใช้ชุดของ repo: `PENDING → SUCCEEDED / FAILED / EXPIRED / REQUIRES_ACTION` (ความหมายเดียวกัน) |
| 13.2 Webhook signature + idempotency | ✅ (`PaymentEvent` unique `provider + providerEventId`) |
| 13.3 "Payment success แล้วจึง Fulfillment เช่น Issue Ticket" | 🔁 **Fulfillment ของคำขอกดแทน = Request CONFIRMED + เงินเข้า ESCROW** เท่านั้น — *การได้บัตรเกิดวันเปิดขาย ไม่ใช่ตอนจ่าย* (Rental = CONFIRMED, Resale = SOLD) |
| 14.1–14.3 Order model / status / detail | 🔁 ใช้ชุดของ repo (`05` §4) + ➕ `purpose` (AGENT_REQUEST, AGENT_TOPUP, RENTAL, RENTAL_EXTENSION, RENTAL_DAMAGE, RESALE) และ ➕ **PARTIALLY_REFUNDED ใช้เมื่อคืนส่วนต่างอัตโนมัติ และเมื่อกดไม่สำเร็จ (คืนค่าบัตร ไม่คืนค่าบริการ)** |

---

## ส่วนที่ 15: E-Ticket & QR → **Ticket = บันทึกบัตรที่กดได้** 🔁/✂️

| หัวข้อ PDF | การตีความ |
| --- | --- |
| 15.1 Ticket record (Ticket ID, Order, Event, Showtime, Seat, Type, Owner, **QR Identifier**, Status) | 🔁 `Ticket` = บันทึกผลจาก `BookingAttempt` ที่ SECURED: listing, showtime, zone, seats (ข้อความ), qty, ราคาจริง, เลขคำสั่งซื้อของแพลตฟอร์ม, ownerId, วิธี/หลักฐานส่งมอบ, ไฟล์ e-ticket (ถ้ามี) · **ไม่มี QR identifier** |
| 15.1 Status | 🔁 `HELD_BY_COMPANY → DELIVERED → LISTED_FOR_RESALE → TRANSFERRED_OUT` · `→ CANCELLED` (งานยกเลิก) |
| 15.2 QR Validation flow 8 ขั้น (Scan → … → Record) | ✂️ **ไม่มีการสแกน** ผู้จัดเป็นคนสแกนหน้างาน สิ่งที่ใกล้เคียงคือ **Delivery flow**: ส่งมอบ → หลักฐาน → ลูกค้ายืนยัน → COMPLETED (auto 72 ชม.) |
| "QR ต้องเป็น opaque identifier" | 🔁 หลักการเดียวกันใช้กับ **signed URL ของไฟล์บัตร** (อายุ ≤ 5 นาที, private bucket) |

---

## ส่วนที่ 16–20: Camera Rental ✅

ตรงกับ `05` §2 ทั้งหมด (แยก Product/Unit, ห้ามซ้อนช่วง, มัดจำแยกจาก revenue, pickup/return/inspection, RETURNED ≠ COMPLETED)
ชื่อสถานะต่างกันเล็กน้อย — ยึดของ repo: `PENDING_PAYMENT → CONFIRMED → READY_FOR_PICKUP → ACTIVE → (OVERDUE) → RETURNED → INSPECTED / DAMAGE_CLAIM → COMPLETED`
➕ repo มีเพิ่ม: buffer 24 ชม. หลังคืน, นโยบายยกเลิก 72/24 ชม., ขยายเวลาเช่า, ส่ง Messenger

---

## ส่วนที่ 21–23: Resale 🔁

| หัวข้อ PDF | การตีความ |
| --- | --- |
| 21.1 Eligibility "เป็นของ user, ACTIVE, ยังไม่ใช้, ไม่มี listing ค้าง, event ยังขายต่อได้, ไม่ถูก block" | 🔁 `VIA_TRION`: Ticket status DELIVERED/HELD_BY_COMPANY ของผู้ใช้เอง + ไม่มี listing active (partial unique index) + ก่อนงาน 6 ชม. · `EXTERNAL`: KYC APPROVED + หลักฐาน · "ยังไม่ใช้" ตรวจไม่ได้ (บัตรอยู่กับผู้จัด) → ใช้ **Escrow + Dispute** รับความเสี่ยงแทน |
| 21.2 Listing fields | ✅ + ➕ `source`, `faceValueSatang` (ล็อกจากผลกดถ้า VIA_TRION), เพดาน 120%, buyerFee 5% |
| 22.1 Admin review ข้อมูลครบในหน้าเดียว | ✅ (เฉพาะ EXTERNAL; "Ownership history" = หลักฐานการซื้อที่แนบ) |
| 22.2 Approve/Reject ต้องมีเหตุผล | ✅ (เหตุผลจาก template) |
| 23 "Buyer Payment → Lock → SOLD → Transfer Ownership → Invalidate old access → Issue buyer E-Ticket → Earnings → Notify" | 🔁 **Payment → SOLD (Escrow) → ผู้ขายส่งมอบใน 24 ชม. + หลักฐาน → DELIVERED → ผู้ซื้อยืนยัน/auto หลัง dispute window → COMPLETED → ปล่อย Escrow ให้ผู้ขาย (Pending 24 ชม.)** · "Invalidate old access / Issue new E-Ticket" ✂️ ทำไม่ได้ (บัตรอยู่กับผู้จัด) · Ticket ผู้ขาย → TRANSFERRED_OUT |
| 23 "กัน Buyer 2 คนชำระพร้อมกัน" | ✅ lock listing `FOR UPDATE` → RESERVED (hold 10 นาที) |

---

## ส่วนที่ 24–26: Wallet, Payout, Refund ✅/🔁

| หัวข้อ PDF | การตีความ |
| --- | --- |
| 24.1 Ledger เป็น SoT | ✅ double-entry (`05` §5) |
| 24.2 Transaction types (RESALE_EARNING, REFUND, WITHDRAWAL, FEE, ADJUSTMENT, REVERSAL) | 🔁 repo ใช้ **บัญชี** แทน type: ESCROW, USER_AVAILABLE, USER_PENDING, USER_DEPOSIT_HELD, PLATFORM_FEE, PLATFORM_REVENUE, AGENT_TICKET_COST, REFUND_CLEARING, PAYOUT_CLEARING, GATEWAY_CLEARING, PLATFORM_BANK · ➕ เหตุการณ์เฉพาะกดแทน: คืนส่วนต่าง, ต้นทุนบัตรที่บริษัทจ่าย, topup ทางเลือก |
| 24.3 Pending vs Available | ✅ resale → Pending 24 ชม. · ส่วนต่างจากกดแทน → **Available ทันที** (หรือคืนช่องทางเดิมตาม `refundTo`) |
| 25 Payout flow + validation | ✅ + ➕ Maker–Checker, batch export CSV, บัญชีใหม่รอ 24 ชม., ขั้นต่ำ 100 บาท |
| 26.1 Cancellation ≠ Refund | ✅ |
| 26.2 "ต้องกำหนดว่าส่วนใดคืนได้" | 🔁 กำหนดแล้วใน `05` §1.3: กดไม่สำเร็จ/ปฏิเสธทางเลือก/ไม่ตอบทางเลือก = **คืนค่าบัตรเต็ม ไม่คืนค่าบริการ** (D15) · งานยกเลิกก่อน SECURED = คืนเต็มรวมค่าบริการ · ยกเลิกเองก่อน `requestCloseAt` = คืนเต็มรวมค่าบริการ · หลังจากนั้นยกเลิกไม่ได้ · เช่า 100/50/0% · resale คืนเต็ม + buyerFee |
| 26.3 Event cancellation batch | 🔁 outbox `listing.cancelled`: คำขอที่ยังไม่ SECURED → คืนเต็มอัตโนมัติ · ที่ SECURED แล้ว → **ติดตามเงินคืนจากผู้จัด** แล้วคืนลูกค้า (ค่าบริการคืนตาม `agent.refundFeeOnEventCancel`) |

---

## ส่วนที่ 27–31: Search, Notification, Account, Profile, Coupon

| หัวข้อ PDF | การตีความ |
| --- | --- |
| 27 Searchable domains "Event, Concert, Resale Ticket, Camera" | 🔁 indexes `event_listings`, `resale_listings`, `rental_products`, `artists` |
| 28.1 Event-driven notification + 28.3 Delivery record | ✅ |
| 28.2 Example events: ORDER_PAID, **TICKET_ISSUED**, RESALE_*, PAYOUT_COMPLETED, REFUND_COMPLETED, RENTAL_* | 🔁 TICKET_ISSUED → `agent.secured` + `agent.delivered` · ➕ ของกดแทนที่ PDF ไม่มี: `agent.confirmed`, `agent.onsale_soon`, `agent.otp_needed`, `agent.decision_needed` (ด่วน: Push+LINE+SMS), `agent.failed`, `agent.waitlist_open` (catalog เต็มใน `05` §7) |
| 29.1 Auth (Email, Google, LINE, reset) | ✅ |
| 29.2 Identity / Bank verification [DECISION] | 🔁 **ตัดสินแล้ว**: KYC บังคับก่อนเช่าและก่อนฝากขาย/ถอนเงิน · ชื่อบัญชีธนาคารต้องตรง KYC · ยืนยันเบอร์ก่อนสร้างคำขอ |
| 29.3 Security (rate limit, MFA admin) | ✅ TOTP บังคับทุก admin |
| 30 Profile / Address book | ✅ ที่อยู่ใช้กับจัดส่งบัตรกระดาษ, Messenger เช่า, ใบกำกับภาษี |
| 31 Coupon fields + server validation + redemption | ✅ + ➕ กฎกดแทน: คูปองลดได้เฉพาะค่าบริการ, นับใช้เมื่อ PAID, กดไม่สำเร็จไม่คืนสิทธิ์ (ค่าบริการถูกเก็บ), คืนสิทธิ์เฉพาะเมื่อคืนค่าบริการเต็ม |

---

## ส่วนที่ 32–41: Admin

| หัวข้อ PDF | การตีความ |
| --- | --- |
| 32.1 KPIs "Ticket Sales" | 🔁 **ค่าบริการกดแทน, อัตราสำเร็จต่องาน/ทีมงาน/เงื่อนไขที่ได้ (rank 1–4), ต้นทุนบัตรค้าง (AGENT_TICKET_COST)** ที่เหลือ (Rental revenue, Resale GMV, Pending refunds/payouts, Overdue rentals) ✅ |
| 32.2 Alert อยู่เหนือ analytics | ✅ นำเข้า prompt 14 · ➕ alert เฉพาะกดแทน: คำขอยังไม่มอบหมายก่อนเปิดขาย 2 ชม., credential ยังไม่กรอก, คำขอรอตัดสินใจ, รอตรวจผล |
| 33 User management | ✅ + KYC queue |
| 34 Event management "Manage Venue / Seat Map / Ticket Types / Price / Sale Period" | 🔁 **Manage Source Platform / Showtime / Zone + faceValue / capacity / requestCloseAt / feePercent / วิธีกด-ส่งมอบ** · "Critical changes หลังมี Sales ต้องมี Impact Warning" ✅ → เปลี่ยน onSaleAt/capacity/ยกเลิกงานหลังมีคำขอ CONFIRMED ต้องเตือน + แจ้งลูกค้าอัตโนมัติ |
| 35 Ticket management "View validation history, Cancel, Refund, Block" | 🔁 ดูผลการกด/หลักฐาน/สถานะส่งมอบ · Cancel/Refund ทำที่ระดับ **คำขอ** · Block = ระงับผู้ใช้/flag |
| 36 Camera & Rental | ✅ |
| 37 Resale (queue, evidence, approve/reject, suspend, fraud flag) | ✅ + ➕ Disputes |
| 38 แยกสิทธิ์ View/Approve/Execute/Adjust | ✅ = Maker–Checker + RBAC matrix (`06` §4) |
| 39 Content (Draft/Scheduled/Published/Expired/Archived) | ✅ |
| 40 Reports (timezone, date range, metric definition) | ✅ Asia/Bangkok, นิยาม metric ต้องตรงกับ ledger |
| 41 Audit log fields + ห้ามเก็บ secret | ✅ append-only + ➕ ทุกการเปิด credential ต้องลง audit |
| ➕ หน้าที่ PDF ไม่มี | **On-sale Planner, Agent Console, Result Review, Booking Accounts, Deliveries, War-room, Rehearsal mode** (`01-sitemap.md` §B) |

---

## ส่วนที่ 42–43: Database

| กลุ่มใน PDF | การตีความ |
| --- | --- |
| 42.1 Identity | ✅ + ➕ `KycSubmission`, `Consent`, `OtpCode` |
| 42.2 Events: `venues, seat_maps, zones, sections, rows, seats, ticket_types` | 🔁 เหลือ `source_platforms, event_listings, showtimes, zones` · ✂️ venues (เป็นข้อความ), seat_maps, sections, rows, seats, ticket_types |
| ➕ (ไม่มีใน PDF) | `booking_requests, booking_preferences, booking_attempts, booking_accounts, customer_credentials, request_messages, waitlist_entries` — **หัวใจของระบบ** |
| 42.3 Commerce | ✅ + `payment_events`, `idempotency_records`, `outbox_events`, `processed_events` |
| 42.4 Tickets: `tickets, ticket_ownership_history, ticket_validations` | 🔁 `tickets` = บันทึกบัตรที่กดได้ · ✂️ ticket_validations · ownership history → `resale_listings` + Ticket status |
| 42.5 Rental | ✅ (`branches, rental_products, rental_units, accessories, rental_bookings, inspections`) |
| 42.6 Resale | ✅ + `disputes` |
| 42.7 Financial | 🔁 `ledger_accounts, ledger_transactions, ledger_entries, bank_accounts, payout_requests, payout_batches, wallet_adjustments, settlement_imports` |
| 42.8–42.9 Marketing / Governance | ✅ |
| 43 Data integrity rules | ✅ + ➕ constraint เฉพาะ: `CHECK confirmed_count ≤ capacity`, `EXCLUDE` ช่วงเช่าทับ, partial unique "1 active listing ต่อ ticket", preference rank 1–4, audit append-only |

---

## ส่วนที่ 44–51: API, Storage, Security, Concurrency, Jobs, Observability, Performance

| หัวข้อ PDF | การตีความ |
| --- | --- |
| 44.1 Modules `/seats`, `/tickets` | 🔁 `/seats` ✂️ → **`/agent`** (quote, requests, credential, decision) · `/tickets` = บัตรของฉัน (read-only) · ที่เหลือ ✅ (รายการเต็มใน `04-api-spec.md`) |
| 44.2 API requirements | ✅ |
| 45 Storage public/private + upload validation | ✅ private: KYC, resale evidence, หลักฐานการกด, ไฟล์บัตร, แชต |
| 46 Security checklist | ✅ + ➕ **Credential Vault** (key แยก, write-only, reveal ในช่วงเวลา, re-auth TOTP, purge) |
| 47.1 Idempotent ops "Ticket issuance, Ownership transfer" | 🔁 **Result approval (SECURED), Resale complete/escrow release** + ที่เหลือ ✅ (webhook, wallet credit, refund, payout, notification) · ➕ capacity reservation, decision submit |
| 47.2 Race conditions "Seat, Resale Listing, Withdrawal, Inventory" | 🔁 **Capacity คำขอ**, Resale listing, Withdrawal, Rental unit |
| 48 State machine governance + ตัวอย่าง Resale | ✅ หลักการ · ตาราง transition จริงอยู่ `05` (Resale ของ repo มี DELIVERED/DISPUTED เพิ่ม) |
| 49 Scheduler | ✅ + ➕ jobs เฉพาะกดแทน: `listing-close`, `agent-onsale-reminders`, `agent-decision-timeout`, `credential-purge`, `agent-auto-complete` (`02` §6) |
| 50–51 Observability / Performance | ✅ + ➕ metrics `agent_success_ratio`, `agent_time_to_result_seconds`; Agent Console แยก instance วันเปิดขาย |

---

## ส่วนที่ 52–53: Acceptance Criteria & Edge Cases 🔁 (เขียนใหม่)

### 52.1 "Buy Ticket" → **ฝากกดบัตร**
- ผู้ใช้สร้างคำขอเกิน capacity ไม่ได้ (409 `LISTING_FULL`) และสร้างคำขอค้างชำระงานเดียวกันเกิน 1 ไม่ได้
- Request hold หมดอายุแล้วคืน capacity ภายใน 60 วิ และ waitlist คนแรกได้แจ้งเตือน
- Payment success สร้าง Order PAID + Request CONFIRMED + ledger GW→ESCROW ครั้งเดียว แม้ webhook ซ้ำ 5 ครั้ง
- ผลการกดที่ราคาเกินเงื่อนไขของ rank นั้นถูกปฏิเสธ ต้องเป็นทางเลือกที่ลูกค้ายอมรับ
- Agent อนุมัติผลของตัวเองไม่ได้; SECURED แล้ว ESCROW ของคำขอ = 0 และคืนส่วนต่างถูกต้อง
- ลูกค้าไม่ตอบทางเลือกใน 15 นาที → FAILED → คืนค่าบัตรเต็มอัตโนมัติ, ค่าบริการเข้า PLATFORM_FEE (ไม่คืน), ESCROW ของคำขอ = 0
- Agent ที่ไม่ได้รับมอบหมาย/นอกช่วงเวลา เปิด credential ไม่ได้ และ credential ถูกลบหลังคำขอปิด
- บัตรเข้าถึงได้ใน "บัตรของฉัน" หลัง DELIVERED; ลูกค้ายืนยัน/auto 72 ชม. → COMPLETED

### 52.2 Rent Camera ✅ ตาม PDF · 52.3 Resale ✅ + "ผู้ขายไม่ส่งมอบใน 24 ชม. → ผู้ซื้อได้เงินคืนอัตโนมัติ"

### 53 Edge Case Catalog — กลุ่ม Ticketing → **Booking Agent**

| PDF | เวอร์ชันกดแทน |
| --- | --- |
| Concurrent seat selection | สร้างคำขอพร้อมกันตอน capacity เหลือ 1 |
| Hold expiry during payment | webhook มาหลัง hold หมด: ถ้างานยัง OPEN + capacity พอ → CONFIRMED, ไม่งั้น auto-refund |
| Payment succeeds after client timeout | ✅ เหมือนเดิม (poll `getCharge` ใน 10 นาที) |
| Duplicate payment webhook | ✅ |
| User refresh after success | ✅ |
| Event cancellation after sale | ผู้จัดยกเลิกงาน: ก่อน SECURED คืนเต็ม / หลัง SECURED รอเงินจากผู้จัด |
| Ticket already used | ✂️ ตรวจไม่ได้ → ใช้ Dispute |
| Ticket already resold | 1 active listing ต่อ ticket (DB constraint) |
| ➕ ใหม่ | ผู้จัด **เลื่อน** `onSaleAt` (ขยับ reveal window + แจ้งทุกฝ่าย) · แพลตฟอร์มต้นทางล่ม · ลูกค้าเปลี่ยนรหัสผ่านก่อนวันกด · OTP ของแพลตฟอร์มไม่มา · บัญชีบริษัทถูกระงับ · ทีมงานกดได้บางใบ (`allowPartial`) · ราคาจริงต่ำกว่าคาดมาก (คืนส่วนต่างใหญ่) · ลูกค้ายกเลิกหลัง `requestCloseAt` (ไม่ได้) · ค่าบัตรที่บริษัทจ่ายไม่ตรง statement |

กลุ่ม Rental / Resale / Wallet ✅ ตาม PDF + ➕ Resale: ผู้ขายไม่ส่งมอบ, ผู้ซื้อไม่ยืนยัน (auto-complete หลัง dispute window)

---

## ส่วนที่ 54–62: Privacy, Settings, Decisions, Protocol, DoD, Phases, Checklist, Principles

| หัวข้อ PDF | การตีความ |
| --- | --- |
| 54 Retention | ✅ + PDPA (`06` §7) · credential ลูกค้าเก็บ ≤ 24 ชม. |
| 55 Configurable settings "Seat hold duration, Resale fee, Payout delay, …" | 🔁 = `agent.paymentHoldMinutes`, `resale.sellerFeePercent`, `resale.releaseHours`, `payout.minSatang`, `rental.lateFeeMultiplier`, … (36 keys ใน `05` §8) · ➕ `agent.feePercent`, `agent.decisionTimeoutMinutes`, `agent.maxRequestsPerAgent` |
| 56 Open decisions "Ticket ownership transfer and QR regeneration" | 🔁 → **วิธีส่งมอบที่แต่ละแพลตฟอร์มอนุญาต** (Q1b) · ที่เหลือ map กับ Q1–Q14 ใน `08-open-questions.md` (ส่วนใหญ่มีค่าตั้งต้นแล้ว) · ➕ ที่ PDF ไม่มี: Q1f กฎหมายการกดแทน/ใช้บัญชีลูกค้า |
| 57 Claude Development Protocol | ✅ **นำเข้า CLAUDE.md** (restate + ผลกระทบ 7 ด้าน; เรื่องเงิน/ownership/security ต้องถาม) · ➕ เพิ่ม "Credential/Vault" ใน high-risk list |
| 58 Definition of Done 14 ข้อ | ✅ รวมกับ `07` §2 |
| 59 Phases "Phase 2 Ticketing (Event, Venue, Seat Map, Seat Lock, E-Ticket, QR)" | 🔁 **Phase 2 = Booking Agent** (Listing, Request, Payment/Escrow, Planner, Console, Review, Delivery) · ลำดับจริงตาม sprint S0–S8 ใน `07` §1 |
| 60 Release checklist "Seat concurrency, Resale ownership" | 🔁 "Capacity concurrency", "Resale escrow/delivery" + ➕ ซ้อมวันเปิดขาย (rehearsal), credential purge, Agent Console ภายใต้โหลด |
| 61 Final principles 13 ข้อ | ✅ ทั้งหมด · "Ownership must always be explicit" = ownerId ของ Ticket + สถานะส่งมอบชัดเจน |
| 62 Change log template, Appendix A–E | ✅ นำเข้า `docs/templates/` |

---

## สรุปสั้น: ตัดอะไร เก็บอะไร เพิ่มอะไร

**✂️ ตัดจาก PDF** — Seat Map/Section/Row/Seat, Seat states, Seat Hold, Ticket Type quota, QR issuance/validation/scan, ticket_validations, "invalidate old access + issue new e-ticket" ตอน resale, `/seats`

**✅ เก็บจาก PDF (repo ยังไม่มี → ต้องนำเข้า)** — UI states 11 แบบ, Edge case catalog (ฉบับแปลงแล้วข้างบน), Claude Development Protocol, Change log template, Template ภาคผนวก A–D, หลักการ alert เหนือ analytics, Idempotent ops checklist

**➕ ของ repo ที่ PDF ไม่มีและเป็นหัวใจ** — Booking Request + เงื่อนไข 1–4, Escrow + คืนส่วนต่าง, Agent/Planner/Console/Review, Credential Vault, Booking Accounts, Delivery + ยืนยัน, Dispute, Waitlist, Maker–Checker, Outbox, ตาราง ledger postings, Notification เฉพาะวันเปิดขาย
