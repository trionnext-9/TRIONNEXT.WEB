# Prompt 08 — Agent Operations: On-sale Planner, Agent Console, Result Review, Decision, Delivery & Refund

## Goal
ทีมงานทำงานวันเปิดขายได้ครบวงจร: มอบหมายงาน → กดบนแพลตฟอร์ม → บันทึกผล + หลักฐาน → Supervisor ตรวจ → ตัด escrow/คืนส่วนต่าง → ส่งมอบ → ลูกค้ายืนยัน; กรณีไม่ได้ตามเงื่อนไขติดต่อลูกค้าและคืนเงินอัตโนมัติ

## Context
- `CLAUDE.md`
- `docs/05-business-rules.md` §1.2–1.8, §4 (Order, Ticket, Refund), §5 Ledger (แถวกดแทน)
- `docs/04-api-spec.md` Booking Agent (customer), Admin Requests/On-sale planner/Agent console/Result review/Booking accounts/Deliveries, §4 flow
- `docs/01-sitemap.md` §A.2 (คำขอของฉัน, ตอบทางเลือก, ยืนยันได้รับ, My Tickets) และ §B (On-sale Planner, Agent Console, Result Review, Booking Accounts, Deliveries)
- `docs/06-security-nfr.md` §2 On-sale day, §6 Credential Vault

## Tasks
1. Consumer `order.paid` (AGENT_REQUEST): request CONFIRMED, `confirmedCount += 1`, queuePosition, notify `agent.confirmed`
2. Booking Accounts (admin): CRUD เข้ารหัสด้วย VaultService, secret write-only, `maxRequestsPerOnSale`
3. On-sale Planner: ปฏิทินเปิดขาย, หน้า plan ต่องาน — แนะนำการมอบหมายอัตโนมัติ (ลำดับชำระก่อน, กระจายไม่เกิน `agent.maxRequestsPerAgent`, จับคู่บัญชีบริษัทตาม limit); OPS ปรับแล้วกด assign (🔁) → ASSIGNED; เตือนคำขอที่ยังไม่มอบหมาย/credential ยังไม่กรอกเมื่อใกล้เปิดขาย
4. Agent Console (`/agent/[listingId]`, ออกแบบให้ใช้คู่กับแท็บแพลตฟอร์ม): การ์ดต่อคำขอแสดงเงื่อนไข 1–4 ชัดเจน, ปุ่ม Start, ปุ่ม Reveal credential (re-auth TOTP, countdown 60 วิ, คัดลอก), แชตกับลูกค้า (ขอ OTP), ฟอร์มบันทึกผล (outcome, rank ที่ได้, โซน/ที่นั่ง, จำนวน, ราคาจริง, ค่าธรรมเนียมแพลตฟอร์ม, เลขคำสั่งซื้อ, อัปโหลดหลักฐานบังคับ), ปุ่มเสนอทางเลือก; สถานะอัปเดต realtime (SSE)
5. Validation ผลการกด: ราคาจริง ≤ เงื่อนไขของ rank นั้น, จำนวนตาม `allowPartial/minQuantity`; ไม่ผ่าน → ต้องใช้ทางเลือก
6. Decision flow: `/alternative` → NEEDS_CUSTOMER_DECISION + `decisionDeadline` → แจ้งด่วน (Push/LINE/SMS) → ลูกค้าตอบที่ `/account/requests/[no]/decision` (ถ้าต้องจ่ายเพิ่ม → Order `AGENT_TOPUP` ที่ต้องจ่ายก่อน deadline) → worker `agent-decision-timeout`
7. Result Review (OPS, checker ≠ agent): approve → transaction เดียว: request SECURED, ledger ตาม §5 (ESCROW → AGENT_TICKET_COST + PLATFORM_FEE + ส่วนต่าง), Order PARTIALLY_REFUNDED ถ้าคืนช่องทางเดิม (สร้าง Refund SYSTEM), สร้าง Ticket (HELD_BY_COMPANY หรือ DELIVERED ถ้าอยู่บัญชีลูกค้า), outbox `agent.secured`; return → กลับ IN_PROGRESS พร้อมหมายเหตุ
8. FAILED → คืนค่าบัตรเต็มจำนวนตาม `refundTo` อัตโนมัติ แต่ **ไม่คืนค่าบริการ** (`agent.refundFeeOnFailure` = false; ledger ตาม §5: ESCROW → คืนลูกค้า + ESCROW → PLATFORM_FEE; Order PARTIALLY_REFUNDED), outbox `agent.failed`, คืน capacity ไม่ต้อง (งานปิดรับแล้ว)
9. บันทึกการจ่ายค่าบัตรของบริษัท (`AGENT_TICKET_COST` ← `PLATFORM_BANK`) จากหน้า Result หรือ Finance import statement บัตรบริษัท
10. Deliveries: `/deliveries` รายการที่ต้องส่ง, `POST /tickets/:id/deliver` (โอน/ไฟล์/จัดส่ง + หลักฐาน) → request DELIVERED → ลูกค้า confirm → COMPLETED; worker `agent-auto-complete`; dispute → admin ตัดสิน
11. `listing.cancelled`: คำขอที่ยังไม่ SECURED → CANCELLED + คืนเต็ม; ที่ SECURED แล้ว → สร้างงานติดตามเงินคืนจากแพลตฟอร์ม
12. Worker `credential-purge`
13. Web ลูกค้า: `/account/requests` (แท็บ), detail (timeline realtime, แชต, ผล + หลักฐาน, ยอดคืน), decision page (countdown ใหญ่), receive/dispute, `/account/tickets`, ใบเสร็จ PDF

## Acceptance criteria
- [ ] E2E 3 สถานการณ์ (mock payment): (a) ได้เงื่อนไขข้อ 2 → คืนส่วนต่างถูกต้อง (b) ไม่ได้ทั้ง 4 → ลูกค้ายอมรับทางเลือกที่แพงกว่า → จ่ายเพิ่ม → SECURED (c) ลูกค้าไม่ตอบ 15 นาที → FAILED → คืนค่าบัตรเต็ม, ค่าบริการไม่คืน (เข้า PLATFORM_FEE), ESCROW ของคำขอ = 0
- [ ] Agent ที่ไม่ได้รับมอบหมาย หรือนอกช่วงเวลา → reveal credential ไม่ได้ (403) และทุกการ reveal มี audit
- [ ] Agent อนุมัติผลของตัวเองไม่ได้
- [ ] Ledger สมดุลหลังทุกสถานการณ์; ESCROW ของคำขอที่ปิดแล้ว = 0
- [ ] Credential ถูกลบหลังคำขอปิด (ตรวจ DB)
- [ ] สถานะถึงหน้าลูกค้า < 3 วิ หลัง agent บันทึก

## Finish
อัปเดต `docs/progress.md`
