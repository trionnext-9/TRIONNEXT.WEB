# Prompt 10 — Notifications (In-app, Email, LINE OA, Web Push)

## Goal
ระบบแจ้งเตือนกลางที่ส่งได้ 4 ช่องทางตาม template และการตั้งค่าของผู้ใช้ ครอบคลุมทุก key ใน catalog

## Context
- `CLAUDE.md`
- `docs/05-business-rules.md` §7 Notification catalog
- `docs/03-data-model.md` Notification, NotificationPreference, NotificationDelivery, PushSubscription
- `docs/01-sitemap.md` §A.7 Notification, Notification settings

## Tasks
1. `NotificationService.notify(userId, key, vars)` → สร้าง in-app `Notification` + enqueue ต่อช่องทางตาม category + preference + consent (MARKETING)
2. Template registry (ไฟล์ใน repo + override ได้จาก admin): title/body ไทย/อังกฤษ, email HTML (React Email), LINE Flex message, push payload
3. Channel adapters: `EmailProvider` (smtp/resend/ses), `LineMessagingProvider` (push message ต้องผูก LINE userId ผ่าน LINE Login หรือ OA follow), `WebPushProvider` (VAPID) — retry แบบ backoff, บันทึก `NotificationDelivery`
4. ผูก consumer กับ domain events ทั้งหมดใน `02-architecture.md` §5 และ scheduled reminders (`agent.onsale_soon`, `event.reminder`, `rental.return_due`); ประเภทด่วน (`agent.otp_needed`, `agent.decision_needed`) ส่งทุกช่องทางพร้อมกัน + SMS fallback
5. Web: bell + dropdown (unread count, polling 30 วิ หรือ SSE), หน้า inbox, หน้า settings (ตาราง category × channel), ขอสิทธิ์ push อย่างสุภาพ (หลังซื้อสำเร็จ ไม่ใช่ตอนเปิดเว็บ)
6. Admin: แก้ template + preview, broadcast (เลือก segment: ผู้ติดตามงาน / ผู้ฝากกดงานนั้น / ทุกคนที่ consent) พร้อม schedule และจำกัด rate

## Acceptance criteria
- [ ] ทุก key ใน catalog มี template ไทย/อังกฤษ และมี test ว่า render ได้ด้วยตัวแปรตัวอย่าง
- [ ] ผู้ใช้ปิด LINE ของ REMINDER → ไม่ได้ LINE แต่ยังได้ in-app
- [ ] Broadcast MARKETING ไม่ส่งถึงผู้ที่ไม่ consent (test)
- [ ] LINE/Email ล่ม → retry 5 ครั้ง แล้ว FAILED โดยไม่กระทบ flow การซื้อ
- [ ] `order.paid` ถึงผู้ใช้ทาง email ภายใน 1 นาที (staging)

## Finish
อัปเดต `docs/progress.md`
