# Prompt 09 — On-sale Day Readiness, Anti-abuse & Rehearsal

## Goal
วันเปิดขายทำงานลื่นและปลอดภัย: war-room สำหรับ OPS, ช่องทางติดต่อลูกค้าด่วน, กันการใช้บริการในทางที่ผิด และซ้อมสถานการณ์จริงได้

## Context
- `CLAUDE.md`
- `docs/06-security-nfr.md` §1 NFR, §2 On-sale day readiness, §5 Anti-bot & Fraud
- `docs/05-business-rules.md` §1.5, §7 (`agent.*` notifications)
- `docs/02-architecture.md` §6 Scheduled jobs

## Tasks
1. War-room page ต่องาน (admin): จำนวนคำขอตามสถานะ (realtime), ทีมงาน online, คำขอรอ OTP/รอตัดสินใจ/รอตรวจผล, อัตราสำเร็จสด, ปุ่ม broadcast ถึงลูกค้าทุกคนของงาน (เช่น แพลตฟอร์มเลื่อนเปิดขาย)
2. “เลื่อนเปิดขาย”: Admin แก้ `onSaleAt` → ปรับ reveal window ของ credential + แจ้งลูกค้าและทีมงานอัตโนมัติ
3. ช่องทางด่วน: SMS adapter สำหรับ `agent.otp_needed` / `agent.decision_needed` (fallback เมื่อไม่มี LINE/Push), หน้าแชตมีเสียงแจ้งเตือนฝั่ง agent
4. Turnstile: register, login (หลังผิด 5 ครั้ง), สร้างคำขอ, custom request; rate limit (sliding window) ต่อ userId / IP / device — ค่าตั้งได้ใน settings
5. กฎต่อต้านการใช้ผิด: จำกัดคำขอที่ยังไม่ชำระ 1 ต่องานต่อผู้ใช้, จำกัดจำนวนใบรวมต่อผู้ใช้ต่องาน, flag ผู้ใช้ที่ยกเลิกบ่อย/ฝากขายทันทีหลังได้บัตร
6. Agent Console แยก route/instance จาก traffic ลูกค้า (config ใน infra) และทดสอบว่ายังตอบเร็วขณะ API ลูกค้าโหลดหนัก
7. Rehearsal mode: สร้างงานจำลอง (flag `isRehearsal`, payment mock) ให้ทีมงานซ้อม 30 คำขอ × 3 agent ครบทุกผลลัพธ์; รายงานเวลาเฉลี่ยต่อคำขอ
8. k6 `infra/k6/request-burst.js`: 2,000 ผู้ใช้สร้างคำของานเดียวพร้อมกัน (capacity 100)

## Acceptance criteria
- [ ] k6: ไม่รับเกิน capacity, error < 0.5%, p95 < 300 ms
- [ ] เลื่อน `onSaleAt` → ลูกค้าและทีมงานได้แจ้งเตือนภายใน 1 นาที และ reveal window ขยับตาม
- [ ] ผู้ใช้เดิมสร้างคำขอค้างชำระงานเดียวกัน 2 รายการไม่ได้
- [ ] ซ้อม rehearsal ครบ 30 คำขอ, รายงานสรุปถูกต้อง

## Finish
อัปเดต `docs/progress.md` และบันทึกผล k6 / rehearsal
