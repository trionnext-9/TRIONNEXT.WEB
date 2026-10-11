# Trion Next — Phase 1 Engineering Docs

> One-stop lifestyle platform: **บริการกดบัตรแทน (Booking Agent) · ฝากขายบัตร (Resale) · เช่ากล้อง/มือถือ/เลนส์**
> Trion Next ไม่ได้ขายบัตรเอง — เราเป็นตัวแทนกดบัตรบนแพลตฟอร์มของผู้จัดให้ลูกค้า
> เวอร์ชันเอกสาร: v1.1 (2026-10-06) · สถานะ: Draft for development

ชุดเอกสารนี้ออกแบบมาให้ **วางไว้ที่ root ของ Repo** แล้วใช้คู่กับ AI coding agent ใน VS Code
(Claude Code, GitHub Copilot Agent mode, Cursor ฯลฯ) — AI จะอ่าน `CLAUDE.md` / `AGENTS.md` เป็นกฎ และใช้ `docs/` เป็น Source of truth

## โครงสร้างเอกสาร

| ไฟล์ | เนื้อหา | ใครต้องอ่าน |
| --- | --- | --- |
| `CLAUDE.md` / `AGENTS.md` | กฎการเขียนโค้ดสำหรับ AI และทีม (ห้ามละเมิด) | AI ทุกครั้ง, Dev ทุกคน |
| `docs/00-overview.md` | วิสัยทัศน์, Scope, Personas, Glossary, การตัดสินใจหลัก | ทุกคน |
| `docs/01-sitemap.md` | Site Map ฉบับสมบูรณ์ + Route ทุกหน้า + สิทธิ์การเข้าถึง | FE, PM, Design |
| `docs/02-architecture.md` | Tech stack, Monorepo layout, Infra, Conventions | Dev ทุกคน |
| `docs/03-data-model.md` | ERD + Prisma schema ฉบับร่าง (ใช้ได้จริง) | BE |
| `docs/04-api-spec.md` | REST endpoints ทั้งหมด, รูปแบบ Error, Idempotency, Webhook | BE, FE |
| `docs/05-business-rules.md` | กฎธุรกิจแต่ละโมดูล + State machines + Ledger | BE, QA, PM |
| `docs/06-security-nfr.md` | Security, PDPA, Anti-bot, Performance, Observability | BE, DevOps |
| `docs/07-roadmap.md` | Sprint plan, Definition of Done, Go-live checklist | PM, ทุกคน |
| `docs/08-open-questions.md` | คำถามที่ต้องตัดสินใจ + ค่าตั้งต้นที่ใช้ไปก่อน | PM, Owner |
| `docs/progress.md` | บันทึกความคืบหน้า — AI อัปเดตทุกครั้งที่จบ Prompt | AI, ทุกคน |
| `prompts/00-…15-*.md` | Prompt Playbook ทีละขั้น สำหรับสั่ง AI สร้างระบบ | Dev ที่ขับ AI |
| `.env.example` | ตัวแปรสภาพแวดล้อมทั้งหมด | Dev, DevOps |

## เริ่มต้นใช้งาน (Quick start)

1. สร้าง Repo ว่าง แล้วคัดลอกทุกไฟล์ในโฟลเดอร์นี้ไปไว้ที่ root
2. เปิดด้วย VS Code และเปิด AI agent ที่ใช้
3. เปิด `prompts/00-bootstrap.md` → คัดลอกทั้งไฟล์ไปสั่ง AI → รอจน Acceptance criteria ผ่าน → Commit
4. ทำต่อ `prompts/01-…` ไปเรื่อยๆ ตามลำดับ **ห้ามข้าม** (แต่ละขั้นพึ่งพาขั้นก่อนหน้า)
5. ทุกครั้งที่ Requirement เปลี่ยน → แก้ `docs/` ก่อน → แล้วค่อยสั่ง AI แก้โค้ด

## หลักการที่สำคัญที่สุด 10 ข้อ (สรุปจาก CLAUDE.md)

1. เงินเป็น **integer satang** เสมอ (`1 บาท = 100`) ห้ามใช้ float
2. Server เป็นผู้คำนวณราคาเสมอ ไม่เชื่อราคาจาก client
3. API ที่สร้าง Order / Payment / Refund / Payout ต้องรองรับ `Idempotency-Key`
4. เปลี่ยนสถานะผ่าน State machine ที่กำหนดเท่านั้น
5. ทุกการเคลื่อนไหวของเงินลง Ledger แบบ double-entry
6. ไม่รับคำขอเกิน capacity / ไม่จองเครื่องเช่าซ้อน — ป้องกันด้วย DB constraint เป็นด่านสุดท้าย
7. Domain event ข้ามโมดูลใช้ Transactional Outbox
8. เวลาเก็บ UTC แสดงผล `Asia/Bangkok`
9. Admin action ทุกอย่างลง Audit log; การเงินและผลการกดบัตรใช้ Maker–Checker
10. ข้อมูลส่วนบุคคล (บัตรประชาชน, บัญชีธนาคาร) เข้ารหัสระดับ field ตาม PDPA; credential บัญชีลูกค้าอยู่ใน Vault แยก key และลบอัตโนมัติ

## รันโปรเจค (local)

```bash
cp .env.example .env            # แล้วสร้าง FIELD/VAULT_ENCRYPTION_KEYS ตามคำสั่งในไฟล์
docker compose --env-file .env -f infra/docker-compose.yml up -d
pnpm install
pnpm db:deploy && pnpm db:seed  # หรือ pnpm db:migrate ตอนแก้ schema
pnpm dev                        # เปิดเว็บที่ :3000 (หลังบ้านที่ :3000/admin) · api :4000 (/v1/docs) · worker — admin รันภายในที่ :3001 แล้วเว็บส่งต่อ /admin ให้
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

ถ้าเครื่องมีพอร์ตชน ให้แก้ `*_PORT` และ URL ที่เกี่ยวข้องใน `.env` (เช่น `WEB_PORT=3002`, `REDIS_PORT=6380`)
ผู้ใช้ทดสอบ: `mintra@example.com` (KYC แล้ว, มีบัตร) · `krit@example.com` · `ploy@example.com` — เข้าผ่านหน้า `/login` (dev login)
