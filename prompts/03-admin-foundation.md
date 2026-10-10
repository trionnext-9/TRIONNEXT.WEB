# Prompt 03 — Admin Foundation (Auth, RBAC, Audit, Settings, Users, KYC)

## Goal
หลังบ้านที่ปลอดภัยพร้อมใช้งาน: login + TOTP, สิทธิ์ตาม role, audit log ทุก mutation, system settings, จัดการผู้ใช้ และตรวจ KYC

## Context
- `CLAUDE.md` (§2 Security & PDPA)
- `docs/01-sitemap.md` §B Admin
- `docs/04-api-spec.md` §3 Admin API (Auth, Users, KYC, Admins, Settings, Audit)
- `docs/06-security-nfr.md` §3–4 (RBAC matrix)
- `docs/05-business-rules.md` §8 System Settings

## Tasks
1. Admin auth แยก audience: login → ต้อง TOTP (setup ครั้งแรกด้วย QR) → session 8 ชม./idle 30 นาที
2. `@Roles(...)` guard + permission map ตาม RBAC matrix (ไฟล์เดียวใน `packages/shared/rbac.ts` ใช้ทั้ง API และ admin UI ซ่อนเมนู)
3. `AuditInterceptor` บันทึกทุก admin mutation (actor, action, entity, before/after diff, ip, UA) + `AuditService.record()` สำหรับ action พิเศษ (เช่น เปิดไฟล์ KYC)
4. `MakerCheckerService` (generic): สร้างคำขอ, อนุมัติ (ตรวจ approver ≠ maker), ปฏิเสธ — จะใช้กับ refund/payout/adjustment
5. `SettingsService`: อ่านค่าจาก `SystemSetting` (cache Redis 60 วิ, invalidate เมื่อแก้) + Zod schema ต่อ key + หน้า admin แก้ค่า
6. Admin UI shell: sidebar ตามสิทธิ์, breadcrumb, data table มาตรฐาน (server-side pagination/filter/sort, export CSV), form pattern, confirm dialog
7. หน้า: Dashboard (placeholder widgets), Users (list/detail/suspend), KYC queue (ดูรูปผ่าน signed URL 5 นาที, approve/reject พร้อมเหตุผล template → แจ้งผู้ใช้), Admin users & roles, System settings, Audit log viewer
8. Maintenance mode: เมื่อเปิด web แสดง `/maintenance` (ยกเว้น admin)

## Acceptance criteria
- [ ] Login admin โดยไม่ผ่าน TOTP เรียก API อื่นไม่ได้
- [ ] Role CONTENT เรียก endpoint KYC → 403 (test ครบตาม matrix อย่างน้อย 1 กรณีต่อ role)
- [ ] ทุก mutation ใน admin มีแถวใน `audit_logs` (test อัตโนมัติวนทุก route ที่เป็น POST/PUT/PATCH/DELETE)
- [ ] Maker-checker: ผู้สร้างอนุมัติเองไม่ได้แม้เป็น SUPER_ADMIN
- [ ] อนุมัติ KYC → `User.kycStatus = APPROVED` และผู้ใช้ได้ notification (in-app)
- [ ] เปลี่ยน setting มีผลใน ≤ 60 วิ โดยไม่ restart

## Finish
อัปเดต `docs/progress.md`
