# 05 — Business Rules, State Machines & Ledger

ตัวเลขทุกตัวในไฟล์นี้คือ **ค่าตั้งต้น** ที่ Admin ปรับได้ใน System Settings (key อยู่ในวงเล็บ `…`)
ถ้าโค้ดต้องใช้ค่าใดที่ไม่มีในไฟล์นี้ → ถามก่อน (ดู `08-open-questions.md`)

---

## 1. Booking Agent — บริการกดบัตรแทน

Trion Next **ไม่ได้ขายบัตรเอง** เราเป็นตัวแทนกดบัตรบนแพลตฟอร์มขายบัตรของผู้จัด (เช่น ระบบขายบัตรของงานนั้นๆ) ให้ลูกค้า แล้วส่งมอบบัตรให้
ระบบออกแบบเป็น **คำขอจองแทน (Booking Request)** ภายใต้ **หมวดบริการ (ServiceCategory)** — Phase 1 เปิดเฉพาะ `EVENT_TICKET`; หมวดอื่น (เช่น `RESTAURANT`) เพิ่มได้ใน Phase 2 โดยใช้ request/payment/assignment/delivery ชุดเดิม เปลี่ยนเฉพาะฟอร์ม “เงื่อนไข”

### 1.1 แหล่งของงาน (Event Listing)
- **Curated**: Admin ลงงานที่เปิดรับฝากกด — ชื่องาน, ศิลปิน, แพลตฟอร์มต้นทาง + ลิงก์, วัน-เวลาเปิดขาย (`onSaleAt`), รอบ, โซนพร้อมราคาหน้าบัตร, limit ใบต่อบัญชีของแพลตฟอร์ม, ช่องทางส่งมอบที่เป็นไปได้, เปอร์เซ็นต์ค่าบริการ, จำนวนคำขอสูงสุดที่รับ (`capacity`) และเวลาปิดรับคำขอ (`requestCloseAt`)
- **Custom**: ลูกค้าส่งชื่องาน/ลิงก์/รายละเอียดมาเอง → สถานะ `QUOTE_PENDING` → ทีมงานตรวจและเสนอราคา (สร้าง EventListing ภายใน หรือผูกกับงานที่มีอยู่) ภายใน `agent.quoteSlaHours` = 12 ชม. → ลูกค้ายอมรับแล้วจึงชำระเงิน
- **R-A1** รับคำขอได้ไม่เกิน `capacity` ต่องาน/รอบ (นับคำขอที่ชำระแล้ว) — เพราะจำนวนทีมงานและบัญชีที่ใช้กดมีจำกัด; เต็มแล้วเปิด Waitlist (ไม่เก็บเงิน)
- **R-A2** ปิดรับคำขอที่ `requestCloseAt` (ค่าเริ่มต้น `onSaleAt − agent.requestCloseHours` = 24 ชม.) เพื่อให้มีเวลาจัดสรรทีมงานและเตรียมบัญชี

### 1.2 เงื่อนไขที่ลูกค้าเรียงลำดับ (Preferences)
- ลูกค้ากำหนด **เงื่อนไข 1–4** (อย่างน้อย 1 ข้อ, สูงสุด `agent.maxPreferences` = 4) เรียงตามลำดับความต้องการ
- แต่ละข้อ: รอบ (showtime), โซน (หรือ “โซนใดก็ได้ในช่วงราคา”), จำนวนใบ, ราคาต่อใบสูงสุด, ต้องนั่งติดกันหรือไม่ (`seatsTogether`), รับบางใบได้หรือไม่ (`allowPartial` + ขั้นต่ำกี่ใบ)
- ทีมงานกดตามลำดับ 1 → 4: ได้ข้อแรกที่ทำได้ถือว่า **สำเร็จ** ไม่ต้องติดต่อลูกค้า
- ถ้า **ไม่ได้ทั้ง 4 ข้อ** → สถานะ `NEEDS_CUSTOMER_DECISION`: ทีมงานติดต่อลูกค้า (ระบบส่ง LINE/Push/โทร) เสนอทางเลือกที่มีอยู่ ณ ขณะนั้น ลูกค้าตอบในแอปภายใน `agent.decisionTimeoutMinutes` = 15 นาที (ช่วงเปิดขายบัตรหมดเร็ว) → ยอมรับ (อาจจ่ายเพิ่มหรือได้เงินคืนส่วนต่าง) หรือปฏิเสธ (คืนค่าบัตรเต็ม ไม่คืนค่าบริการ — ดู §1.3); ไม่ตอบภายในเวลา = ปฏิเสธ

### 1.3 การชำระเงิน
- **จ่ายเต็มก่อน**: `ยอดชำระ = max ของทุกเงื่อนไข (ราคาต่อใบสูงสุด × จำนวน + ค่าธรรมเนียมแพลตฟอร์มต้นทางโดยประมาณ) + ค่าบริการ`
- **ค่าบริการ** = `feePercent` (ต่องาน, ค่าเริ่มต้น `agent.feePercent` = 10%) × ราคาบัตรจริง, ขั้นต่ำ `agent.minFeeSatang` = 20000 (200 บาท) ต่อคำขอ — ตอนจ่ายคิดจากยอดสูงสุด แล้วปรับตามราคาจริงตอนปิดงาน
- เงินทั้งหมดเข้า **ESCROW** จนกว่าจะปิดงาน
- **สำเร็จ**: ตัดค่าบัตรจริง + ค่าบริการจริงออกจาก escrow, **คืนส่วนต่างอัตโนมัติ** (เข้า Wallet ทันที หรือช่องทางเดิมตามที่เลือกตอนสั่ง)
- **ไม่สำเร็จ (`FAILED`: บัตรหมด / ลูกค้าปฏิเสธทางเลือก / ไม่ตอบทางเลือกภายในเวลา)**: คืน **ค่าบัตรเต็มจำนวน** (ยอดสูงสุดที่จ่ายไว้ + ส่วนต่างทางเลือกที่จ่ายเพิ่ม ถ้ามี) แต่ **ไม่คืนค่าบริการ** (`agent.refundFeeOnFailure` = false) — ค่าบริการที่เก็บ = ค่าบริการที่ชำระล่วงหน้า (`estFeeSatang` คิดจากยอดสูงสุด หักส่วนลดคูปองแล้ว; ฐานคิดนี้เป็นค่าตั้งต้น ดู `08-open-questions.md` Q1g)
- หน้าสรุปยอดก่อนชำระ, หน้าตอบทางเลือก และเงื่อนไขบริการ ต้องแจ้งชัดเจนว่า “กดไม่สำเร็จ คืนค่าบัตรเต็มจำนวน แต่ไม่คืนค่าบริการ”
- **งานยกเลิกก่อน SECURED**: คืนเต็มจำนวนรวมค่าบริการ
- ลูกค้ายกเลิกเองได้ก่อน `requestCloseAt` คืนเต็มจำนวนรวมค่าบริการ; หลังจากนั้นยกเลิกไม่ได้ (ทีมงานเตรียมการแล้ว)
- ทางเลือกที่แพงกว่ายอดที่จ่าย → ออก order เรียกเก็บส่วนต่าง (ต้องจ่ายภายใน decision timeout)

### 1.4 บัญชีที่ใช้กด (Booking Account)
ขึ้นกับเงื่อนไขของแต่ละแพลตฟอร์ม — Admin กำหนดใน EventListing ว่ารองรับวิธีใด และลูกค้าเลือกตอนสั่ง (ถ้ามีหลายวิธี)

| วิธี | ใช้เมื่อ | ข้อกำหนดของระบบ |
| --- | --- | --- |
| `COMPANY_ACCOUNT` | แพลตฟอร์มอนุญาตโอนบัตร/เปลี่ยนชื่อผู้ถือ | Pool บัญชีบริษัทใน Admin (ไม่ผูกกับคำขอเดียว), จำกัดจำนวนคำขอต่อบัญชีตาม limit ของแพลตฟอร์ม, ส่งมอบด้วยการโอน |
| `CUSTOMER_ACCOUNT` | บัตรต้องอยู่ในชื่อ/บัญชีผู้ซื้อ | ลูกค้ากรอก username/password ของแพลตฟอร์มนั้นใน **Credential Vault**: เข้ารหัสด้วย key แยก, ทีมงานที่ได้รับมอบหมายเท่านั้นเปิดดูได้ในช่วง `onSaleAt − 2 ชม.` ถึง `onSaleAt + 6 ชม.`, ทุกการเปิดดูลง Audit, **ลบอัตโนมัติ** เมื่อคำขอปิดหรือเกิน 24 ชม.; ลูกค้าต้องยินยอมเงื่อนไขพิเศษ และแนะนำให้เปลี่ยนรหัสหลังเสร็จ; OTP ของแพลตฟอร์มทีมงานขอผ่านแชตในคำขอ |
| `PHYSICAL` | บัตรกระดาษ/รับหน้างาน | ส่งมอบด้วยการจัดส่ง (tracking) หรือนัดรับ |

> ข้อควรระวัง: การกดแทนและการใช้บัญชีลูกค้าอาจขัดเงื่อนไขของบางแพลตฟอร์มหรือผู้จัด — Admin ต้องบันทึกว่าแต่ละแพลตฟอร์มอนุญาตอะไร และที่ปรึกษากฎหมายควรตรวจก่อนเปิดใช้ (ดู `08-open-questions.md`)

### 1.5 การมอบหมายงาน (Assignment) และวันเปิดขาย
- Admin (OPS) มอบหมายคำขอให้ทีมงาน (`AGENT`) ก่อน `onSaleAt − agent.assignLeadHours` (2 ชม.); ระบบแนะนำการกระจายงานตาม capacity ต่อคน (`agent.maxRequestsPerAgent` = 3 ต่อรอบเปิดขาย) และลำดับคิว (ชำระก่อนได้ก่อน)
- **Agent Console** (หน้าเดียวต่อรอบเปิดขาย): รายการคำขอที่ได้รับ, เงื่อนไข 1–4, ปุ่มเปิด credential (มี countdown), checklist, ปุ่มบันทึกผล
- บันทึกผล: เงื่อนไขที่ได้ (1–4 หรือ ALTERNATIVE), จำนวนใบ, โซน/แถว/ที่นั่ง, ราคาจริงต่อใบ, ค่าธรรมเนียมแพลตฟอร์มจริง, เลขคำสั่งซื้อของแพลตฟอร์ม และ **หลักฐาน** (ภาพยืนยันการซื้อ/ใบเสร็จ) — บังคับแนบ
- ยอดจริงต้อง ≤ ยอดสูงสุดของเงื่อนไขนั้น; เกินกว่านั้นต้องเป็น ALTERNATIVE ที่ลูกค้ายอมรับ
- **Supervisor (OPS) ตรวจผล** (ราคาตรงหลักฐาน) ก่อนระบบตัดเงินจาก escrow — Maker (agent) ≠ Checker
- ค่าบัตรที่ทีมงานจ่ายให้แพลตฟอร์ม: จ่ายด้วยบัตรบริษัท/บัญชีบริษัท → บันทึกเป็นต้นทุน (`AGENT_PURCHASE`) ใน ledger

### 1.6 การส่งมอบ (Delivery)
| ช่องทาง | สถานะ / หลักฐาน |
| --- | --- |
| โอนบัตรเข้าบัญชีแพลตฟอร์มของลูกค้า | ทีมงานโอน → แนบหลักฐาน → ลูกค้ากดยืนยันได้รับ |
| อยู่ในบัญชีลูกค้าอยู่แล้ว (`CUSTOMER_ACCOUNT`) | ส่งมอบทันทีเมื่อกดสำเร็จ → ลูกค้ายืนยันว่าเห็นบัตรในบัญชี |
| ไฟล์ E-ticket (PDF/ภาพ) | อัปโหลดไฟล์เข้า private bucket → ลูกค้าดาวน์โหลดใน “บัตรของฉัน” |
| บัตรกระดาษ | จัดส่ง (เลข tracking) หรือนัดรับ → ลูกค้ายืนยัน |

- ลูกค้ายืนยันได้รับ → `COMPLETED`; ไม่ยืนยันภายใน `agent.autoCompleteHours` = 72 ชม. หลังส่งมอบ (และก่อนวันงาน) → auto-complete
- ลูกค้าแจ้งปัญหาได้ก่อน complete → Dispute
- บัตรที่ได้รับผ่าน Trion Next แสดงใน “บัตรของฉัน” พร้อมรายละเอียด และลงฝากขายต่อแบบ **Verified** ได้ (ดู §3)

### 1.7 Booking Request state machine
| From | To | Trigger | ผู้กระทำ |
| --- | --- | --- | --- |
| DRAFT | QUOTE_PENDING | ส่งคำขอแบบ Custom | user |
| QUOTE_PENDING | QUOTED / REJECTED | ทีมงานเสนอราคา / รับไม่ได้ | OPS |
| DRAFT / QUOTED | PENDING_PAYMENT | ลูกค้ายืนยันเงื่อนไข + ยอดชำระ | user |
| PENDING_PAYMENT | CONFIRMED | order.paid | system |
| PENDING_PAYMENT | EXPIRED | ไม่จ่ายภายใน `agent.paymentHoldMinutes` = 30 นาที | system |
| CONFIRMED | CANCELLED | ลูกค้ายกเลิกก่อน `requestCloseAt` (คืนเต็ม) / งานยกเลิก | user / system |
| CONFIRMED | ASSIGNED | มอบหมายทีมงาน + บัญชี | OPS |
| ASSIGNED | IN_PROGRESS | ถึงเวลาเปิดขาย / agent เริ่มงาน | agent |
| IN_PROGRESS | RESULT_SUBMITTED | agent บันทึกผลสำเร็จ (เงื่อนไข 1–4) | agent |
| IN_PROGRESS | NEEDS_CUSTOMER_DECISION | ไม่ได้ทั้ง 4 ข้อ แต่มีทางเลือก | agent |
| IN_PROGRESS | FAILED | ไม่ได้และไม่มีทางเลือก (บัตรหมด) | agent |
| NEEDS_CUSTOMER_DECISION | IN_PROGRESS | ลูกค้ายอมรับทางเลือก (จ่ายส่วนต่างแล้วถ้ามี) | user |
| NEEDS_CUSTOMER_DECISION | FAILED | ลูกค้าปฏิเสธ / หมดเวลา | user / system |
| RESULT_SUBMITTED | SECURED | Supervisor ตรวจผ่าน → ตัด escrow + คืนส่วนต่าง | OPS → system |
| RESULT_SUBMITTED | IN_PROGRESS | Supervisor ตีกลับให้แก้ | OPS |
| SECURED | DELIVERED | ส่งมอบพร้อมหลักฐาน | agent / OPS |
| DELIVERED | COMPLETED | ลูกค้ายืนยัน / auto-complete | user / system |
| SECURED / DELIVERED | DISPUTED | ลูกค้าแจ้งปัญหา | user |
| DISPUTED | COMPLETED / REFUNDED | Admin ตัดสิน | OPS |
| FAILED | REFUNDED | คืนค่าบัตรเต็มจำนวนสำเร็จ (ไม่คืนค่าบริการ) | system |
| CANCELLED | REFUNDED | คืนเงินสำเร็จ | system |

### 1.8 ฟลว์ภาพรวม

```mermaid
flowchart LR
  A[เลือกงาน Curated / ส่งลิงก์ Custom] --> B[เรียงเงื่อนไข 1–4]
  B --> C[จ่ายเต็มยอดสูงสุด → ESCROW]
  C --> D[มอบหมายทีมงาน + บัญชี]
  D --> E{วันเปิดขาย: ได้ตามเงื่อนไขข้อใด?}
  E -- ข้อ 1–4 --> F[บันทึกผล + หลักฐาน → Supervisor ตรวจ]
  E -- ไม่ได้ทั้ง 4 --> G{ติดต่อลูกค้า: รับทางเลือก?}
  G -- รับ --> F
  G -- ไม่รับ / หมดเวลา --> R[คืนค่าบัตรเต็มจำนวน · ไม่คืนค่าบริการ]
  F --> H[ตัดค่าบัตรจริง + ค่าบริการ · คืนส่วนต่าง]
  H --> I[ส่งมอบบัตร → ลูกค้ายืนยัน → COMPLETED]
```

---

## 2. Rental

### 2.1 ราคาและความพร้อม
- ราคา = แพ็กที่ถูกที่สุดที่ครอบจำนวนวัน (เช่น 1/3/7 วัน) + วันเกินคิด `extraDaySatang`; นับวันแบบ 24 ชม. ปัดขึ้น (เกิน `rental.graceMinutes` = 60 นาทีนับเป็นวันเพิ่ม)
- ขั้นต่ำ 1 วัน สูงสุด `rental.maxDays` = 14 วัน; จองล่วงหน้าได้ไม่เกิน 90 วัน และไม่น้อยกว่า `rental.minLeadHours` = 12 ชม.
- เวลารับ-คืนต้องอยู่ในเวลาทำการของสาขา
- Unit ว่าง = ไม่มี booking active ที่ช่วง `[startAt, bufferEndAt)` ทับ และ `status = AVAILABLE`
- `bufferEndAt = endAt + rental.bufferHours` (= 24 ชม.)
- จัดสรร unit: เลือก unit สภาพดีที่สุดที่ว่าง, เท่ากันเลือกที่ถูกใช้น้อยสุด (กระจายการสึกหรอ); การจองใช้ exclusion constraint เป็นด่านสุดท้าย (เกิด conflict → ลอง unit ถัดไป สูงสุด 3 ครั้ง)
- อุปกรณ์เสริมนับจาก `stock` − ที่ถูกจองซ้อนช่วงเวลา

### 2.2 มัดจำและค่าปรับ
- มัดจำ = `RentalProduct.depositSatang` ชำระพร้อมค่าเช่า (ไม่ใช่ pre-auth ใน Phase 1) → ledger `USER_DEPOSIT_HELD`
- OPS ต้องตรวจสภาพ (INSPECTED) ภายใน `rental.depositReleaseDays` = 3 วันทำการหลังรับคืน (SLA; เกินแล้ว dashboard แจ้งเตือน)
- เมื่อ OPS กด Complete ระบบคืนมัดจำ (หักค่าปรับ/ค่าเสียหายแล้ว) ตาม `RentalBooking.depositRefundTo` ที่ผู้ใช้เลือกตอน checkout: `WALLET` = เข้าทันที, `ORIGINAL` = refund ผ่าน gateway (ระยะเวลาขึ้นกับธนาคาร)
- ค่าคืนช้า = ค่าเช่ารายวัน × 1.5 ต่อวันที่เกิน (`rental.lateFeeMultiplier`)
- ค่าเสียหาย: Admin ประเมินพร้อมรูปหลักฐาน; หักจากมัดจำก่อน ส่วนเกินออก Order เรียกเก็บเพิ่ม; ผู้ใช้โต้แย้งได้ผ่าน Dispute (`POST /me/rentals/:bookingNo/dispute`) ภายใน 7 วัน
- ยกเลิกโดยผู้ใช้: ≥ 72 ชม. ก่อนรับ คืน 100%, 24–72 ชม. คืน 50% ของค่าเช่า, < 24 ชม. ไม่คืนค่าเช่า (มัดจำคืนเต็มเสมอ)

### 2.3 Rental state machine
| From | To | Trigger | ผู้กระทำ |
| --- | --- | --- | --- |
| PENDING_PAYMENT | CONFIRMED | order.paid | system |
| PENDING_PAYMENT | EXPIRED | hold หมดอายุ (15 นาที, `rental.holdMinutes`) | system |
| PENDING_PAYMENT | CANCELLED | ผู้ใช้ยกเลิกก่อนจ่าย | user |
| CONFIRMED | READY_FOR_PICKUP | เตรียมเครื่อง + inspection HANDOVER | OPS |
| CONFIRMED / READY_FOR_PICKUP | CANCELLED | ผู้ใช้/OPS ยกเลิก | user / OPS |
| READY_FOR_PICKUP | ACTIVE | ส่งมอบแล้ว (`pickedUpAt`) | OPS |
| ACTIVE | OVERDUE | เลย `endAt` + grace | system |
| ACTIVE / OVERDUE | RETURNED | รับคืน (`returnedAt`, คิดค่าปรับช้า) | OPS |
| RETURNED | INSPECTED | inspection RETURN ไม่พบปัญหา | OPS |
| RETURNED | DAMAGE_CLAIM | พบความเสียหาย | OPS |
| DAMAGE_CLAIM | INSPECTED | สรุปค่าเสียหายแล้ว | OPS |
| INSPECTED | COMPLETED | OPS กด Complete → ระบบลง ledger คืนมัดจำสำเร็จ | OPS → system |

---

## 3. Resale (ฝากขายบัตร)

บัตรทุกใบอยู่บนแพลตฟอร์มของผู้จัด (เราไม่ได้ออกบัตรเอง) การฝากขายจึงใช้ **หลักฐาน + Escrow + การส่งมอบ** เสมอ

### 3.1 เงื่อนไขการลงขาย
- ผู้ขายต้อง `KYC = APPROVED` และมีบัญชีธนาคารชื่อตรงกับ KYC ก่อนถอนเงิน (ลงขายได้ก่อนผูกบัญชี)
- ต้องเลือกงานและรอบ (EventListing + Showtime ในระบบ; ถ้ายังไม่มี ผู้ขายเลือก “งานอื่น” → Admin สร้าง listing ภายในให้ตอนตรวจ)
- ปิดรับลงขายก่อนเริ่มงาน `resale.closeHoursBefore` = 6 ชม.
- **เพดานราคา**: `askPrice ≤ faceValue × capPct / 100` โดย `capPct = EventListing.resalePriceCapPct ?? resale.priceCapPercent (120)`; ราคาขั้นต่ำ 100 บาท
- ค่าธรรมเนียม: ผู้ขาย `resale.sellerFeePercent` = 10%, ผู้ซื้อ `resale.buyerFeePercent` = 5% (ขั้นต่ำ 20 บาท) — `payoutSatang = askPrice − sellerFee`
- ขายเป็นชุด (`quantity > 1`) ต้องซื้อทั้งชุด
- Hold ระหว่างผู้ซื้อ checkout = `resale.holdMinutes` (10 นาที)
- แก้ราคาได้ขณะ LISTED โดยไม่ต้องตรวจใหม่; แก้ข้อมูลบัตรขณะ LISTED → กลับเป็น PENDING_REVIEW; แก้ได้ใน REJECTED เพื่อส่งใหม่

### 3.2 แหล่งที่มาของบัตร
| `source` | ความหมาย | การตรวจ |
| --- | --- | --- |
| `VIA_TRION` | บัตรที่ได้จากบริการกดแทนของเรา (เลือกจาก “บัตรของฉัน”) | ข้อมูลบัตรและ `faceValue` ดึงจากผลการกด (แก้ไม่ได้) → **LISTED ทันที** + badge “Verified by Trion Next” |
| `EXTERNAL` | บัตรที่ผู้ขายซื้อเอง | แนบหลักฐานการซื้อ + ภาพบัตร → `PENDING_REVIEW` → Admin ตรวจภายใน 24 ชม. (เหตุผล reject เป็น template) |

### 3.3 การขายและส่งมอบ
- ขายได้ → `SOLD` (เงินผู้ซื้อเข้า ESCROW) → ผู้ขายต้องส่งมอบภายใน `resale.deliveryHours` = 24 ชม. (หรือก่อนงาน 6 ชม. แล้วแต่อย่างใดถึงก่อน) ด้วยวิธีที่แพลตฟอร์มต้นทางรองรับ (โอนบัตร, ส่งไฟล์, จัดส่งบัตรกระดาษ) + หลักฐาน → `DELIVERED`
- `VIA_TRION` ที่ยังอยู่ในบัญชีบริษัท: ทีมงานโอนให้ผู้ซื้อแทนผู้ขายได้ทันที
- ผู้ซื้อกดยืนยัน → `COMPLETED`; ไม่กดและไม่มี dispute ภายใน `showtime.startsAt + resale.disputeWindowHours` (2 ชม.) → auto-complete — เงินจึงไม่ถูกปล่อยก่อนหมดสิทธิ์ dispute
- COMPLETED → เงินเข้า `USER_PENDING` ของผู้ขาย และปลดเป็น `USER_AVAILABLE` หลัง `resale.releaseHours` = 24 ชม. (กัน chargeback)
- ผู้ขายไม่ส่งมอบตามกำหนด → refund ผู้ซื้อเต็มจำนวน, ผู้ขายโดน flag (ครั้งที่ 2 ระงับสิทธิ์ฝากขาย)

### 3.4 Escrow flow

```mermaid
flowchart LR
  A[ผู้ขายลงประกาศ] --> B{ได้บัตรผ่าน Trion Next?}
  B -- ใช่ --> L[LISTED + Verified]
  B -- ไม่ --> R{Admin ตรวจผ่าน?}
  R -- ไม่ --> X[REJECTED → แก้แล้วส่งใหม่]
  R -- ใช่ --> L
  L --> P[ผู้ซื้อจ่าย → เงินเข้า ESCROW]
  P --> D[ผู้ขายส่งมอบ → DELIVERED]
  D --> C{ผู้ซื้อยืนยัน / หมดเวลา dispute?}
  C -- ใช่ --> T[COMPLETED → ปล่อยเงินผู้ขาย]
  C -- แจ้งปัญหา --> Z[DISPUTED → Admin ตัดสิน]
```

### 3.5 Resale state machine
| From | To | Trigger |
| --- | --- | --- |
| DRAFT | LISTED | submit (`VIA_TRION`) |
| DRAFT | PENDING_REVIEW | submit (`EXTERNAL`) |
| PENDING_REVIEW | LISTED / REJECTED | Admin approve / reject |
| REJECTED | PENDING_REVIEW | ผู้ขายแก้แล้วส่งใหม่ |
| LISTED | PENDING_REVIEW | แก้ข้อมูลบัตร (EXTERNAL) |
| LISTED | RESERVED | ผู้ซื้อเริ่ม checkout |
| RESERVED | LISTED | order หมดอายุ/ยกเลิก |
| RESERVED | SOLD | order.paid |
| SOLD | DELIVERED | ส่งมอบพร้อมหลักฐาน |
| SOLD | REFUNDED | เลยเวลาส่งมอบ |
| SOLD / DELIVERED | DISPUTED | ผู้ซื้อแจ้งปัญหา (ก่อน `startsAt + disputeWindowHours`) |
| DELIVERED | COMPLETED | ผู้ซื้อยืนยัน / auto-complete |
| DISPUTED | COMPLETED / REFUNDED | Admin ตัดสิน |
| DRAFT / LISTED / PENDING_REVIEW / REJECTED | CANCELLED | ผู้ขายยกเลิก / Admin ซ่อน (`cancelledBy`) |
| DRAFT / LISTED / PENDING_REVIEW | EXPIRED | ถึงเวลาปิดรับก่อนงาน |

---

## 4. Order & Payment state machines

### Order
Order คือ “การชำระเงิน 1 ครั้ง” ผูกกับ BookingRequest, RentalBooking หรือ ResaleListing (`purpose`: `AGENT_REQUEST` | `AGENT_TOPUP` | `RENTAL` | `RENTAL_EXTENSION` | `RENTAL_DAMAGE` | `RESALE`)

| From | To | Trigger |
| --- | --- | --- |
| PENDING_PAYMENT | PAID | payment SUCCEEDED |
| PENDING_PAYMENT | EXPIRED | `holdExpiresAt` ผ่านไป |
| PENDING_PAYMENT | CANCELLED | ผู้ใช้ยกเลิก |
| EXPIRED | PAID | webhook มาช้า และสิ่งที่จองยังว่าง (คำขอยังไม่ปิดรับ / unit ยังว่าง / listing ยังไม่ขาย) |
| PAID | FULFILLED | AGENT: คำขอ COMPLETED หรือคืนเงินครบ · RENTAL: booking CONFIRMED · RESALE: listing COMPLETED |
| PAID / FULFILLED / PARTIALLY_REFUNDED | REFUND_REQUESTED | ผู้ใช้/SYSTEM ขอคืน (เก็บ `statusBeforeRefund`) |
| REFUND_REQUESTED | (`statusBeforeRefund`) | คำขอถูกปฏิเสธ |
| REFUND_REQUESTED | REFUNDED / PARTIALLY_REFUNDED | refund สำเร็จ |
| PAID | PARTIALLY_REFUNDED | AGENT คืนส่วนต่างอัตโนมัติหลัง SECURED · AGENT คืนค่าบัตร (ไม่รวมค่าบริการ) เมื่อ FAILED |

- Webhook มาช้าและสิ่งที่จองไม่ว่างแล้ว: order คง `EXPIRED`, payment ถูก auto-refund และแจ้งผู้ใช้

### Ticket (บัตรของฉัน)
`Ticket` = ข้อมูลบัตรที่ได้จากการกดแทน (ไม่ใช่บัตรที่เราออกเอง): `HELD_BY_COMPANY → DELIVERED → (LISTED_FOR_RESALE → TRANSFERRED_OUT)` · `HELD_BY_COMPANY | DELIVERED → CANCELLED` (งานยกเลิก)

### Refund
`REQUESTED → APPROVED → PROCESSING → SUCCEEDED | FAILED` · `REQUESTED → REJECTED` · `FAILED → PROCESSING` (retry หรือเปลี่ยนเป็นคืนเข้า wallet)
- Maker: admin ที่ตรวจคำขอผู้ใช้ (`makerAdminId`) หรือ SYSTEM (event ยกเลิก / auto-refund) · Checker: FINANCE (`approvedById ≠ makerAdminId`)
- Auto-refund ของระบบ (double charge, webhook ช้าแต่ที่นั่งขายแล้ว, ผู้ขาย resale ไม่ส่งมอบ) ข้าม checker ได้ แต่ต้องลง audit

### Dispute
`OPEN → UNDER_REVIEW → RESOLVED_BUYER | RESOLVED_SELLER → CLOSED`

### KYC
`NONE → PENDING → APPROVED | REJECTED` · `REJECTED → PENDING` (ส่งใหม่)

### Event Listing
| From | To | Trigger |
| --- | --- | --- |
| DRAFT | OPEN | Admin เปิดรับคำขอ |
| OPEN | FULL | คำขอครบ `capacity` (เปิด waitlist) |
| FULL | OPEN | มีคำขอยกเลิก / Admin เพิ่ม capacity |
| OPEN / FULL | CLOSED | ถึง `requestCloseAt` |
| CLOSED | ENDED | หลังวันงาน |
| ทุกสถานะก่อน ENDED | CANCELLED | ผู้จัดยกเลิกงาน → คืนเงินทุกคำขอที่ยังไม่ SECURED; ที่ SECURED แล้วคืนตามนโยบายผู้จัด (เมื่อแพลตฟอร์มคืนเงินมา) |

### Payment
`PENDING → SUCCEEDED | FAILED | EXPIRED | REQUIRES_ACTION` · `REQUIRES_ACTION → SUCCEEDED | FAILED | EXPIRED`
- ใช้ Wallet: ส่ง `useWalletSatang` ใน `POST /orders/:id/payments`; ถ้าครอบคลุมทั้งยอด ไม่เรียก gateway (Payment `provider = wallet`, `method = WALLET`, SUCCEEDED ทันที)
- 1 order มีหลาย payment attempt ได้ แต่ `SUCCEEDED` ได้ไม่เกิน 1 — ถ้าเกิด double charge → auto refund ตัวที่สอง

### Payout
| From | To | ใคร |
| --- | --- | --- |
| REQUESTED | APPROVED / REJECTED | FINANCE (checker); REJECTED คืนยอดเข้า `USER_AVAILABLE` |
| APPROVED | PROCESSING | ใส่ batch + export ไฟล์โอน |
| PROCESSING | PAID | upload สลิป (ผู้ทำ ≠ ผู้อนุมัติ) |
| PROCESSING | FAILED | โอนไม่สำเร็จ → คืนยอดเข้า `USER_AVAILABLE` |

กติกา: ถอนขั้นต่ำ `payout.minSatang` = 10000 (100 บาท), ค่าธรรมเนียมถอน `payout.feeSatang` = 0, จ่ายรอบ `payout.schedule` = ทุกวันทำการ 1 รอบ, บัญชีใหม่ต้องรอ `payout.newBankAccountHoldHours` = 24 ชม. ก่อนถอนครั้งแรก

---

## 5. Ledger postings (double-entry)

ทุกบรรทัด DR = CR; `GW` = GATEWAY_CLEARING

| เหตุการณ์ | Debit | Credit | จำนวน |
| --- | --- | --- | --- |
| ชำระคำขอกดแทน (order.paid) | GW | ESCROW | ยอดสูงสุด + ค่าบริการ |
| ทีมงานจ่ายค่าบัตรให้แพลตฟอร์ม (บัตร/บัญชีบริษัท) | AGENT_TICKET_COST | PLATFORM_BANK | ราคาบัตรจริง + ค่าธรรมเนียมแพลตฟอร์ม |
| คำขอ SECURED: เบิกต้นทุนบัตร | ESCROW | AGENT_TICKET_COST | ราคาบัตรจริง + ค่าธรรมเนียมแพลตฟอร์ม |
| | ESCROW | PLATFORM_FEE | ค่าบริการจริง |
| | ESCROW | USER_AVAILABLE หรือ REFUND_CLEARING | ส่วนต่างคืนลูกค้า |
| คำขอ FAILED: คืนค่าบัตร | ESCROW | USER_AVAILABLE หรือ REFUND_CLEARING | ยอดที่จ่ายทั้งหมด − ค่าบริการ |
| | ESCROW | PLATFORM_FEE | ค่าบริการ (ไม่คืน) |
| คำขอ CANCELLED (ลูกค้ายกเลิกก่อนปิดรับ / งานยกเลิก) | ESCROW | USER_AVAILABLE หรือ REFUND_CLEARING | ยอดที่จ่ายทั้งหมด |
| จ่ายส่วนต่างทางเลือก (AGENT_TOPUP) | GW | ESCROW | ส่วนต่าง |
| เช่า (order.paid) | GW | PLATFORM_REVENUE | ค่าเช่า + ค่าส่ง |
| | GW | USER_DEPOSIT_HELD(user) | มัดจำ |
| คืนมัดจำเข้า wallet | USER_DEPOSIT_HELD | USER_AVAILABLE | มัดจำ − ค่าเสียหาย − ค่าปรับ |
| หักค่าเสียหาย/ปรับ | USER_DEPOSIT_HELD | PLATFORM_REVENUE | ค่าเสียหาย/ปรับ |
| ซื้อ resale (order.paid) | GW | ESCROW | askPrice |
| | GW | PLATFORM_FEE | buyerFee |
| ปล่อย escrow | ESCROW | USER_PENDING(seller) | payout |
| | ESCROW | PLATFORM_FEE | sellerFee |
| pending → available | USER_PENDING | USER_AVAILABLE | payout |
| refund ผู้ซื้อ resale | ESCROW | REFUND_CLEARING | askPrice (+ buyerFee: PLATFORM_FEE → REFUND_CLEARING) |
| refund ไปช่องทางเดิม สำเร็จ | REFUND_CLEARING | GW | ยอดคืน |
| refund เข้า wallet | REFUND_CLEARING | USER_AVAILABLE | ยอดคืน |
| ใช้ wallet จ่ายบางส่วน | USER_AVAILABLE | (แทน GW ในแถวขายของ order นั้น) | ยอดที่ใช้ — ส่วน GW ลดลงเท่ากัน (ΣGW = total − walletUsed) |
| ยื่นถอนเงิน (REQUESTED) | USER_AVAILABLE | PAYOUT_CLEARING | amount |
| ถอนถูกปฏิเสธ / โอนล้มเหลว | PAYOUT_CLEARING | USER_AVAILABLE | amount |
| โอนสำเร็จ (PAID) | PAYOUT_CLEARING | PLATFORM_BANK | amount |
| Gateway settle เข้าบัญชีบริษัท | PLATFORM_BANK | GW | net |
| ค่าธรรมเนียม gateway | PLATFORM_REVENUE | GW | fee (บันทึกตอน reconcile) |
| งานยกเลิกหลัง SECURED: แพลตฟอร์มคืนเงินเข้าบัญชีบริษัท | PLATFORM_BANK | REFUND_CLEARING หรือ USER_AVAILABLE | ยอดที่แพลตฟอร์มคืน (ค่าบริการคืนตามนโยบาย `agent.refundFeeOnEventCancel`) |
| ยกเลิกเช่า (คืนค่าเช่าตามนโยบาย) | PLATFORM_REVENUE | REFUND_CLEARING | ยอดคืน |
| ยกเลิกเช่า (คืนมัดจำ) | USER_DEPOSIT_HELD | REFUND_CLEARING หรือ USER_AVAILABLE | มัดจำ |
| คืนมัดจำไปช่องทางเดิม | USER_DEPOSIT_HELD | REFUND_CLEARING | มัดจำ − หัก |
| Auto-refund (double charge / webhook ช้า) | GW | REFUND_CLEARING | ยอด payment (ไม่เคยรับรู้รายได้) |

- 1 เหตุการณ์ = 1 `LedgerTransaction` ที่มี `idempotencyKey` (เช่น `order.paid:<orderId>`) กันลงซ้ำ
- `AGENT_TICKET_COST` ที่ค้างเกิน 7 วัน (จ่ายแพลตฟอร์มแล้วแต่ไม่มีคำขอที่ SECURED มารับ) → แจ้ง Finance ตรวจ
- `ledger-integrity` job ตรวจทุกวัน: ΣDR = ΣCR, `balanceSatang` = Σentries, USER_* ไม่ติดลบ

---

## 6. Coupon & Pricing
- คูปองของบริการกดแทนลดได้เฉพาะ **ค่าบริการ** (ไม่ลดค่าบัตร) และคิดจากค่าบริการจริงตอน SECURED; กดไม่สำเร็จ (`FAILED`) ค่าบริการถูกเก็บหลังหักส่วนลดคูปอง จึงนับว่าใช้คูปองแล้ว (ไม่คืนสิทธิ์); คืนสิทธิ์คูปองเฉพาะกรณีคืนค่าบริการเต็ม (ลูกค้ายกเลิกก่อนปิดรับ / งานยกเลิก)
- ลำดับคำนวณ (เช่า/resale): subtotal → ส่วนลดคูปอง (ไม่เกิน `maxDiscountSatang`, ไม่ลดค่ามัดจำ, ไม่ใช้กับค่าธรรมเนียม resale) → ค่าบริการ → ค่าส่ง → total
- 1 order ใช้ได้ 1 คูปอง; คูปองถูกนับใช้เมื่อ order PAID (ไม่ใช่ตอนกดใช้); order หมดอายุ → คืนสิทธิ์
- ราคาแสดงรวม VAT; ใบเสร็จแยก VAT 7% (คำนวณจากราคารวม, ปัดเศษสตางค์แบบ half-up)

---

## 7. Notification catalog

| Key | ข้อความตัวอย่าง (ไทย) | ช่องทาง default | Category |
| --- | --- | --- | --- |
| `order.paid` | การสั่งซื้อ {{orderNo}} ชำระเงินสำเร็จแล้ว | In-app, Email, LINE | TRANSACTIONAL |
| `order.expired` | คำสั่งซื้อ {{orderNo}} หมดเวลาชำระเงิน | In-app | TRANSACTIONAL |
| `agent.quoted` | ทีมงานเสนอราคาคำขอ {{requestNo}} แล้ว | In-app, LINE, Email | TRANSACTIONAL |
| `agent.confirmed` | รับคำขอกดบัตร {{eventTitle}} แล้ว เปิดขาย {{onSaleAt}} | In-app, Email, LINE | TRANSACTIONAL |
| `agent.onsale_soon` | อีก 1 ชม. เปิดขาย {{eventTitle}} — ทีมงานพร้อมกดให้คุณ | Push, LINE | REMINDER |
| `agent.otp_needed` | ทีมงานต้องการ OTP จากแพลตฟอร์มเพื่อเข้าสู่ระบบบัญชีของคุณ | Push, LINE (ด่วน) | TRANSACTIONAL |
| `agent.decision_needed` | กดตามเงื่อนไข 1–4 ไม่ได้ มีทางเลือก {{option}} — ตอบภายใน {{minutes}} นาที | Push, LINE, SMS (ด่วน) | TRANSACTIONAL |
| `agent.secured` | กดบัตรได้แล้ว! เงื่อนไขข้อ {{rank}} · คืนส่วนต่าง {{refund}} | ทุกช่องทาง | TRANSACTIONAL |
| `agent.failed` | ขออภัย กดบัตรไม่สำเร็จ ระบบคืนค่าบัตร {{amount}} ให้แล้ว (ไม่รวมค่าบริการ {{fee}}) | ทุกช่องทาง | TRANSACTIONAL |
| `agent.delivered` | ส่งมอบบัตร {{eventTitle}} แล้ว กรุณากดยืนยันว่าได้รับ | In-app, Push, LINE | TRANSACTIONAL |
| `event.reminder` | อีก 1 วันถึงงาน {{eventTitle}} | Push, LINE | REMINDER |
| `event.cancelled` | งาน {{eventTitle}} ถูกยกเลิก ระบบจะคืนเงินให้อัตโนมัติ | ทุกช่องทาง | TRANSACTIONAL |
| `refund.succeeded` | คืนเงิน {{amount}} สำเร็จแล้ว | In-app, Email | TRANSACTIONAL |
| `rental.confirmed` | ยืนยันการเช่า {{productName}} {{startAt}}–{{endAt}} | In-app, Email, LINE | TRANSACTIONAL |
| `rental.ready` | อุปกรณ์พร้อมรับที่ {{branch}} แล้ว | Push, LINE | TRANSACTIONAL |
| `rental.return_due` | ถึงกำหนดคืนกล้องพรุ่งนี้ {{endAt}} | Push, LINE | REMINDER |
| `rental.overdue` | เลยกำหนดคืน {{productName}} มีค่าปรับ {{fee}}/วัน | ทุกช่องทาง | TRANSACTIONAL |
| `rental.deposit_released` | คืนมัดจำ {{amount}} แล้ว | In-app, Email | TRANSACTIONAL |
| `resale.approved` / `resale.rejected` | ประกาศขายบัตรของคุณผ่าน/ไม่ผ่านการตรวจสอบ | In-app, Email | TRANSACTIONAL |
| `resale.sold` | บัตรที่คุณฝากขายถูกขายแล้ว | ทุกช่องทาง | TRANSACTIONAL |
| `resale.deliver_due` | กรุณาส่งมอบบัตรภายใน {{deadline}} | Push, LINE, Email | TRANSACTIONAL |
| `resale.completed` | ยอด {{amount}} เข้ากระเป๋าเงินแล้ว | In-app, Push | TRANSACTIONAL |
| `payout.paid` / `payout.failed` | โอนเงิน {{amount}} สำเร็จ/ไม่สำเร็จ | In-app, Email | TRANSACTIONAL |
| `kyc.approved` / `kyc.rejected` | ยืนยันตัวตนสำเร็จ/ไม่สำเร็จ | In-app, Email | TRANSACTIONAL |
| `wishlist.on_sale` | {{eventTitle}} เปิดขายแล้ว | Push, LINE | MARKETING |
| `agent.waitlist_open` | มีที่ว่างรับฝากกด {{eventTitle}} แล้ว | Push, LINE | TRANSACTIONAL |

TRANSACTIONAL ปิดไม่ได้ (ปิดได้เฉพาะช่องทาง push/LINE), MARKETING ต้องมี consent

---

## 8. System Settings (ค่าตั้งต้น)

| Key | Default |
| --- | --- |
| `agent.feePercent` | 10 |
| `agent.minFeeSatang` | 20000 |
| `agent.maxPreferences` | 4 |
| `agent.quoteSlaHours` | 12 |
| `agent.requestCloseHours` | 24 |
| `agent.paymentHoldMinutes` | 30 |
| `agent.assignLeadHours` | 2 |
| `agent.maxRequestsPerAgent` | 3 |
| `agent.decisionTimeoutMinutes` | 15 |
| `agent.autoCompleteHours` | 72 |
| `agent.credentialRevealBeforeMinutes` | 120 |
| `agent.credentialRetentionHours` | 24 |
| `agent.refundFeeOnEventCancel` | true |
| `agent.refundFeeOnFailure` | false |
| `rental.holdMinutes` | 15 |
| `rental.bufferHours` | 24 |
| `rental.graceMinutes` | 60 |
| `rental.maxDays` | 14 |
| `rental.minLeadHours` | 12 |
| `rental.lateFeeMultiplier` | 1.5 |
| `rental.depositReleaseDays` | 3 |
| `resale.priceCapPercent` | 120 |
| `resale.sellerFeePercent` | 10 |
| `resale.buyerFeePercent` | 5 |
| `resale.buyerFeeMinSatang` | 2000 |
| `resale.minPriceSatang` | 10000 |
| `resale.closeHoursBefore` | 6 |
| `resale.deliveryHours` | 24 |
| `resale.releaseHours` | 24 |
| `resale.holdMinutes` | 10 |
| `resale.disputeWindowHours` | 2 |
| `payout.minSatang` | 10000 |
| `payout.feeSatang` | 0 |
| `payout.newBankAccountHoldHours` | 24 |
| `payment.providers` | `{ "CARD": "mock", "PROMPTPAY": "mock", "MOBILE_BANKING": "mock" }` (WALLET ไม่ผ่าน gateway) |
| `system.maintenanceMode` | false |
| `system.deployFreezeWindows` | [] |
