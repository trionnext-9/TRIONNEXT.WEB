# 07 — Roadmap, Definition of Done & Go-live

## 1. Sprint plan (2 สัปดาห์/สปรินต์, ทีม Dev 3–4 คน + AI agent)

| Sprint | Prompts | ขอบเขต | Demo ที่ต้องได้ |
| --- | --- | --- | --- |
| S0 Foundation | 00, 01 | Monorepo, Docker, CI, Prisma schema + migration + seed, design system, Payment adapter (mock) | `pnpm dev` เปิดทุก app, CI เขียว |
| S1 Identity | 02, 03 | Register/Login, Google, LINE, OTP, Profile, Address, KYC upload; Admin login + TOTP + RBAC + Audit log + System settings | สมัคร 3 วิธี, admin เห็น audit log |
| S2 Catalog | 04, 05 | Source platforms, Event listings (รอบ/โซน/ราคา/capacity), Home, Banner, Content, Search (Meilisearch) | admin ลงงาน → แสดงหน้าแรก → ค้นหาเจอ |
| S3 Agent request + Payment | 06, 07 | สร้างคำขอ + เงื่อนไข 1–4 + quote, Custom request, Credential vault, Cart, Checkout, Coupon, Payment (mock + gateway sandbox), Webhook, Ledger + Escrow | ฝากกดบัตรแล้วจ่าย PromptPay sandbox → CONFIRMED |
| S4 Agent operations | 08, 09, 10 | On-sale planner, Agent console, บันทึกผล + review, ทางเลือก + decision, คืนส่วนต่าง / คืนค่าบัตรเมื่อไม่สำเร็จ (ไม่คืนค่าบริการ), Delivery, My tickets, Refund, Notifications 4 ช่องทาง + realtime | ซ้อมวันเปิดขายจำลอง 30 คำขอ × 3 ทีมงาน ครบทุกผลลัพธ์ |
| S5 Rental | 11 | Product/Unit, availability, booking, deposit, handover/return/inspection, late fee | เช่า→รับ→คืน→คืนมัดจำ ครบรอบ |
| S6 Resale + Wallet | 12, 13 | Wallet/Ledger เต็ม, Bank account, Payout batch, Resale (Verified + ซื้อเอง), Escrow, Dispute | ฝากขาย→ขาย→ถอนเงินได้ |
| S7 Admin & PWA | 14 | Dashboard, Reports, Reconciliation, Adjustments, PWA + Web push, SEO, polish | Finance ปิดยอดรายวันได้ |
| S8 Hardening | 15 | Load test, security test, pen-test fixes, UAT, runbooks, go-live | ผ่าน Go-live checklist |

รวมประมาณ 18 สัปดาห์ — ปรับตามขนาดทีมจริง; S5 กับ S6 ทำขนานได้ถ้ามี 2 squad (ทั้งคู่พึ่ง S3)

## 2. Definition of Done (ทุก user story)

- [ ] ตรงกับ `docs/` (ถ้าเปลี่ยนพฤติกรรม → แก้ docs ใน PR เดียวกัน)
- [ ] Unit + integration test ผ่าน, coverage domain logic ≥ 80%
- [ ] Authz test (เข้าถึงข้อมูลคนอื่นไม่ได้)
- [ ] Loading / empty / error state ครบ, mobile 360px ใช้ได้
- [ ] i18n ไทย/อังกฤษครบ, ไม่มี hard-coded string
- [ ] Audit log สำหรับ admin mutation
- [ ] ไม่มี PII ใน log
- [ ] `docs/progress.md` อัปเดต

## 3. Go-live checklist

**ระบบ**
- [ ] Load test ผ่านเป้าใน `06-security-nfr.md` §1 บน staging ขนาดเท่า production
- [ ] Concurrency test: ไม่รับคำขอเกิน capacity, 0 double booking (rental), 0 ขาย listing ซ้ำ, 0 double payout
- [ ] Backup + restore drill สำเร็จ (บันทึกเวลา RTO)
- [ ] Alert ทั้งหมดทดสอบยิงจริง
- [ ] Pen-test: ไม่มี High/Critical ค้าง

**การเงิน**
- [ ] Gateway production keys + webhook ตั้งค่าและทดสอบ 1 บาทจริง
- [ ] Refund จริง 1 รายการ, Payout จริง 1 รายการ
- [ ] Reconciliation 3 วันติดต่อกันยอดตรง

**ปฏิบัติการ**
- [ ] Runbook: วันเปิดขาย (ทีมงาน), แพลตฟอร์มต้นทางล่ม/เลื่อนเปิดขาย, payment outage, งานยกเลิก, rental damage, dispute, credential รั่ว, data breach
- [ ] ทีม Admin ผ่านการเทรนแต่ละ role
- [ ] ซ้อมวันเปิดขายจริงกับงานเล็ก 1 งาน (soft launch) ก่อนเปิดรับงานใหญ่

**กฎหมาย/เนื้อหา**
- [ ] Terms, Privacy, เงื่อนไขบริการกดแทน (รวม consent การใช้บัญชีลูกค้า และข้อ “กดไม่สำเร็จไม่คืนค่าบริการ”), Resale/Rental policy ผ่านที่ปรึกษากฎหมาย
- [ ] Cookie consent, DPO contact
- [ ] Help center อย่างน้อย 30 บทความ

## 4. Phase ถัดไป (ร่าง)
- **1.5**: Native app (Expo) ใช้ `packages/shared` + `api-client`, Push แบบ native สำหรับแจ้งตัดสินใจด่วน
- **2**: หมวดจองแทนอื่น (ร้านอาหาร ฯลฯ), ระดับสมาชิก/Priority queue สำหรับคำขอ, e-Tax invoice, รีวิวกล้อง, loyalty, live chat, payout อัตโนมัติผ่าน API
