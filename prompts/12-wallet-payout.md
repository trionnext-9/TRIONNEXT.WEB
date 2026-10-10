# Prompt 12 — Wallet, Ledger & Payout

## Goal
Wallet ที่ถูกต้องตามบัญชีคู่ (Available / Pending / Held), ผูกบัญชีธนาคาร และถอนเงินผ่าน Finance แบบ batch พร้อม Maker–Checker

## Context
- `CLAUDE.md` (§2 เงิน)
- `docs/05-business-rules.md` §4 Payout, §5 Ledger postings (ทั้งตาราง)
- `docs/03-data-model.md` LedgerAccount, LedgerTransaction, LedgerEntry, BankAccount, PayoutRequest, PayoutBatch
- `docs/04-api-spec.md` Wallet & Payout, Admin Payouts/Adjustments/Reconciliation
- `docs/06-security-nfr.md` §5 (account takeover → bank account hold)

## Tasks
1. ทบทวน `LedgerService` จาก 07 ให้รองรับทุกแถวใน §5; เพิ่ม `getBalances(userId)` และ statement (paginate จาก entries)
2. ใช้ wallet จ่าย order บางส่วน/ทั้งหมด (method `WALLET`) — lock บัญชี (`FOR UPDATE`) และห้ามติดลบ
3. Bank accounts (KycApproved): เข้ารหัสเลขบัญชี, ต้อง OTP ก่อนเพิ่ม/แก้, ชื่อบัญชีต้องตรงชื่อ KYC (normalize ช่องว่าง/คำนำหน้า; ไม่ตรง → รอ admin ตรวจ), hold 24 ชม. ก่อนถอนครั้งแรก
4. Payout 🔁: ตรวจขั้นต่ำ/ยอด available → REQUESTED (ledger USER_AVAILABLE → PAYOUT_CLEARING ทันทีเพื่อกันถอนซ้ำ) → Finance approve/reject (reject คืนยอด) → batch → export CSV รูปแบบ bulk transfer ของธนาคาร (config ได้) → mark PAID พร้อม upload สลิป (ผู้ทำ ≠ ผู้อนุมัติ) / FAILED คืนยอด
5. Wallet adjustments (Maker–Checker) พร้อมเหตุผล
6. Jobs: `ledger-integrity` (ΣDR=ΣCR, cached balance = Σentries, ไม่มี USER_* ติดลบ → alert), resale pending → available ตามเวลา
7. Reconciliation (ส่วนแรก): import settlement file จาก gateway (CSV adapter) → จับคู่กับ Payment/Refund → รายงานรายการไม่ตรง
8. Web: `/account/wallet` (3 ยอด + รายการเคลื่อนไหว + filter), `/account/wallet/withdraw`, `/account/bank-accounts`
9. Admin: Payouts (queue, batch, export, slip), Adjustments, Reconciliation

## Acceptance criteria
- [ ] Concurrency: ถอนพร้อมกัน 20 request จากยอด 1,000 บาท ครั้งละ 100 → สำเร็จไม่เกิน 10, ไม่ติดลบ
- [ ] Payout FAILED → ยอดกลับ Available และ ledger สมดุล
- [ ] ผู้อนุมัติกับผู้ mark paid เป็นคนเดียวกัน → ถูกปฏิเสธ
- [ ] `ledger-integrity` หลัง E2E ทุกชุด = ผ่าน
- [ ] เลขบัญชีเต็มไม่ปรากฏใน API response ใดๆ ยกเว้น export CSV ของ Finance (ลง audit ทุกครั้งที่ export)

## Finish
อัปเดต `docs/progress.md`
