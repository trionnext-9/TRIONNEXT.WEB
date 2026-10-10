-- Constraint ที่ Prisma เขียนไม่ได้ (docs/03-data-model.md §4) — ห้ามลบ: เป็นด่านสุดท้ายกันรับงานเกิน/จองซ้อน
-- Extensions btree_gist และ pg_trgm ถูกสร้างใน migration init แล้ว

-- 1) รับคำขอไม่เกิน capacity ของงาน
ALTER TABLE event_listings
  ADD CONSTRAINT listing_capacity_chk CHECK (confirmed_count >= 0 AND confirmed_count <= capacity);

-- 2) เงื่อนไขของคำขอ: rank 1–4, จำนวน > 0
ALTER TABLE booking_preferences
  ADD CONSTRAINT pref_rank_chk CHECK (rank BETWEEN 1 AND 4 AND quantity > 0
    AND (min_quantity IS NULL OR (min_quantity > 0 AND min_quantity <= quantity)));

-- 3) เครื่องเช่า 1 เครื่องจองซ้อนช่วงเวลาไม่ได้ (รวม buffer)
ALTER TABLE rental_bookings
  ADD CONSTRAINT rental_no_overlap EXCLUDE USING gist (
    unit_id WITH =, tstzrange(start_at, buffer_end_at, '[)') WITH &&
  ) WHERE (status NOT IN ('CANCELLED','EXPIRED','COMPLETED'));

-- 4) บัตร 1 ใบมี listing ที่ active ได้ประกาศเดียว
CREATE UNIQUE INDEX resale_active_ticket_uq
  ON resale_listings (ticket_id)
  WHERE ticket_id IS NOT NULL AND status IN ('PENDING_REVIEW','LISTED','RESERVED','SOLD','DELIVERED','DISPUTED');

-- 5) ledger entry ต้องเป็นบวก
ALTER TABLE ledger_entries ADD CONSTRAINT ledger_amount_pos CHECK (amount_satang > 0);

-- 6) Audit log append-only
CREATE FUNCTION forbid_audit_mutation() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'audit_logs is append-only'; END; $$ LANGUAGE plpgsql;
CREATE TRIGGER audit_logs_no_update BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION forbid_audit_mutation();

-- 7) ค้นหาภาษาไทยแบบ fallback (เมื่อ Meilisearch ล่ม)
CREATE INDEX event_listings_title_trgm ON event_listings USING gin (title gin_trgm_ops);

-- เลขที่เอกสาร (§5): sequence แยกต่อประเภท ไม่ใช้ COUNT(*)+1
CREATE SEQUENCE order_no_seq;
CREATE SEQUENCE booking_request_no_seq;
CREATE SEQUENCE rental_booking_no_seq;
CREATE SEQUENCE payout_no_seq;
