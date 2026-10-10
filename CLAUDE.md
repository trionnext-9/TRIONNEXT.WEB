# CLAUDE.md — กฎการพัฒนา Trion Next (สำหรับ AI agent และทีม Dev)

ไฟล์นี้ถูกอ่านอัตโนมัติทุก session. ถ้าคำสั่งใน prompt ขัดกับไฟล์นี้ ให้ **หยุดและถามผู้ใช้** ก่อนทำ

## 0. ก่อนเริ่มงานทุกครั้ง

1. อ่าน `docs/progress.md` เพื่อรู้ว่าทำถึงไหนแล้ว
2. อ่านเอกสารใน `docs/` ที่ prompt ระบุใน “Context” ให้ครบก่อนเขียนโค้ด
3. ถ้า Requirement ไม่ชัด หรือเอกสารขัดกันเอง → **ถามก่อน อย่าเดา** แล้วเสนอทางเลือกพร้อมค่าแนะนำ
4. จบงาน: รัน `pnpm lint && pnpm typecheck && pnpm test` ให้ผ่าน → อัปเดต `docs/progress.md` → สรุปสิ่งที่ทำ/ค้าง

## 1. Tech stack (ห้ามเปลี่ยนโดยไม่ถาม)

- Monorepo: **pnpm workspaces + Turborepo**, Node.js LTS, TypeScript `strict: true`
- `apps/web` — Next.js (App Router) ลูกค้า + PWA · `apps/admin` — Next.js หลังบ้าน
- `apps/api` — NestJS (REST, OpenAPI) · `apps/worker` — NestJS standalone + BullMQ
- `packages/db` — Prisma + PostgreSQL · `packages/shared` — Zod schemas, types, constants, money utils
- `packages/ui` — shadcn/ui + Tailwind (design tokens) · `packages/config` — eslint/tsconfig/prettier
- Redis (lock, queue, rate-limit, cache) · Meilisearch (search) · S3-compatible storage
- Test: Vitest (unit), Supertest + Testcontainers (API integration), Playwright (E2E), k6 (load)

## 2. กฎเหล็ก (Non-negotiable)

### เงิน
- เก็บเงินเป็น `Int`/`BigInt` หน่วย **สตางค์** ชื่อ field ลงท้าย `Satang` เช่น `priceSatang`
- ห้าม `number` ทศนิยม, ห้าม `Float`/`Decimal` สำหรับยอดเงิน; ใช้ helper ใน `packages/shared/money`
- ราคา, ส่วนลด, ค่าธรรมเนียม, ภาษี **คำนวณที่ server เท่านั้น** client ส่งแค่ ID และจำนวน
- ทุกการเคลื่อนไหวของเงินต้องสร้าง `LedgerEntry` คู่ (debit = credit) ใน transaction เดียวกับการเปลี่ยนสถานะ
- ห้ามแก้ยอด wallet ตรงๆ — ยอดคำนวณจาก ledger (มี cached balance ได้แต่ต้อง reconcile)

### ความถูกต้องของข้อมูล
- Endpoint ที่สร้าง Order, Payment, Refund, Payout, Resale purchase **ต้องรับ header `Idempotency-Key`** และเก็บผลลัพธ์ 24 ชม.
- การเปลี่ยนสถานะทำผ่าน `assertTransition(entity, from, to)` ตาม `docs/05-business-rules.md` — ถ้าไม่อยู่ในตาราง throw `InvalidStateTransitionError`
- ใช้ DB transaction + `SELECT … FOR UPDATE` หรือ optimistic version เมื่อแก้ inventory / wallet
- Capacity ของงานรับฝากกด, การจองเครื่องเช่า, การซื้อ listing: lock แถวใน DB (`FOR UPDATE`) + **constraint ใน PostgreSQL เป็นด่านสุดท้าย** (CHECK / EXCLUDE / unique — ห้ามลบ)
- **Trion Next ไม่ขายบัตรเอง** — ห้ามสร้างผังที่นั่ง, ระบบคิว, QR หรือ bot กดบัตร; บริการบัตรคือคำขอกดแทนที่ทีมงาน (คน) ทำ (`docs/05-business-rules.md` §1)
- Webhook ต้อง verify signature, บันทึก raw payload ใน `PaymentEvent`, ประมวลผลแบบ idempotent (unique `provider + providerEventId`)
- Event ข้ามโมดูล: เขียน `OutboxEvent` ใน transaction เดียวกัน แล้ว worker publish — ห้ามเรียก queue ตรงจาก transaction

### เวลา
- เก็บ `timestamptz` (UTC) ทั้งหมด; แปลงเป็น `Asia/Bangkok` ที่ชั้นแสดงผลเท่านั้น
- ใช้ `date-fns` / `date-fns-tz`; ห้าม `new Date()` ใน domain logic — inject `Clock` เพื่อให้ test ได้

### Security & PDPA
- ห้าม log: password, token, เลขบัตรประชาชน, เลขบัญชี, payload บัตรเครดิต (ใช้ redaction ใน logger)
- Field อ่อนไหว (`nationalIdEnc`, `accountNumberEnc`) เข้ารหัส AES-256-GCM ผ่าน `CryptoService`, เก็บ `…Last4` แยกไว้แสดงผล
- Credential บัญชีแพลตฟอร์ม (ของลูกค้าและบริษัท) ใช้ `VaultService` + key แยก: write-only, reveal ได้เฉพาะ agent ที่ได้รับมอบหมายในช่วงเวลา, ลบอัตโนมัติ, ห้ามอยู่ใน log/response อื่น/สภาพแวดล้อม dev ที่ใช้ข้อมูลจริง
- ไฟล์ KYC/หลักฐานอยู่ private bucket เข้าถึงผ่าน signed URL อายุ ≤ 5 นาทีเท่านั้น
- ทุก Admin mutation เรียก `AuditService.record()` (actor, action, entity, before, after, ip, userAgent)
- Refund / Payout / Wallet adjustment / **ผลการกดบัตร (agent ≠ supervisor)** ต้อง **Maker–Checker** (ผู้สร้าง ≠ ผู้อนุมัติ)
- Authorization ตรวจที่ server ทุก endpoint (ownership + role) — ห้ามพึ่ง UI ซ่อนปุ่ม

## 3. Conventions

### โค้ด
- ภาษาในโค้ด/ชื่อตัวแปร/commit = อังกฤษ · ข้อความ UI = ไทย (default) + อังกฤษ ผ่าน i18n (`next-intl`)
- NestJS: 1 โมดูล = 1 โฟลเดอร์ `src/modules/<name>/` มี `controller`, `service`, `dto` (Zod), `*.spec.ts`
- โมดูลห้าม import repository ของโมดูลอื่น — เรียกผ่าน service ที่ export หรือ domain event
- DTO/validation ใช้ Zod schema จาก `packages/shared` (ใช้ร่วม FE/BE) ผ่าน `nestjs-zod`
- Error ใช้รูปแบบเดียว (`docs/04-api-spec.md` §Errors) พร้อม `code` ที่ FE แปลข้อความได้
- ID: `cuid2` (string) ยกเว้นเลขที่เอกสารที่คนอ่าน เช่น `orderNo = TN-2610-000123`
- Naming DB: Prisma model PascalCase, `@@map` เป็น snake_case plural

### Frontend
- Server Components เป็นค่าเริ่มต้น, Client Component เฉพาะที่ต้อง interactive
- Data fetching ฝั่ง client ใช้ TanStack Query + API client ที่ generate จาก OpenAPI (`orval`)
- Form: React Hook Form + Zod resolver (schema เดียวกับ backend)
- ทุกหน้าต้องมี loading, empty, error state และใช้งานได้บนจอ 360px
- Accessibility: WCAG 2.1 AA, ปุ่มกดได้ ≥ 44px, alt text ทุกรูป

### Git
- Branch: `feat/<scope>-<short>`, `fix/…`, `chore/…` · Conventional Commits
- 1 prompt ≈ 1 PR; PR ต้องมี test และอัปเดต docs ถ้าพฤติกรรมเปลี่ยน
- ห้าม commit `.env`, secrets, ไฟล์ KYC ตัวอย่างที่เป็นข้อมูลจริง

## 4. Testing ขั้นต่ำต่อฟีเจอร์

- Unit test สำหรับ pricing (ยอดกดแทน/ส่วนต่าง/ค่าบริการ), state transition, ledger, availability
- Integration test สำหรับ endpoint หลัก (happy path + 1 error + 1 authz)
- Concurrency test สำหรับ capacity คำขอกดแทน / rental booking / resale purchase / payout (ยิงพร้อมกัน ≥ 50 request ต้องไม่เกิน)
- E2E (Playwright) สำหรับ flow ฝากกดบัตร (สำเร็จ / ทางเลือก / ไม่สำเร็จ), เช่ากล้อง, ฝากขาย ก่อน go-live

## 5. สิ่งที่ห้ามทำ

- ห้ามเพิ่ม dependency ใหญ่ (ORM, state lib, UI kit ใหม่) โดยไม่ถาม
- ห้ามแก้ migration ที่ merge แล้ว — สร้าง migration ใหม่เสมอ
- ห้าม mock ข้าม boundary ของ payment ใน production code — ใช้ `MockPaymentProvider` ผ่าน config เท่านั้น
- ห้ามลบ/ปิด test ที่ fail เพื่อให้ผ่าน — แก้ต้นเหตุ หรือรายงาน
- ห้ามเดา business rule ที่ไม่มีในเอกสาร — ดู `docs/08-open-questions.md` แล้วถาม
