# Prompt Playbook — วิธีใช้

1. ทำตามลำดับเลขไฟล์ `00 → 15` ห้ามข้าม (แต่ละขั้นพึ่งพาขั้นก่อนหน้า)
2. คัดลอก **ทั้งไฟล์** ไปวางในแชตของ AI agent (Claude Code / Copilot Agent / Cursor) ที่เปิด Repo อยู่
3. ถ้า prompt ใหญ่เกินสำหรับรอบเดียว ให้สั่งทีละหัวข้อ “Tasks” แต่ต้องจบด้วย Acceptance criteria ครบ
4. ก่อนไป prompt ถัดไป: test ผ่าน → commit/PR → `docs/progress.md` อัปเดต
5. ถ้า AI ถามคำถามที่อยู่ใน `docs/08-open-questions.md` → ตอบ แล้วบันทึกใน Decisions log

## โครงสร้างของทุก prompt

- **Goal** — ผลลัพธ์ที่ต้องได้
- **Context** — ไฟล์ที่ AI ต้องอ่านก่อน
- **Tasks** — งานที่ต้องทำ
- **Acceptance criteria** — เงื่อนไขที่ต้องพิสูจน์ได้ (test / demo)
- **Finish** — คำสั่งปิดงาน

## Prompt เสริมที่ใช้ได้ตลอด

**ทบทวนโค้ดก่อน merge**
```
Review การเปลี่ยนแปลงใน branch นี้เทียบกับ CLAUDE.md และ docs/ ที่เกี่ยวข้อง
หาจุดที่: (1) ผิดกฎเงิน/idempotency/state machine (2) authz หลุด/IDOR (3) race condition
(4) ไม่มี test (5) PII ใน log. รายงานเป็นรายการ ไฟล์:บรรทัด + วิธีแก้ ยังไม่ต้องแก้
```

**แก้บั๊ก**
```
บั๊ก: <อาการ + ขั้นตอนทำซ้ำ + log>
1) เขียน test ที่ fail ก่อน 2) หาต้นเหตุ อธิบายสั้นๆ 3) แก้ให้น้อยที่สุด 4) test ผ่านทั้งหมด
ห้ามแก้ test เดิมให้ผ่านโดยไม่อธิบาย
```

**เปลี่ยน requirement**
```
Requirement เปลี่ยน: <รายละเอียด>
1) เสนอการแก้ docs/ ที่เกี่ยวข้อง (diff) ให้ผมอนุมัติก่อน
2) หลังอนุมัติ แก้โค้ด + migration + test ตาม
```
