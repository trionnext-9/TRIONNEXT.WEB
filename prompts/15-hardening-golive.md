# Prompt 15 — Hardening, Load Test & Go-live

## Goal
ระบบพร้อมเปิดจริง: ผ่าน load/security test, มี runbook, deploy pipeline production และผ่าน Go-live checklist

## Context
- `CLAUDE.md`
- `docs/06-security-nfr.md` (ทั้งไฟล์)
- `docs/07-roadmap.md` §2 Definition of Done, §3 Go-live checklist
- `docs/02-architecture.md` §6 Scheduled jobs, §7 Environments & Deployment

## Tasks
1. Infrastructure as Code (Terraform/Pulumi ตาม cloud ที่เลือก — ถามก่อนถ้ายังไม่ตัดสินใจ): VPC, managed Postgres (Multi-AZ, PITR), Redis, container service ต่อ app, secrets, Cloudflare (DNS, WAF rules, rate limit, Turnstile)
2. CD pipeline: build image → migrate (`prisma migrate deploy`) → deploy staging อัตโนมัติ → production ต้องกด approve; รองรับ rollback; ตรวจ deploy freeze window จาก settings
3. Load test ด้วย k6 ทุก scenario: request burst (capacity), browse peak, rental booking burst, resale purchase race, payout race — บันทึกผลเทียบเป้าใน `06` §1
4. Security: ZAP baseline scan, CodeQL, `pnpm audit`, ตรวจ headers/CSP, IDOR test suite ครบทุก resource, ทบทวน secrets ใน repo (gitleaks)
5. Observability ครบ: dashboards (API, queue, payments, outbox lag, ledger), alerts ตาม `06` §8 + ทดสอบยิงจริง
6. Backup/restore drill: restore ไป instance ใหม่ วัด RTO
7. Runbooks (`docs/runbooks/`): on-sale day (ทีมงาน), แพลตฟอร์มต้นทางเลื่อน/ล่ม, credential รั่ว, payment gateway down, refund ทั้ง event, rental damage, dispute, data breach (PDPA 72 ชม.), rollback deploy
8. Data: ล้าง seed บน production, สร้าง admin จริง, ตั้ง system settings จริง, เนื้อหา legal/help ที่ผ่านการตรวจ
9. ทดสอบเงินจริงเล็กน้อย: ฝากกดงานจริงขนาดเล็ก 1 งาน (soft launch), refund, payout

## Acceptance criteria
- [ ] ทุกข้อใน `07-roadmap.md` §3 ถูกติ๊กพร้อมหลักฐาน (ลิงก์รายงาน/สกรีนช็อต)
- [ ] ไม่มี High/Critical ค้างจาก security scan/pen-test
- [ ] Restore drill RTO ≤ 1 ชม.
- [ ] Rollback production ทดสอบแล้วบน staging

## Finish
อัปเดต `docs/progress.md` เป็น “Phase 1 Live” และสรุปสิ่งที่ยกไป Phase 1.5/2
