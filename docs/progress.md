# Progress Log

AI agent: อัปเดตไฟล์นี้ทุกครั้งที่จบ prompt (เพิ่มแถวบนสุด) · ห้ามลบประวัติ

| วันที่ | Prompt | สถานะ | สิ่งที่ทำ | ค้าง / หมายเหตุ |
| --- | --- | --- | --- | --- |
| 2026-10-08 | 00, 01 (+ หน้าเว็บจาก 04/05 บางส่วน) | 🟡 | Monorepo (pnpm + Turborepo), Docker services, Prisma schema 63 ตาราง + constraint §4 + sequence เลขเอกสาร + seed, state machines ทุกตัว, money/pricing/settlement, API (NestJS: health, catalog, agent quote, me/requests, me/tickets, dev login), worker (`listing-close`), UI tokens/components, เว็บลูกค้า 15 หน้า (ไทย/อังกฤษ) | ดูหัวข้อ "บันทึกรอบ 2026-10-08" ด้านล่าง |
| 2026-10-06 | — | ✅ | D15: กดไม่สำเร็จ = คืนค่าบัตรเต็ม ไม่คืนค่าบริการ (แก้ `00`, `01`, `02`, `04`, `05`, `07`, `08`, `09`, prompts 06/08) | รอยืนยัน Q1g (ฐานคิดค่าบริการที่เก็บ), Q1h (ปฏิเสธ/ไม่ตอบทางเลือก + คูปอง) |
| 2026-10-06 | — | ✅ | v1.1: เปลี่ยนบริการบัตรเป็น Booking Agent (กดบัตรแทน), แก้ความไม่สอดคล้องจาก review | รอเริ่ม `prompts/00-bootstrap.md` |
| 2026-10-05 | — | ✅ | สร้างชุดเอกสาร v1.0 | |

## Checklist ตาม Prompt

- [x] 00 Bootstrap monorepo (ยกเว้น admin ยังไม่มี next-intl, ยังไม่ได้รัน CI บน GitHub)
- [x] 01 Database schema & seed
- [ ] 02 Auth & account
- [ ] 03 Admin foundation (RBAC, 2FA, audit, settings)
- [ ] 04 Source platforms & event listings
- [ ] 05 Home, CMS & search
- [ ] 06 Booking request, preferences, quote, vault & cart
- [ ] 07 Checkout & payment adapter
- [ ] 08 Agent operations (planner, console, review, decision, delivery, refund)
- [ ] 09 On-sale day readiness, anti-abuse & rehearsal
- [ ] 10 Notifications
- [ ] 11 Rental
- [ ] 12 Wallet, ledger & payout
- [ ] 13 Resale
- [ ] 14 Admin reports, reconciliation & PWA
- [ ] 15 Hardening & go-live

## บันทึกรอบ 2026-10-08

**ตัดสินใจ/เปลี่ยนจากเอกสาร**
- Schema: เพิ่ม `@map` snake_case ให้ทุกคอลัมน์ (เดิม map แค่ชื่อตาราง ทำให้ SQL ใน `03` §4 ที่ใช้ `confirmed_count` รันไม่ได้) — แก้ใน `03-data-model.md` แล้ว
- Storage dev: ใช้ SeaweedFS แทน MinIO เพราะ MinIO เลิกเผยแพร่ docker image สาธารณะ (S3 API เหมือนกัน, credential dev อยู่ `infra/seaweedfs/s3.json`)
- `.env` ไม่ตั้ง `NODE_ENV` (ถ้าตั้งเป็น development แล้ว `next build` จะพัง)
- Auth ชั่วคราว: `/v1/dev/login` (เปิดเฉพาะ `DEV_LOGIN_ENABLED=true` และไม่ใช่ production) ออก JWT HS256 — prompt 02 จะแทนด้วยระบบจริง
- ค่าบริการตอน SECURED คิดจากฐานเดียวกับตอนเสนอราคา (ค่าบัตร + ค่าธรรมเนียมแพลตฟอร์ม) และไม่เกินค่าบริการที่จ่ายไว้ (`settleSecured` ใน packages/shared)
- "โซนใดก็ได้" ประมาณค่าธรรมเนียมแพลตฟอร์มด้วยค่าสูงสุดของงาน

**ค้าง / ต้องถาม**
- ID: เอกสารบอก `cuid2` แต่ schema ใช้ `cuid()` ของ Prisma (ใช้ตาม schema ไปก่อน)
- Ticket 1 แถว = 1 ใบ (seed ทำแบบนี้) ยังไม่ได้ยืนยัน
- Ticket state: ถ้าประกาศฝากขายถูกยกเลิก บัตรกลับไปสถานะไหน (ยังไม่มีในเอกสาร จึงยังไม่อนุญาต `LISTED_FOR_RESALE → DELIVERED`)
- 5 ตารางที่เสนอเพิ่ม (ticket_deliveries, receipts, admin_sessions, rental_booking_addons, booking_request_status_history) และ ESCROW แยกรายคำขอ ยังไม่ได้ทำ — รออนุมัติ
- ปุ่มที่ยังไม่มี backend (ส่งคำขอ/ชำระเงิน, ตอบทางเลือก, Waitlist, จองเช่า, ซื้อ/ลงขาย resale) แสดงเป็นปุ่ม disabled พร้อมบอก sprint
- ยังไม่ได้ทำ: orval API client, Meilisearch (ตอนนี้ค้นด้วย PostgreSQL), PWA/Serwist, next-intl ใน admin, Playwright E2E

## บันทึกรอบ 2026-10-10

**ตัดสินใจ/เปลี่ยน**
- ชุดสีหน้าเว็บลูกค้า (`apps/web`) ตามที่ผู้ใช้กำหนด: Primary `#2563EB`, Accent (token `marquee`) `#EF4444`, Background `#FFFFFF` — override ใน `apps/web/src/app/globals.css`; admin ยังใช้ tokens เดิมใน `packages/ui`
- Dark mode ของ web ใช้ค่าที่สว่างขึ้นของสีเดียวกัน (`#60A5FA`, `#F87171`) — ผู้ใช้ไม่ได้กำหนด

**ค้าง / ต้องถาม**
- `#EF4444` บนพื้นขาว contrast 3.8:1 ต่ำกว่า WCAG AA (4.5:1) สำหรับข้อความเล็ก (`text-marquee`: นับถอยหลัง, ลำดับขั้นตอน, badge) — รอผู้ใช้เลือกว่าจะใช้แดงเข้มขึ้นสำหรับข้อความหรือไม่
- ปุ่มทั้งหมดในเว็บลูกค้าเป็นสีน้ำเงิน primary: `Button` variant `secondary` = ขอบ+ตัวอักษรน้ำเงิน, `ghost` = ตัวอักษรน้ำเงิน (`packages/ui`); ปุ่มค้นหา, ปุ่มเข้าสู่ระบบ, ปุ่มออกจากระบบ/เปลี่ยนภาษา, แท็บตัวกรองที่เลือกอยู่ เปลี่ยนจากดำ (`bg-ink`) เป็นน้ำเงิน; variant `danger` คงเป็นแดง
- หน้าแรก: Event เร็วๆ นี้ ย้ายขึ้นมาอยู่ถัดจาก Banner (ก่อน Search); Promotion ไม่มี section แยกแล้ว แต่รวมเข้า Banner carousel ต่อจาก Campaign พร้อมหัวข้อใหญ่ "โปรโมชั่น" ด้านบนของ Banner — แก้ลำดับใน `01-sitemap.md` แล้ว
- Banner หน้าแรกเต็มความกว้างจอ ชิดใต้ header ทีละ 1 สไลด์ (`components/banner-carousel.tsx`: ปุ่มก่อนหน้า/ถัดไป + จุดบอกตำแหน่ง); ข้อความแนะนำบริการ (h1) ย้ายไปอยู่ใต้ Event เร็วๆ นี้
- Redesign โทน friendly (อ้างอิงภาพตัวอย่างจากผู้ใช้) ใช้สีเดิม: header แคปซูลลอย, ปุ่มแคปซูล (`Button` rounded-full), มุมโค้งขึ้น (`--radius-lg` 24px ใน web), token ใหม่ `deep` #0B1F4F (การ์ดเด่น + footer), Banner การ์ดโค้งพร้อมปุ่มบนสไลด์, งานเร็วๆ นี้ซ้อนขอบล่าง Banner, การ์ดบริการ bento, timeline 4 ขั้น, แถบแพลตฟอร์ม (จากข้อมูลงานจริง), ส่วนชวนเริ่มใช้งาน, footer น้ำเงินเข้มพร้อมชื่อแบรนด์ตัวใหญ่
- ไม่ได้ทำส่วนรีวิวลูกค้าแบบภาพตัวอย่าง เพราะยังไม่มีข้อมูลรีวิวจริง
- หน้าแรกบนสุด: โชว์รีลงานคอนเสิร์ตแบบเกลียว 3 มิติ ธีมมืด (อ้างอิงพอร์ตโฟลิโอ Pacôme Pertant) — `components/showreel-spiral.tsx` ใช้ CSS 3D ล้วน ไม่เพิ่ม dependency (three.js ต้องขออนุมัติตาม CLAUDE.md §5); หมุนได้ด้วยลาก/ปัด, เลื่อนหน้า, ปุ่มก่อนหน้า/ถัดไป, หมุนเองช้าๆ ตอนว่าง (ปิดเมื่อ prefers-reduced-motion); คลิกการ์ดหน้าสุดเปิดหน้างาน; ข้อมูลจาก `GET /v1/events` (งานมีน้อยจะวนซ้ำการ์ดให้เกลียวเต็ม)
- ไม่ได้ทำปุ่มเสียงแบบภาพอ้างอิง เพราะยังไม่มีไฟล์เสียง/วิดีโอ
- โชว์รีล: เอาตัวสลับ "หมุน • รายการ" และมุมมองรายการออกตามที่ผู้ใช้ขอ
- หน้าแรก (ส่วนใต้โชว์รีล 360°) ออกแบบใหม่ให้ทันสมัยและใช้ง่าย: แผง "วันนี้อยากทำอะไร?" (ค้นหา + ทางลัด 4 บริการ) ใต้โชว์รีล, Banner โปรโมชั่นเตี้ยลง, งานเร็วๆ นี้เป็นการ์ดโปสเตอร์เลื่อนแนวนอน (`components/rail.tsx`), วิธีใช้ 4 ขั้นเป็นการ์ดแนวนอน (มือถือเป็นแถวกระชับ), แพลตฟอร์มรวมในส่วนชวนเริ่มใช้งาน; เอาส่วนข้อความแนะนำและการ์ดบริการ bento ออก (ซ้ำกับแผงทางลัด); h1 เป็น sr-only
- แก้ข้อความไทยที่ใช้ letter-spacing กว้าง/ฟอนต์ mono (วันที่บนโปสเตอร์, ประเภทกล้อง) ให้อ่านง่าย; หัว Section กับปุ่ม "ดูทั้งหมด" อยู่บรรทัดเดียวกันบนจอ 360px
- หน้าแรก: เอา Banner carousel (Campaign + Promotion) ออกตามที่ผู้ใช้ขอ และลบ `components/banner-carousel.tsx` — ตอนนี้หน้าเว็บไม่มีที่แสดงโปรโมชั่น (ยังไม่มีหน้า `/promotions`)
- แผง "วันนี้อยากทำอะไร?" ปรับเป็นสไตล์ 2026: ขอบไล่สีน้ำเงิน–แดง + glow, ป้าย live "เปิดรับฝากกดอยู่ N งาน" (นับจาก GET /v1/events), ค้นหาแบบ command bar, ชิปค้นหาชื่อศิลปินจากงานจริง, การ์ดทางลัดใหญ่ขึ้นพร้อมลูกศรมุมขวา
- หน้าแรก: เอาส่วนชวนเริ่มใช้งาน ("งานที่อยากไป ให้เรากดให้") และรายชื่อแพลตฟอร์มออกตามที่ผู้ใช้ขอ — หน้าจบที่กล้องแนะนำแล้วต่อ footer
- ฟอนต์: ทั้งระบบ (web + admin) ใช้ IBM Plex Sans Thai ตัวเดียว (น้ำหนัก 400–700) ตามที่ผู้ใช้ขอ — `--font-display`/`--font-sans`/`--font-mono` ใน `packages/ui` ชี้ไปที่ Plex Sans Thai; เลิกโหลด Bai Jamjuree และ IBM Plex Mono
- โชว์รีล 360°: เลื่อนแนวนอน (ทัชแพดปัดซ้าย/ขวา, Shift+ล้อเมาส์) = หมุนตามระยะที่เลื่อน; เลื่อนแนวตั้ง = เลื่อนหน้าเว็บอย่างเดียว (เอาการหมุนตาม scroll หน้าออก); กัน swipe-back ของเบราว์เซอร์ตอนปัดแนวนอนบนโชว์รีล
- "ฝากกดบัตรใน 4 ขั้น" ย้ายมาอยู่ก่อนงานเร็วๆ นี้ และทำเป็นแบบย่อ: พื้นขาว ไม่มีกล่อง, หัวข้อ/ข้อความเล็ก, ปุ่มเป็นลิงก์ข้อความ, คั่นด้วยเส้นบางบน-ล่าง
- Header: เอาเมนู "ฝากขายบัตร" ออก (หน้า `/sell` ยังอยู่ — เข้าจากแผงทางลัดหน้าแรก, footer และหน้าวิธีใช้บริการ) และเพิ่มเมนู "วิธีใช้บริการ" ชี้เมาส์/โฟกัสแล้วมีเมนูย่อย 3 หัวข้อ (CSS ล้วน; มือถือกดแล้วไป `/guide`)
- หน้าใหม่ `/guide`: ขั้นตอนการซื้อบัตร (ใช้ขั้นตอนฝากกดเดิม เพราะ Trion Next ไม่ขายบัตรเอง), ขั้นตอนฝากขายบัตร (ใช้ข้อความหน้า `/sell` + ค่าธรรมเนียมจาก settings), ขั้นตอนการเช่ากล้อง (เขียนจาก `05-business-rules.md` §2 — รอผู้ใช้ตรวจข้อความ)
- Demo Mode ทุก Role (dev เท่านั้น — เปิดเมื่อ `DEV_LOGIN_ENABLED=true` และไม่ใช่ production):
  - `packages/shared/src/rbac` = ตาราง RBAC จาก `06-security-nfr.md` §4 เป็นโค้ด (`can`, `accessOf`, `roleAccess`) + unit test
  - API: `signAdminToken` (aud=admin, 30 นาที), `AdminAuthGuard` อ่าน role จาก DB ทุก request + `@RequirePermission()` → 403 `FORBIDDEN`; `GET /v1/admin/me`, `GET /v1/admin/settings` (ตัวอย่างบังคับสิทธิ์ SUPER_ADMIN); dev: `GET /v1/dev/admins`, `POST /v1/dev/admin-login`; integration test 4 เคส
  - Admin: หน้า `/login` Demo Mode (การ์ด 6 role + ลูกค้า + ตารางสิทธิ์การมองเห็น), เมนูข้างแสดงเฉพาะที่มีสิทธิ์, `/m/[key]` ตรวจสิทธิ์ที่ server (ไม่มีสิทธิ์ = หน้า 403), cookie `tn_admin_at`, `proxy.ts` บังคับ login; ใช้ชุดสีเดียวกับเว็บลูกค้า
  - Web `/login` มีลิงก์ไป Demo Mode หลังบ้าน
  - ยังไม่ใช่ prompt 03 จริง: ไม่มีรหัสผ่าน/TOTP, ไม่มี audit log ตอน login, หน้าเมนูเป็น placeholder
- Header: ล็อกอินแล้วปุ่มน้ำเงิน "เข้าสู่ระบบ" เปลี่ยนเป็น "ออกจากระบบ" (ตำแหน่งเดิม) + ชื่อผู้ใช้; รองรับ session ทีมงาน Demo Mode (อ่าน cookie `tn_admin_at` → `/v1/admin/me`, แสดง role + ชื่อ ลิงก์ไปหลังบ้าน); ออกจากระบบลบทั้ง cookie ลูกค้าและทีมงาน; ล็อกอินอยู่ซ่อนช่องค้นหาบน header จนถึงจอ 2xl เพื่อให้อยู่บรรทัดเดียว
- Web `/login`: เอารายชื่อลูกค้าทดลอง 3 คนออก แสดง Demo Mode เป็นการ์ด Role 7 ใบ (ลูกค้า 1 บัญชีตัวแทน = มินตรา ที่ยืนยันตัวตนแล้ว + ทีมงาน 6 role); ทีมงาน POST ไป `ADMIN_URL/demo-login` (route handler ของ admin ตั้ง cookie เอง) แล้วเข้าหลังบ้านทันที; หน้า `/login` ของหลังบ้านยังอยู่
- Login เป็น Role ลูกค้า (ไม่มี `?next=`) พาไปหน้าแรกของเว็บแทน `/account/requests`; ถ้าถูกส่งมาจากหน้าที่ต้อง login ยังกลับไปหน้านั้นตาม `?next=`
- ออกจากระบบบนหน้าเว็บ → กลับหน้า `/login` (เดิมไปหน้าแรก)
- Sidebar ตาม sitemap ทุก role:
  - ลูกค้า (`apps/web` `/account/*`): เมนูข้าง 16 รายการ 5 กลุ่ม (ภาพรวม / บริการของฉัน / การเงิน / การติดตาม / บัญชี) จาก `lib/account-menu.ts`; หน้าที่ยังไม่สร้างใช้ `/account/[section]` แสดง "เปิดใช้ใน Prompt X" (ไม่ทำหน้าหลอก); `/account` = หน้าภาพรวม; บัญชีธนาคารมีป้าย "ต้อง KYC"; มือถือเป็นแถบเลื่อนแนวนอน
  - หลังบ้าน: เมนู 30 รายการตาม `01-sitemap.md` §B (เดิม 18) — เพิ่ม `hideFor` ให้สิทธิ์แบบจำกัดไม่เห็นเมนูที่ไม่ครอบคลุม (เช่น Content เห็นแคตตาล็อกกล้องแต่ไม่เห็นการจองเช่า, OPS เห็นคูปองแต่ไม่เห็น Banner/แจ้งเตือน, Support เห็นข้อพิพาทแต่ไม่เห็นตรวจบัตรฝากขาย)
  - สิทธิ์ `tickets` (บัตรทั้งหมด): OPS แก้ได้, SUPPORT ดูอย่างเดียว (ผู้ใช้อนุมัติ 2026-10-11) — เพิ่มแถวใน `06-security-nfr.md` §4 แล้ว
- เมนูข้างลูกค้า: "ภาพรวม" → "หน้าแรก" ลิงก์ไปหน้าแรกของเว็บ (`/`); หน้า `/account` (การ์ดรวมเมนู) ยังเข้าได้ด้วย URL แต่ไม่อยู่ในเมนูแล้ว
- หลังบ้าน: เมนูแรก "ภาพรวม" → "หน้าแรก" ลิงก์ไปหน้าแรกของเว็บลูกค้า (`WEB_URL`); หน้าหลักหลังบ้าน (`/`) เข้าได้จากโลโก้ "TRION NEXT Admin"; ปุ่มในหน้า 403 เปลี่ยนเป็น "กลับหน้าหลักหลังบ้าน"
- พอร์ตเดียว (ผู้ใช้ตัดสินใจ 2026-10-11): เข้าทั้งระบบที่ `WEB_URL` (dev: http://localhost:3002), หลังบ้านอยู่ที่ `/admin` — ใช้ Next.js Multi-Zones: admin `basePath: '/admin'` + `serverActions.allowedOrigins` = host ของเว็บ; web `rewrites` `/admin/*` → `ADMIN_INTERNAL_URL` (แอป admin ยังรันแยกที่ :3001 ภายใน, ยังเป็นคนละแอป/คนละ cookie); `ADMIN_URL` = `WEB_URL/admin`; redirect ฝั่ง admin ใช้ URL สาธารณะ; next-intl proxy ข้าม `/admin`; API CORS ใช้ origin
  - สิทธิ์การมองเห็นของแต่ละ Role: ใช้ตาราง `06-security-nfr.md` §4 ไปก่อน — ผู้ใช้จะกำหนดใหม่
  - dev: แก้ไขไฟล์หลังบ้านขณะเปิดผ่าน :3002 อาจไม่ hot reload (websocket ไม่ผ่าน rewrite) ต้อง refresh เอง
- ลูกค้าที่ล็อกอินแล้วเห็นแถบเมนูข้างทุกหน้า: จอใหญ่ (≥1024px) เป็นแถบซ้ายติดตัว (`components/customer-sidebar.tsx`, ใส่ใน `[locale]/layout.tsx`), มือถือเป็นปุ่ม "เมนูของฉัน" บน header เปิดแผงจากซ้าย (`customer-menu-drawer.tsx`, render ผ่าน portal เพราะ header มี backdrop-blur); หน้าบัญชีบนมือถือยังมีแถบแนวนอน; `getMe` cache ต่อ request; ส่วนเต็มจอหน้าแรกใช้ `.full-bleed` (มีแถบข้าง = เต็มแค่คอลัมน์เนื้อหา); ยังไม่ล็อกอิน/ทีมงาน = หน้าเว็บเหมือนเดิม
- หน้า login เหลือหน้าเดียว `/login` แบ่ง 2 ส่วน: Account (ลูกค้า) และ Role (ทีมงาน 6 role); `/admin/login` → redirect มา `/login`; ออกจากระบบหลังบ้าน / "สลับ Role" / ยังไม่ล็อกอิน / session หมดอายุ / demo-login ล้มเหลว → `/login` (มีข้อความ `?expired` `?error=staff`); เอา server action `demoLogin` ของหลังบ้านออก; ตารางสิทธิ์ทุก role ที่เคยอยู่หน้า `/admin/login` ไม่มีแล้ว (ดูเมนูที่เห็น/ไม่เห็นได้ในหน้าหลักหลังบ้าน)
- หน้า `/login` ไม่แสดงแถบเมนูด้านบน (`components/header-gate.tsx` ซ่อน SiteHeader ตาม path) มีโลโก้ TRION NEXT เล็กๆ เหนือหัวข้อไว้กลับหน้าแรก; footer ยังอยู่
- เมนูลูกค้าเปลี่ยนเป็นปุ่ม ☰ หน้าโลโก้บน header (ทุกขนาดจอ) กดแล้วแถบเมนูเลื่อนออกจากซ้าย ปิดได้ด้วย ×/คลิกพื้นหลัง/Esc/เลือกเมนู; เลิกแถบข้างถาวร (ลบ `customer-sidebar.tsx`) หน้าเว็บกลับเต็มความกว้าง; หน้าบัญชียังมีแถบเมนูแนวนอนด้านบน
- ตัวอักษรในแถบเมนู (เมนูลูกค้า ☰ + แถบข้างหลังบ้าน) เปลี่ยนจากเทาเป็นดำ (`text-ink`); ทุก role ล็อกอินแล้วไปหน้าแรกของเว็บ (ทีมงานเดิมไป `/admin` — ตอนนี้เข้าหลังบ้านจากชื่อบน header); ลูกค้าที่ถูกส่งมาจากหน้าที่ต้อง login ยังกลับหน้านั้นตาม `?next=`
- ทุก role มีปุ่ม ☰: บนหน้าเว็บ ลูกค้า = เมนูบัญชี, ทีมงาน = "หน้าแรก" + "หน้าหลักหลังบ้าน" + เมนูหลังบ้านตามสิทธิ์ (ป้าย "จำกัด") ลิงก์เข้า `/admin/m/*` (`lib/staff-nav.ts`); ในหลังบ้านมีปุ่ม ☰ เปิด-ปิดแถบข้าง (จอใหญ่เปิด/มือถือปิดเป็นค่าเริ่มต้น จำสถานะใน localStorage); รายการเมนูหลังบ้าน (MODULES, ROLE_INFO ฯลฯ) ย้ายไป `packages/shared/src/rbac/catalog.ts` ใช้ร่วมทั้งสองแอป
- หน้าแรก แผง "วันนี้อยากทำอะไร?": เอาการ์ด "ฝากขายบัตร" ออก เหลือ 3 การ์ด (จอใหญ่ 3 คอลัมน์, มือถือ ฝากกดบัตรเต็มแถว + อีก 2 ใบคู่กัน); หน้า `/sell` ยังเข้าได้จาก footer และหน้าวิธีใช้บริการ
- หน้าบัญชีลูกค้า: เอาแถบเมนูแนวนอนด้านบนออก เมนูทั้งหมดเปิดจากปุ่ม ☰ บน header อย่างเดียว (ตัดโหมด horizontal ออกจาก `account-side-nav.tsx`)
- หน้า `/login` สไตล์ "Mercury" (ผู้ใช้ขอรอบสอง 2026-10-11): เต็มจอพื้นเข้ม + พื้นหลังของเหลว gooey ในสีแบรนด์ (`components/mercury-backdrop.tsx`, ค่าก้อนคงที่, ปิดเมื่อ reduced-motion), ฟอร์มอีเมลบัญชีลูกค้า + ปุ่มหยดปรอท, แผงกระจก Demo Mode มีปุ่มเข้าสู่ระบบของแต่ละ Role (Account: ลูกค้า / Role: ทีมงาน 6 role) เหมือนเดิม; อีเมลที่ไม่พบ → ข้อความเตือนแทนหน้า error
- หน้า login: หัวข้อ "เข้าสู่ระบบ" อยู่บรรทัดเดียว (whitespace-nowrap; ภาษาอังกฤษ "Sign in" มีเว้นวรรค)
- หน้า login: ปุ่ม Role ทั้งหมด (ลูกค้า + 6 role) เป็นแคปซูลเล็กเรียงแถวเดียว มีจุดสีตาม role, คำอธิบาย role อยู่ใน tooltip; จอ ≥1024px เห็นครบแถว จอแคบเลื่อนแนวนอนในแผง; layout ซ้าย-ขวาเริ่มที่ xl (เดิม lg) และแก้แผงล้นจอบนมือถือ (min-w-0)
- หน้าแรก "งานเร็วๆ นี้" ออกแบบการ์ดใหม่ตามแบบที่ผู้ใช้ส่ง (2026-10-13) — `components/upcoming-event-card.tsx`: โปสเตอร์มี "วันเปิดขายบัตร" + ชื่องาน, ป้ายซ้าย = "คิวเหลือ X/Y สล็อต" (เฉพาะ OPEN) หรือสถานะ, ป้ายขวา = แพลตฟอร์ม, สถานที่ + วันแสดง + ราคาเริ่ม, กล่อง "นับถอยหลังเปิดรอบกดจริง" (`CountdownTiles` วัน:ชั่วโมง:นาที:วินาที ถึง `onSaleAt`, เลยเวลาแล้ว = "เปิดรอบกดแล้ว" + เวลา), ปุ่ม OPEN = "ฝากกดบัตรงานนี้ · ค่าบริการ X%" / อื่นๆ = "ดูรายละเอียดงาน"; **ไม่มี "มัดจำ"** แบบในภาพตัวอย่าง เพราะบริการกดบัตรไม่มีมัดจำในเอกสาร (มัดจำมีแค่เช่ากล้อง); seed ตอนนี้ไม่มีงานสถานะ OPEN จึงยังไม่เห็นป้ายคิว/ปุ่มน้ำเงินบนหน้าจริง
- Header ใช้รูปโลโก้จริงแทนไอคอนตั๋ว + ตัวอักษร TRION NEXT และย้ายโลโก้ออกมานอกกรอบเมนูด้านซ้าย (ผู้ใช้ขอ 2026-10-13); แถบบนเป็นพื้นขาวเต็มความกว้างติดขอบบน (sticky top-0) เนื้อหาเลื่อนลอดใต้ ไม่โผล่รอบกรอบ; กรอบเมนูยังสูง 62px แถวเดียวที่ 1024–1440 ทั้งลูกค้าและทีมงาน; จอ <640px ซ่อนชื่อ/ป้าย role ข้างปุ่มออกจากระบบ (อยู่ในเมนู ☰) + โลโก้เล็กลง ให้กรอบเหลือ 2 แถวตั้งแต่ 360px (footer และแถบข้างหลังบ้านยังเป็นตัวอักษรเดิม)
- Header อยู่แถวเดียวตั้งแต่จอ 1024px ทุก role (วัดสูง 62px ที่ 1024–1920): ไม่ wrap ตั้งแต่ lg, กว้าง max-w-7xl, ระยะห่าง/padding แคบลงที่ lg; ทีมงานแสดงป้าย role แบบอ่านง่าย (Super Admin แทน SUPER_ADMIN) ชื่อแสดงเฉพาะ 2xl (ชื่อเต็มอยู่ในเมนู ☰); ล็อกอินแล้วไม่แสดงช่องค้นหาบน header; จอเล็กกว่า 1024px เมนูหลักลงแถวที่สองแบบเลื่อนแนวนอน (เหมือนเดิม)
- Prompt 02 (บางส่วน) — สมัคร/เข้าสู่ระบบจริง:
  - API `modules/auth`: `POST /v1/auth/register` (argon2id, Consent TERMS+PRIVACY เวอร์ชัน `LEGAL_VERSION`, AuthAccount PASSWORD), `POST /v1/auth/login` (ตอบ `INVALID_CREDENTIALS` เหมือนกันทั้งรหัสผิด/ไม่มีอีเมล + verify dummy hash), Google OIDC `POST /v1/auth/oauth/google/start|callback` (PKCE S256 + state + nonce, ตรวจ id_token ด้วย JWKS ของ Google, redirect URI ต้องเป็น `WEB_URL/auth/callback/google`); error codes ใหม่ใน shared; integration test 7 เคส (Google ใช้ provider ปลอม) — เปลี่ยน API spec ของ OAuth เป็น POST server-to-server (แก้ `04-api-spec.md` แล้ว)
  - Web: หน้า login มีช่องรหัสผ่าน + ปุ่ม "เข้าสู่ระบบด้วย Google" + ลิงก์สมัครสมาชิก (ปุ่ม Role Demo Mode ยังอยู่), หน้าใหม่ `/register` (ชื่อ อีเมล รหัสผ่าน ยอมรับข้อกำหนด + สมัครด้วย Google), route handler `/auth/oauth/google` และ `/auth/callback/google`
  - ค้าง: ต้องใส่ `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` (ตอนนี้กด Google จะขึ้นข้อความว่ายังไม่ได้ตั้งค่า); refresh token + Session (ตอนนี้ access token 15 นาที), verify email, forgot password, rate limit login/register, Turnstile, LINE, หน้าผูกบัญชี Google กับบัญชีอีเมลเดิม (ต้องยืนยันรหัสผ่าน/OTP ก่อน), ลิงก์ข้อกำหนด/นโยบายในหน้า register ยังชี้ไป `/help` เพราะยังไม่มีหน้า legal
- หน้า `/login` และ `/register` ไม่แสดง footer (ใช้ `HeaderGate` เดียวกับ header) — พื้นเข้มเต็มจอจบที่ขอบล่าง
- Color palette ทั้งระบบ (web + admin): Blue #2563EB (Primary 55%) · Red #EF4444 (Accent 20%) · White #FFFFFF (Background 15%) · Navy #0F172A (10%) — เพิ่ม token `navy` (`--tn-navy`), ตัวอักษรหลัก (`--tn-ink`) = Navy, พื้นเข้มทั้งหมด (footer, โชว์รีล, หน้า login/register, แถบ Demo Mode หลังบ้าน, การ์ดเด่น) = Navy แทนสีเข้ม 9 ค่าที่เคยกระจัดกระจาย; ยังไม่ปรับสัดส่วนการใช้สีแดงให้ถึง 20% และสีโปสเตอร์งานยังเป็นสีของตัวเอง (รอผู้ใช้ตัดสินใจ)
- หน้า `/login` พื้นขาว + ก้อนของเหลว 5 ก้อน ก้อนละสี #2563EB / #0B1F5B / #0066FF / #312E81 / #EF4444 (เดิมก้อนกลางบนเป็น #00BFFF แล้วผู้ใช้ให้เปลี่ยน) (ผู้ใช้ขอ 2026-10-12 แทนรอบแรกที่เป็นพื้น Blue/ก้อน Red และรอบสองที่ก้อนฟ้าล้วน): การ์ดฟอร์มและแผง Demo เป็นกระจกขาว ตัวอักษร Navy, Red เหลือเป็น accent (จุด Demo Mode/Agent); ปุ่มเข้าสู่ระบบไม่มีหยดสีหลังปุ่มแล้ว ชี้/โฟกัสแล้วนูนขยาย 3% + เงาฟ้า (ปิดการขยายเมื่อ reduced-motion); ชิ้นส่วน `auth-ui` มี `tone="light"` และ `MercuryBackdrop palette="light"` ; การ์ดฟอร์มไม่มีบรรทัด "Trion Next · Account" และลิงก์ "กลับหน้าแรก" แล้ว (กลับหน้าแรกได้จากโลโก้), โลโก้ + หัวข้อ + คำโปรยอยู่กึ่งกลางการ์ด, หัวข้อ "เข้าสู่ระบบ" ไล่สี Navy → Blue แบบเดียวกับ "สมัครสมาชิก"; layout คอลัมน์เดียวกึ่งกลางทุกขนาดจอ: การ์ดเข้าสู่ระบบ (กว้าง ≤27rem) ด้านบน แผง Demo Mode (กว้าง ≤52rem, ปุ่ม Role ครบแถวตั้งแต่ 1024px) ด้านล่าง — เลิก layout ซ้าย-ขวาที่ xl, คำโปรย = "ฝากกดบัตร เช่ากล้อง ติดตามได้ครบในที่เดียว"; โลโก้บนการ์ดฟอร์มเป็นรูปโลโก้จริง `apps/web/public/brand/trion-next-logo-v2.png` (ตัดขอบ + พื้นโปร่งใส, ผู้ใช้ส่งมา 2026-10-12; v2 = เลื่อนตัวอักษร TRION NEXT ออกห่างจากตัว T ให้พ้นปลายโค้ง ตามที่ผู้ใช้ขอ 2026-10-13) — หน้า `/register` ใช้ชุดเดียวกัน (พื้นขาว + ก้อนละสี, ฟอร์มบนการ์ดกระจกขาว, โลโก้จริง + หัวข้อกึ่งกลาง, เอาบรรทัด "Trion Next · Register" ออก); `tone="dark"` / `palette="navy"` ไม่มีหน้าไหนใช้แล้ว
- สีป้าย role อยู่ในชุดสีระบบทั้งหมด (ผู้ใช้ขอ 2026-10-11): Super Admin = Navy, OPS = Blue, Agent = Red (ตัวอักษร Navy), Finance = ฟ้าอ่อน, Content = แดงอ่อน, Support = ขาวขอบ Blue; จุดสีหน้า login ใช้ชุดเดียวกัน (ลูกค้า = ขาว)
- ทุกเมนูที่เคยขึ้น "เร็วๆ นี้" เป็นหน้าจริงที่ดึงข้อมูลจริงแล้ว (อ่านอย่างเดียว; ผู้ใช้เลือก 2026-10-11) — 43 หน้า:
  - ลูกค้า 13 ส่วน (`/account/*` + `/account/orders/[orderNo]`): API `modules/me-portal` (`/v1/me/...` กรอง userId ทุก query, 404 เมื่อเปิดของคนอื่น), wallet คำนวณจาก LedgerEntry; ลบหน้า placeholder `account/[section]` และ key ข้อความที่ไม่ใช้แล้ว
  - หลังบ้าน 30 เมนู (`/admin/m/<key>` + detail บางเมนู): API `modules/backoffice-{ops,customers,finance,system}` ทุก endpoint มี `@RequirePermission` + ขอบเขตแบบจำกัดตรวจที่ server ด้วย `requireAccess` (`common/auth.ts`) เช่น Agent เห็นเฉพาะงานที่ได้รับมอบหมาย, Support ไม่เห็นรายการ/ตรวจฝากขาย, Content ไม่เห็นสต็อก/การจองเช่า, OPS ไม่เห็นตัวเลขรายได้ในรายงาน; ไม่คืน `*Enc`, secret, passwordHash, TOTP, file key; เบอร์โทรแสดง 4 ตัวท้าย
  - ชิ้นส่วนหน้าหลังบ้านใช้ร่วม `apps/admin/src/components/admin-ui.tsx` (+ `lib/module.ts`, `lib/admin-api.ts`, `lib/format.ts`); ปุ่มที่เปลี่ยนข้อมูลเป็น `PendingAction` บอก Prompt ที่จะเปิดใช้
  - Test: API integration เพิ่ม 5 ไฟล์ (me-portal 23, backoffice-ops 11, customers 13, finance 16, system 9) — ตั้ง vitest `fileParallelism: false` เพราะทุกไฟล์ใช้ DB จริงตัวเดียวกัน (รันพร้อมกันแล้ว fixture ชนกัน); ตรวจ 180 คู่ role × หน้าหลังบ้าน ตรงตาราง RBAC ทั้งหมด
  - ข้อมูลทดลองที่ควรแก้ใน seed: KYC มินตรา `reviewedAt` ก่อน `createdAt`; ออเดอร์ PAID ไม่มีแถว Payment/OrderItem (หน้ากระทบยอดจึงขึ้น "ไม่ตรง" 4 วัน); HARU confirmedCount 30 แต่ไม่มีคำขอ
  - ต้องตัดสินใจ: สูตรรายงาน (รายได้ค่าบริการ/อัตรากดสำเร็จ/utilization) กำหนดเองเพราะเอกสารไม่ระบุ; schema ไม่มีประเภทเอกสาร KYC; Agent เห็น "ส่งมอบบัตร" ทั้งหมด (ตาราง §4 ให้สิทธิ์เต็ม) — ถ้าควรเห็นเฉพาะงานตัวเองต้องแก้ตาราง
