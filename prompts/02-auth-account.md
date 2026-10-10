# Prompt 02 — Customer Auth & Account

## Goal
ผู้ใช้สมัคร/เข้าสู่ระบบได้ 3 วิธี (Email, Google, LINE), ยืนยันเบอร์ด้วย OTP, จัดการโปรไฟล์/ที่อยู่/ความปลอดภัย และยื่น KYC ได้

## Context
- `CLAUDE.md`
- `docs/01-sitemap.md` §A.5 Account
- `docs/04-api-spec.md` §2 Auth & Account, Uploads
- `docs/06-security-nfr.md` §3 Authentication, §7 PDPA

## Tasks
### API (`apps/api/src/modules/auth`, `users`, `kyc`)
1. Register / login ด้วย email+password (argon2id), verify email, forgot/reset password (ตอบ 200 เสมอ)
2. JWT access 15 นาที + refresh rotation ใน httpOnly cookie พร้อม reuse detection (revoke ทั้ง family) — ตาราง `Session`
3. OAuth Google (OIDC) และ LINE Login (PKCE + state + nonce); ผูกบัญชีตามกติกาใน `06` §3; link/unlink (ต้องเหลือวิธี login ≥ 1)
4. Phone OTP ผ่าน `SmsProvider` interface (impl `LogSmsProvider` สำหรับ dev) + rate limit
5. Guards: `AuthGuard`, `PhoneVerifiedGuard`, `KycApprovedGuard` + decorator `@CurrentUser()`
6. Profile, Address book, Sessions (list/revoke), Change password, Consents (บันทึก version), Notification preferences (CRUD เปล่าๆ ไว้ก่อน)
7. KYC: presigned upload ไป private bucket, สร้าง `KycSubmission` (เข้ารหัส nationalId ด้วย `CryptoService` AES-256-GCM + เก็บ last4)
8. Rate limit (Redis) สำหรับ login, OTP, forgot password; Turnstile verify service
9. PDPA: `POST /me/privacy/export` (job สร้าง JSON ส่งอีเมล), `POST /me/privacy/delete-request`

### Web (`apps/web`)
10. หน้า login, register, forgot/reset, callback, verify-email, verify-phone, account overview, profile, addresses, settings (password, logins, sessions, privacy), KYC wizard (ถ่าย/อัปโหลดบัตร + เซลฟี่, แสดงสถานะ)
11. Auth state ฝั่ง client (refresh อัตโนมัติเมื่อ 401 `TOKEN_EXPIRED`), middleware ป้องกัน route `/account/*` และ redirect `?next=`
12. Cookie consent banner (necessary / analytics / marketing)

## Acceptance criteria
- [ ] E2E: สมัคร email → ยืนยันอีเมล (mailpit) → login → ยืนยันเบอร์ → แก้โปรไฟล์ → logout
- [ ] Refresh token เดิมถูกใช้ซ้ำ → ทุก session ใน family ถูก revoke (integration test)
- [ ] OAuth Google/LINE ทดสอบด้วย mock provider ใน test; ใช้ของจริงได้เมื่อใส่ env
- [ ] เลขบัตรประชาชนใน DB อ่านไม่ออก (encrypted) และไม่ปรากฏใน log
- [ ] ผู้ใช้ A เรียก address/session ของ B → 404 (IDOR test)
- [ ] ทุกหน้าใช้ได้บนจอ 360px และมีภาษาไทย/อังกฤษ

## Finish
อัปเดต `docs/progress.md` และสรุป env ที่ต้องตั้งเพิ่ม
