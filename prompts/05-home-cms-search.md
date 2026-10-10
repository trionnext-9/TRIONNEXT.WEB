# Prompt 05 — Home, CMS (Banner/Content/FAQ) & Search

## Goal
หน้าแรกที่มีทุก section ตาม Site Map, ระบบเนื้อหาหลังบ้าน และการค้นหาที่ค้นได้ทั้ง Event/บัตรฝากขาย/อุปกรณ์เช่าพร้อม filter

## Context
- `CLAUDE.md`
- `docs/01-sitemap.md` §A.1 Home, §A.6 Search, §B Content/Banner
- `docs/02-architecture.md` §5 Domain events (search consumers)
- `docs/04-api-spec.md` `/home`, `/search`, `/search/suggest`, `/content/*`

## Tasks
1. Admin Content: Banners (placement, รูป desktop/mobile, ลิงก์, ช่วงเวลาแสดง, ลำดับ drag & drop), Content pages แบบมี version (terms, privacy, refund-policy, resale-policy, rental-terms, about), FAQ (หมวด + บทความ markdown), Promotions page
2. `/home` API รวมข้อมูลทุก section ใน request เดียว (cache 60 วิ, invalidate เมื่อ banner/event listing เปลี่ยน)
3. Web Home ตามลำดับ section ใน sitemap, carousel ที่ไม่กระทบ LCP (รูปแรก priority), skeleton loading
4. Meilisearch: indexes `event_listings`, `resale_listings`, `rental_products`, `artists`; ตั้ง searchable/filterable/sortable attributes, synonyms (เช่น “คอน” = “คอนเสิร์ต”, ชื่อศิลปินไทย/อังกฤษ), typo tolerance
5. Search sync consumer: ฟัง outbox events → upsert/delete document; job `search-reindex` รายวัน; fallback query ด้วย `pg_trgm` เมื่อ Meili ล่ม
6. `/search` (multi-index, แท็บ, facets: ราคา/วันที่/หมวด/สถานะ/จังหวัด/แบรนด์/ช่วงวันว่าง) และ `/search/suggest` (≤ 8 รายการ, < 100 ms)
7. Web: search bar พร้อม autocomplete ในทุกหน้า, หน้า `/search` พร้อม filter บนมือถือเป็น bottom sheet, URL sync กับ filter
8. หน้า Help center `/help`, `/help/[slug]`, `/contact` (ฟอร์มส่งอีเมล + ลิงก์ LINE OA), legal pages, 404/500/maintenance

## Acceptance criteria
- [ ] ค้น “คอน” เจองานรับฝากกดประเภทคอนเสิร์ต; ค้นผิด 1 ตัวอักษรยังเจอ; ค้นชื่อรุ่นกล้องเจอสินค้าเช่า
- [ ] แก้ชื่อ event ใน admin → ค้นเจอชื่อใหม่ภายใน 5 วิ
- [ ] ปิด Meilisearch → `/search` ยังตอบได้ (fallback) พร้อม log warning
- [ ] Banner หมดเวลาแสดงหายจากหน้าแรกเองโดยไม่ต้อง deploy
- [ ] Home LCP < 2.5 s (Lighthouse mobile)

## Finish
อัปเดต `docs/progress.md`
