# Prompt 11 — Camera / Phone / Lens Rental

## Goal
ระบบเช่าอุปกรณ์ครบวงจร: แคตตาล็อก → ปฏิทินว่าง → จอง + มัดจำ → ส่งมอบ/รับคืนพร้อม inspection → ค่าปรับ → คืนมัดจำ

## Context
- `CLAUDE.md`
- `docs/05-business-rules.md` §2 Rental (ทั้งหมด), §5 Ledger (แถวเช่า/มัดจำ)
- `docs/01-sitemap.md` §A.3 และ Admin (Manage Camera, Rental Units, Manage Rentals, Inspection)
- `docs/03-data-model.md` Branch, RentalProduct, RentalUnit, Accessory, RentalBooking, Inspection + exclusion constraint
- `docs/04-api-spec.md` Rentals

## Tasks
1. Admin catalog: products (สเปก JSON ตาม type, รูปหลายรูป, pricing tiers, extra day, deposit, replacement value), units (serial, สาขา, สภาพ, สถานะ), accessories (stock), branches (เวลาทำการ)
2. `RentalPricingService` (pure): คำนวณตาม §2.1 (แพ็กที่ถูกที่สุด + วันเกิน + grace), addons ต่อวัน, ค่าส่ง, มัดจำ — unit test ≥ 15 กรณี
3. `AvailabilityService`: ปฏิทินรายวันของ product (มีอย่างน้อย 1 unit ว่างทั้งช่วง + buffer), accessory stock ตามช่วงเวลา; cache สั้น
4. Booking 🔁 (KycApproved): จัดสรร unit ตามกติกา §2.1 (retry ถ้าชน exclusion constraint) + Order RENTAL (hold 15 นาที) → order.paid → CONFIRMED + ledger deposit held
5. Admin ops: ปฏิทิน/รายการ “ต้องส่งมอบวันนี้ / ต้องรับคืนวันนี้ / เกินกำหนด”, ขั้นตอน READY (inspection HANDOVER: checklist + รูป), HANDOVER (ACTIVE), RETURN (คำนวณค่าปรับช้า), INSPECTION RETURN, DAMAGE_CLAIM (ประเมิน + หลักฐาน), COMPLETE (คืนมัดจำตามสูตร; ส่วนเกินออก order เรียกเก็บเพิ่ม), reassign unit
6. ผู้ใช้: extend (ตรวจว่าง → order ส่วนต่าง), cancel ตามนโยบาย §2.2, timeline สถานะ, ดูรูป inspection ของตัวเอง
7. Worker: `rental-reminders` (ก่อนรับ/คืน 24 ชม.), mark OVERDUE, ปล่อยมัดจำตาม `depositReleaseDays`
8. Web: listing + filter วันว่าง, detail (ปฏิทินว่าง, ตารางราคา), booking wizard (วัน → addons → รับ-คืน → review มัดจำ → checkout), `/account/rentals`

## Acceptance criteria
- [ ] Concurrency: 50 คนจอง product ที่มี 2 units ช่วงเดียวกัน → สำเร็จ 2 ที่เหลือ 409 `UNIT_NOT_AVAILABLE`
- [ ] Unit ถูกคืน 10:00 → ว่างให้เช่าใหม่หลัง buffer 24 ชม. (ยกเว้น admin ปรับ bufferEnd เมื่อตรวจเสร็จเร็ว)
- [ ] คืนช้า 2 วัน → ค่าปรับถูกต้องและหักจากมัดจำ; ledger สมดุล
- [ ] ผู้ใช้ยังไม่ผ่าน KYC → ถูกพาไปหน้า `/account/verify`
- [ ] E2E: จอง → จ่าย → admin handover → return → inspect → มัดจำเข้า wallet

## Finish
อัปเดต `docs/progress.md`
