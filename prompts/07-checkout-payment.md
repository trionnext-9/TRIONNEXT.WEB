# Prompt 07 — Checkout & Payment Adapter

## Goal
ชำระเงินได้ด้วยบัตร / PromptPay / Mobile banking ผ่าน Payment Adapter (Mock + gateway sandbox ตัวแรก), webhook ปลอดภัยและ idempotent, order เปลี่ยนเป็น PAID พร้อมลง ledger

## Context
- `CLAUDE.md` (§2 เงิน, Webhook, Outbox)
- `docs/02-architecture.md` §4 Payment Adapter, §5 Domain events
- `docs/04-api-spec.md` Checkout, Webhooks, §4 ตัวอย่าง flow
- `docs/05-business-rules.md` §1.3, §4 Order & Payment, §5 Ledger postings (แถวกดแทน + wallet + refund)
- `docs/03-data-model.md` Payment, PaymentEvent, Ledger*

## Tasks
1. `PaymentProvider` interface ใน `packages/shared` ตามสเปก + `PaymentProviderRegistry` (เลือกตาม `payment.providers` setting ต่อ method)
2. `MockPaymentProvider` + หน้า dev `/dev/mock-pay/[paymentId]` (ปุ่ม succeed/fail/expire ที่ยิง webhook จำลอง) — เปิดเฉพาะ non-production
3. Adapter gateway จริงตัวแรก (ถามผู้ใช้ว่าใช้เจ้าไหน ถ้ายังไม่ตัดสินใจให้ทำแค่ Mock และเขียน `ADAPTER_GUIDE.md` วิธีเพิ่ม adapter)
4. `POST /orders/:id/payments` 🔁: ตรวจ order ยัง PENDING_PAYMENT และไม่หมดเวลา, สร้าง Payment, เรียก provider, คืน ChargeResult
5. `POST /webhooks/payments/:provider`: verify signature → insert `PaymentEvent` (unique กันซ้ำ) → enqueue → ตอบ 200 ทันที; processor: อัปเดต Payment → ถ้า SUCCEEDED → transaction เดียว: Order PAID + ledger (`LedgerService.post()` พร้อม idempotencyKey) + outbox `order.paid` (consumer: agent CONFIRMED / rental CONFIRMED / resale SOLD)
6. กรณีพิเศษ: webhook มาหลัง hold หมดอายุ (ดู `04-api-spec.md` §4 ท้าย), double charge → auto refund ตัวที่สอง, payment ไม่มี webhook ภายใน 10 นาที → poll `getCharge`
7. Wallet ขั้นพื้นฐาน: `useWalletSatang` ใน payment (ใช้ยอด `USER_AVAILABLE`) และ refund เข้า wallet — หน้า wallet เต็มรูปทำใน 12
8. `LedgerService`: `post({ kind, reference, idempotencyKey, entries[] })` ตรวจ ΣDR = ΣCR, อัปเดต cached balance พร้อม version; สร้าง `LedgerAccount` อัตโนมัติ
9. ใบเสร็จ PDF (worker) + ฟอร์มข้อมูลใบกำกับภาษี
10. Web: หน้า Checkout (สรุป, เงื่อนไข, ข้อมูลใบกำกับภาษี), Payment (เลือกวิธี; บัตรใช้ JS tokenization ของ gateway — เลขบัตรไม่ผ่าน server เรา), Pending (QR + countdown + polling), Failed (ลองใหม่), Success

## Acceptance criteria
- [ ] E2E (Mock): สร้างคำขอกดแทน → จ่าย PromptPay → webhook succeed → หน้า success → order PAID + ledger GW→ESCROW (การกด/ปิดงานทำใน 08)
- [ ] ส่ง webhook เดิมซ้ำ 5 ครั้ง → ledger ลงครั้งเดียว, order เปลี่ยนครั้งเดียว
- [ ] Webhook signature ผิด → 401 และไม่มีผลกับ order (ยังบันทึก PaymentEvent `signatureValid=false`)
- [ ] Ledger integrity: ΣDR = ΣCR หลังรัน E2E ทั้งชุด
- [ ] ไม่มีเลขบัตรหรือ CVV ใน log/DB (ตรวจด้วย grep test)

## Finish
อัปเดต `docs/progress.md` และบันทึก gateway ที่เลือกใน Decisions log
