# Prompt 00 — Bootstrap Monorepo

## Goal
สร้างโครง monorepo ที่รันได้ครบทุก app พร้อม Docker services, CI และ design system ตั้งต้น

## Context (อ่านก่อน)
- `CLAUDE.md`
- `docs/00-overview.md`
- `docs/02-architecture.md` (§2 Monorepo layout, §3 Tech stack, §8 Local development)
- `.env.example`

## Tasks
1. ตั้ง pnpm workspace + Turborepo ตาม layout ใน `02-architecture.md` §2 (apps: web, admin, api, worker · packages: db, shared, api-client, ui, config)
2. `packages/config`: tsconfig base (`strict`, `noUncheckedIndexedAccess`), eslint (typescript-eslint, import order, no-floating-promises), prettier
3. `apps/web` และ `apps/admin`: Next.js App Router + Tailwind + shadcn/ui (ผ่าน `packages/ui`), `next-intl` (th default, en), ฟอนต์ไทย (Noto Sans Thai / IBM Plex Sans Thai), หน้า placeholder + layout header/footer
4. `apps/api`: NestJS + `nestjs-zod`, global exception filter ตามรูปแบบ error ใน `04-api-spec.md` §Errors, request-id middleware, pino logger พร้อม redaction, Swagger ที่ `/v1/docs`, `/health/live` และ `/health/ready`
5. `apps/worker`: NestJS standalone + BullMQ connection + ตัวอย่าง processor 1 ตัว
6. `packages/shared`: โฟลเดอร์ `money/` (helper satang ↔ baht, format `฿1,234.00`, ห้าม float) พร้อม unit test, `errors/` (error codes enum), `clock/` (Clock interface)
7. `infra/docker-compose.yml`: postgres 16, redis 7, meilisearch, minio (+ สร้าง bucket public/private), mailpit
8. Root scripts: `dev`, `build`, `lint`, `typecheck`, `test`, `test:e2e`, `db:migrate`, `db:seed`, `db:studio`
9. GitHub Actions `ci.yml`: install (cache pnpm) → lint → typecheck → test (มี postgres+redis service) → build
10. `packages/ui`: design tokens (สี primary/neutral/success/warning/danger, radius, spacing) เป็น CSS variables + dark mode; components: Button, Input, Card, Badge, Dialog, Toast, Skeleton, EmptyState
11. `.gitignore`, `.editorconfig`, `.nvmrc`, Renovate/Dependabot config

## Acceptance criteria
- [ ] `docker compose -f infra/docker-compose.yml up -d` แล้ว `pnpm dev` เปิดได้: web :3000, admin :3001, api :4000 (`/health/ready` = ok), worker log ว่า connected
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` ผ่าน
- [ ] Test ของ `money` ครอบคลุม: บวก/ลบ, เปอร์เซ็นต์ปัด half-up, format ไทย, ปฏิเสธค่าทศนิยม
- [ ] CI เขียวบน PR
- [ ] Error response ของ API ตรงรูปแบบใน spec (ทดสอบด้วย route ที่ไม่มีอยู่ → 404 `NOT_FOUND`)

## Finish
อัปเดต `docs/progress.md` (ติ๊ก 00) แล้วสรุป: โครงสร้างที่ได้, คำสั่งที่ใช้, สิ่งที่ตัดสินใจเพิ่มเติม
