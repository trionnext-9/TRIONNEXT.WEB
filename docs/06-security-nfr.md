# 06 — Security, PDPA & Non-Functional Requirements

## 1. NFR targets

| ด้าน | เป้าหมาย | วิธีวัด |
| --- | --- | --- |
| สร้างคำขอช่วงประกาศงานดัง | ≥ 100 requests/วินาที, ไม่รับเกิน capacity | k6 scenario `request-burst.js` + ตรวจ DB |
| สถานะคำขอถึงลูกค้า (realtime) | < 3 วินาทีหลังทีมงานบันทึกผล | metric SSE |
| Decision timeout | แจ้งลูกค้าภายใน 10 วินาทีเมื่อต้องตัดสินใจ | metric |
| API latency | p95 < 300 ms, p99 < 800 ms (ไม่รวม gateway) | OpenTelemetry |
| Web performance | LCP < 2.5 s, INP < 200 ms, CLS < 0.1 บน 4G mid-range | Lighthouse CI |
| Availability | 99.9%/เดือน (≈ 43 นาที downtime) | uptime monitor |
| RPO / RTO | RPO ≤ 5 นาที (PITR), RTO ≤ 1 ชม. | DR drill ก่อน go-live |
| Webhook processing | < 5 วินาทีจากได้รับถึง order PAID (p95) | metric |
| Notification | transactional ส่งภายใน 1 นาที | metric |

## 2. On-sale day readiness (วันที่ทีมงานกดบัตร)

1. ปิดรับคำขอตาม `requestCloseAt` และมอบหมายครบทุกคำขอก่อนเปิดขาย 2 ชม. (Dashboard แจ้งคำขอที่ยังไม่มอบหมาย)
2. ตรวจความพร้อม: credential ของคำขอ `CUSTOMER_ACCOUNT` ครบ, บัญชีบริษัทเข้าสู่ระบบได้, ทีมงาน online
3. Agent Console ต้องใช้งานได้แม้ระบบหลักหนัก — แยก instance/route หลังบ้านจาก traffic ลูกค้า, สถานะเปลี่ยนผ่าน SSE
4. ช่องทางด่วนหาลูกค้า: LINE + Push + SMS สำหรับ `agent.otp_needed` และ `agent.decision_needed`
5. Deploy freeze ช่วงเปิดขาย; ปิด job หนัก (reindex, report)
6. War-room: จำนวนคำขอตามสถานะ, เวลาเฉลี่ยต่อคำขอ, อัตราสำเร็จ, คำขอรอตัดสินใจ, คำขอรอตรวจผล

## 3. Authentication & Session

- Password: argon2id, ขั้นต่ำ 8 ตัว, ตรวจกับรายการรหัสยอดนิยม (top 10k)
- Login ผิด 5 ครั้ง/15 นาที → ต้องผ่าน Turnstile; 10 ครั้ง → lock 15 นาที
- Access token JWT 15 นาที (RS256/EdDSA, `kid` rotate ได้); refresh token random 256-bit เก็บ hash, rotation + reuse detection
- OAuth: PKCE + `state` + `nonce`; ผูกบัญชีอัตโนมัติเฉพาะเมื่ออีเมลจาก provider verified แล้ว **และ** ผู้ใช้ยืนยันด้วย password/OTP
- OTP: 6 หลัก, อายุ 5 นาที, 5 ครั้งต่อ code, 5 code ต่อชั่วโมงต่อเบอร์
- Admin: TOTP บังคับ, session 8 ชม. สูงสุด / idle 30 นาที, (แนะนำ) IP allowlist หรือ Cloudflare Access

## 4. RBAC (Admin) — แหล่งความจริงเดียวของสิทธิ์

มี 2 role (D16, 2026-10-24 — รวม `OPS` / `AGENT` / `FINANCE` / `CONTENT` / `SUPPORT` เดิมเป็น `ADMIN`)

- `SUPER_ADMIN` มีทุกสิทธิ์ (ยกเว้นอนุมัติงานของตัวเองตาม Maker–Checker) และเป็น role เดียวที่จัดการทีมงาน ตั้งค่าระบบ และ **สิทธิ์การมองเห็น**
- `ADMIN` = สิทธิ์สูงสุดที่ 5 role เดิมมีรวมกัน (ตารางด้านล่างคือ "เพดาน") แล้วเห็นจริงเฉพาะเมนูของ **ทีม** ที่อยู่ (หน้า "สิทธิ์การมองเห็น"

| Permission | ADMIN |
| --- | :-: |
| Dashboard | ✓ |
| Users view / suspend | ✓ / ✓ |
| KYC review | ✓ |
| Source platforms / Event listings | ✓ |
| Booking requests view / message / quote | ✓ / ✓ / ✓ |
| On-sale planner (assign) | ✓ (มอบหมายให้ ADMIN คนใดก็ได้) |
| Agent console (เริ่มงาน, เปิด credential, บันทึกผล, เสนอทางเลือก) | ✓ (เฉพาะคำขอที่ได้รับมอบหมาย) |
| Result review (checker) | ✓ (ห้ามตรวจงานที่ตัวเองกด) |
| Booking accounts (secret) | สร้าง/แก้ (อ่าน secret ไม่ได้ — ใช้ผ่าน console ตามงานที่ได้รับ) |
| Deliveries / Tickets | ✓ |
| Rental catalog / ops | ✓ |
| Resale verify / Disputes | ✓ |
| Orders view | ✓ |
| Refund create (maker) / approve (checker) | ✓ / ✓ (ผู้สร้าง ≠ ผู้อนุมัติ) |
| Payout / Adjustment / Reconcile | ✓ |
| Coupons / Banners / Content / Templates | ✓ |
| Reports | ✓ |
| Admins & Settings / สิทธิ์การมองเห็น | – |
| Audit log | read |

**สิทธิ์การมองเห็นแบบทีม** (ตาราง `admin_teams` / `admin_team_modules` / `admin_team_members`, ผู้ใช้ขอ 2026-10-24):
- `SUPER_ADMIN` สร้าง/แก้ชื่อ/ลบทีมได้ (เริ่มต้น **CRM** = งานดูแลลูกค้า, **ACC** = บัญชี/การเงิน) และกำหนดต่อทีม: เมนูที่เห็น (ทีละเมนู เฉพาะเมนูที่ `ADMIN` มีสิทธิ์ตามตารางบน) + สมาชิก (บัญชี `ADMIN`)
- บัญชี `ADMIN` เห็นเมนูของ **ทุกทีมที่อยู่รวมกัน**; **ไม่อยู่ทีมใด = ไม่เห็นเมนูหลังบ้านเลย**; `SUPER_ADMIN` ไม่อยู่ในทีม เห็นทุกเมนูเสมอ
- เมนูที่ไม่เห็น **ปิดจริง**: ซ่อนจากเมนู (แถบหลังบ้าน + เมนูทีมงานบนหน้าเว็บ) และ API ตอบ 403 — `AdminAuthGuard` อ่านทีมจาก DB ทุก request (มีผลทันที) ผ่าน `@RequireModule(key)` ที่ทุก endpoint ของเมนู
- ทุกการแก้บันทึก Audit log (`rbac.team.create` / `rbac.team.update` / `rbac.team.delete`, before/after) ใน transaction เดียวกัน
- การเปิด/ปิดเป็นระดับเมนู: เช่น เมนู "คืนเงิน" ให้ทั้งสร้างคำขอและอนุมัติ — แยก "สร้างได้แต่อนุมัติไม่ได้" ต่อทีมยังทำไม่ได้ (Maker–Checker ระดับคนยังบังคับอยู่)

Maker–Checker: บังคับที่ service layer (`approverId !== makerId`) ไม่ใช่แค่ UI; SUPER_ADMIN ก็ห้ามอนุมัติของตัวเอง

## 5. Anti-bot & Fraud

| ภัย | มาตรการ |
| --- | --- |
| Bot แย่งสร้างคำขอ / จองที่ฝากกดจนเต็ม | Turnstile, phone OTP, rate limit ต่อ user/IP/device, จำกัดคำขอที่ยังไม่ชำระ 1 ต่องานต่อผู้ใช้, hold ชำระ 30 นาที |
| บัญชีปลอมจำนวนมาก | 1 เบอร์ = 1 บัญชี, ตรวจ disposable email, velocity check การสมัคร |
| Scalping ผ่านบริการเรา | จำกัดคำขอ/จำนวนใบต่อผู้ใช้ต่องาน (≤ limit ของแพลตฟอร์ม), เพดานราคา resale, ตรวจผู้ใช้ที่ฝากกดจำนวนมากแล้วฝากขายทันที |
| บัตร resale ปลอม/ขายซ้ำ | บัตร Verified มาจากผลการกดที่ตรวจแล้ว; บัตรที่ซื้อเองต้อง KYC + หลักฐาน + escrow + dispute; flag ผู้ขายที่มีประวัติ |
| ทีมงานรายงานราคาเกินจริง / ใช้บัตรลูกค้าเอง | หลักฐานบังคับ, Supervisor ตรวจ (maker ≠ checker), reconcile ต้นทุน `AGENT_TICKET_COST` กับ statement บัตรบริษัท, audit ทุกการเปิด credential |
| Credential ลูกค้ารั่ว | Vault แยก key, เปิดได้เฉพาะ agent ที่ได้รับมอบหมายในช่วงเวลา, ไม่แสดงใน log/หน้าจออื่น, ลบอัตโนมัติ, แนะนำลูกค้าเปลี่ยนรหัสหลังเสร็จ |
| บัญชีบริษัทถูกแพลตฟอร์มระงับ | ไม่ใช้ bot/automation, กระจายงานตาม limit ต่อบัญชี, บันทึกเงื่อนไขของแต่ละแพลตฟอร์ม |
| Card fraud / chargeback | 3DS บังคับสำหรับบัตร, hold เงิน resale ใน USER_PENDING 24 ชม., ติดตาม chargeback จาก gateway |
| เช่าแล้วไม่คืน | KYC + เซลฟี่, มัดจำ, จำกัดจำนวนเช่าพร้อมกันของผู้ใช้ใหม่ (1 ชิ้น), blacklist |
| Account takeover | แจ้งเตือนเมื่อ login อุปกรณ์ใหม่, ต้อง OTP ก่อนเพิ่ม/แก้บัญชีธนาคาร, hold 24 ชม. บัญชีใหม่ |
| Insider | Maker–Checker, Audit log append-only, least privilege |

## 6. Application security checklist (OWASP ASVS L2 แบบย่อ)

- Validation ทุก input ด้วย Zod; ไม่มี raw SQL ที่ต่อ string (ใช้ parameterized `$queryRaw` เท่านั้น)
- Authorization ระดับ object ทุก endpoint (`resource.userId === currentUser.id`) — มี integration test สำหรับ IDOR
- CORS อนุญาตเฉพาะ domain ของเรา; cookie `Secure; HttpOnly; SameSite=Lax`; CSRF token สำหรับ request ที่ใช้ cookie
- Security headers: CSP (nonce), HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy
- Upload: ตรวจ MIME จริง (magic bytes), จำกัดขนาด, ลบ EXIF ของรูปที่เป็น public, private bucket สำหรับเอกสาร
- Secrets ใน secret manager, rotate ได้; `FIELD_ENCRYPTION_KEYS`, `VAULT_ENCRYPTION_KEYS` รองรับหลาย key (key id)

### Credential Vault (บัญชีลูกค้า / บัญชีบริษัท)
- เข้ารหัส AES-256-GCM ด้วย `VAULT_ENCRYPTION_KEYS` (แยกจาก key ข้อมูลส่วนบุคคล); production แนะนำ envelope encryption ผ่าน KMS
- API ไม่มี endpoint อ่าน credential กลับให้ลูกค้า (write-only); agent เปิดได้ผ่าน `/credential/reveal` เท่านั้น: ต้องเป็น agent ที่ได้รับมอบหมาย, อยู่ในช่วง `revealFrom–revealUntil`, re-auth ด้วย TOTP, คืนค่าครั้งละครั้ง (`Cache-Control: no-store`), ลง audit (ใคร/เมื่อไร/IP)
- หน้าจอแสดงรหัสพร้อมปุ่มคัดลอก ซ่อนอัตโนมัติใน 60 วินาที
- Purge: เขียนทับค่าแล้วลบ เมื่อคำขอถึงสถานะสิ้นสุด หรือเกิน `agent.credentialRetentionHours`
- Dependency scan (Dependabot/Renovate + `pnpm audit`) และ SAST (CodeQL) ใน CI
- Pen-test ภายนอกก่อน go-live

## 7. PDPA (พ.ร.บ.คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562)

| ข้อกำหนด | การ implement |
| --- | --- |
| แจ้งวัตถุประสงค์ | Privacy notice ตอนสมัคร + หน้า `/privacy` (มี version) |
| ความยินยอม | `Consent` table แยกประเภท, marketing เป็น opt-in, ถอนได้ใน Settings |
| Cookie | Banner แยก necessary / analytics / marketing; ไม่โหลด analytics ก่อนยินยอม |
| สิทธิ์เจ้าของข้อมูล | ดาวน์โหลดข้อมูล (JSON/ZIP ทางอีเมล), ขอลบบัญชี (anonymize; เก็บข้อมูลการเงินตามกฎหมายบัญชี/ภาษี) |
| Data minimization | เก็บเลขบัตรประชาชนแบบเข้ารหัส + last4; ไม่เก็บเลขบัตรเครดิต; credential บัญชีแพลตฟอร์มของลูกค้าเก็บชั่วคราวและลบอัตโนมัติ (ต้องได้ consent เฉพาะเรื่อง) |
| Retention | เอกสาร KYC: ลบไฟล์ภาพหลังบัญชีปิด + `kyc.retentionDays` (ร่างไว้ 365 วัน — ต้องยืนยันกับที่ปรึกษากฎหมาย) |
| Access control | ไฟล์ KYC เปิดได้เฉพาะ OPS ผ่าน signed URL 5 นาที และทุกการเปิดลง Audit log |
| Breach | Runbook แจ้งเหตุภายใน 72 ชม. ตามกฎหมาย, ติดต่อ DPO |
| Processor | DPA กับ vendor (cloud, email, SMS, payment) |

> ข้อกฎหมายทั้งหมด (PDPA, การรับกดบัตรแทนและใช้บัญชีลูกค้าตามเงื่อนไขของแพลตฟอร์ม/ผู้จัด, การขายบัตรต่อ, e-Tax, การถือเงินแทนผู้อื่น) ต้องให้ที่ปรึกษากฎหมายตรวจก่อนเปิดใช้จริง

## 8. Observability

- Log: JSON (pino), มี `requestId`, `userId`, `orderId`; redaction สำหรับ PII/secrets
- Metrics หลัก: `agent_requests_total{status}`, `agent_success_ratio{listing,rank}`, `agent_time_to_result_seconds`, `orders_created_total{type}`, `payment_success_ratio{provider,method}`, `webhook_lag_seconds`, `outbox_lag_seconds`, `ledger_integrity_failures`
- Alert: payment success < 85% ใน 5 นาที, outbox lag > 60 วิ, ledger integrity fail, 5xx > 1%, DB CPU > 80%
- Sentry ทั้ง FE/BE พร้อม release tracking
- Health: `/health/live`, `/health/ready` (DB, Redis, Meili)

## 9. Accessibility & Localization

- WCAG 2.1 AA: contrast, focus visible, keyboard ทุก flow (รวมการลากเรียงเงื่อนไข — มีปุ่มเลื่อนขึ้น/ลงแทนการลาก), screen reader labels
- i18n: `th` default, `en`; วันที่แบบไทยแสดงปี พ.ศ. ในหน้าบัตร/ใบเสร็จได้ (ตั้งค่าได้), สกุลเงิน `฿1,234.00`
- ฟอนต์: รองรับภาษาไทยเต็มรูปแบบ (เช่น IBM Plex Sans Thai / Noto Sans Thai)
