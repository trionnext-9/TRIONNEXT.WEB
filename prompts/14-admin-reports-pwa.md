# Prompt 14 — Admin Dashboard, Reports, Coupons & PWA

## Goal
หลังบ้านครบตาม Site Map (dashboard, reports, coupons/promotions) และฝั่งลูกค้าเป็น PWA ที่ติดตั้งได้, SEO พร้อม

## Context
- `CLAUDE.md`
- `docs/01-sitemap.md` §B ทั้งหมด (ตรวจว่าทุกเมนูมีแล้ว), §A Account (Coupons, Wishlist)
- `docs/04-api-spec.md` Admin Dashboard, Reports, Promotions
- `docs/06-security-nfr.md` §8 Observability, §9 Accessibility

## Tasks
1. Dashboard ตาม role: รายได้วันนี้/7 วัน (ค่าบริการกดแทน, เช่า, ค่าธรรมเนียม resale), งานเปิดขายที่ใกล้ถึง + คำขอที่ยังไม่มอบหมาย, งานรอ (quote, ตรวจผล, KYC, resale review, refunds, payouts, disputes), rental วันนี้
2. Reports + export CSV: อัตราสำเร็จการกดแทนต่องาน/ทีมงาน/เงื่อนไขที่ได้ (rank 1–4), เวลาเฉลี่ยต่อคำขอ, ต้นทุนบัตรค้าง (`AGENT_TICKET_COST`), ช่องทางชำระเงิน, คูปองที่ใช้, rental utilization ต่อ unit/product, ค่าปรับ/ค่าเสียหาย, resale GMV/fee/อัตรา dispute, payout สรุป — query จาก read replica หรือ materialized view ที่ refresh ทุก 15 นาที
3. Coupons/Promotions CRUD ตามเงื่อนไขใน data model + หน้า `/promotions`, `/account/coupons` (เก็บคูปองสาธารณะ)
4. Wishlist: ติดตามงาน/กล้อง → แจ้ง `wishlist.on_sale` เมื่อเปิดรับฝากกด / เมื่อกล้องว่างในช่วงที่สนใจ
5. ตรวจ sitemap ทีละบรรทัด: ทำ checklist ใน PR ว่าทุกหน้าใน `01-sitemap.md` มีแล้ว (ระบุหน้าที่ยังขาด)
6. PWA: manifest (ชื่อ, ไอคอน, theme), Serwist service worker (cache shell + รูป + หน้า e-ticket ล่าสุด), install prompt ที่เหมาะสม, Web push (เชื่อม Prompt 10), offline page
7. SEO: `sitemap.xml`, `robots.txt`, canonical, hreflang th/en, JSON-LD (Event, Product สำหรับกล้อง, BreadcrumbList), OG images แบบ dynamic
8. Accessibility audit (axe) ทุกหน้าหลัก แก้ให้ไม่มี serious/critical
9. Analytics (โหลดหลัง consent): funnel event_view → request_start → preferences_set → pay → secured → completed; rental และ resale funnel

## Acceptance criteria
- [ ] ทุกเมนู Admin ใน sitemap ใช้งานได้ตามสิทธิ์
- [ ] ตัวเลข Dashboard = ตัวเลขจาก Reports = ledger (cross-check test บน seed data)
- [ ] Lighthouse PWA installable ผ่าน, e-ticket ล่าสุดเปิดได้ตอน offline
- [ ] axe: 0 serious/critical บน Home, Event detail, Request builder (เงื่อนไข 1–4), Checkout, Rental detail, Sell flow
- [ ] Analytics ไม่ยิงก่อนผู้ใช้ consent

## Finish
อัปเดต `docs/progress.md`
