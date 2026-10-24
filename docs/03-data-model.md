# 03 — Data Model

## 1. หลักการ

- **Trion Next ไม่ได้ออกบัตรเอง** — `EventListing` คือ “งานที่เปิดรับฝากกด” และ `Ticket` คือบันทึกบัตรที่ทีมงานกดได้จากแพลตฟอร์มต้นทาง
- **BookingRequest เป็นแกนของบริการกดแทน** และมี `category` (`EVENT_TICKET` ตอนนี้, `RESTAURANT` Phase 2) — หมวดใหม่ใช้ request/preference/attempt/payment/delivery ชุดเดิม เพิ่มเฉพาะฟิลด์เงื่อนไขเฉพาะหมวด (ใน `BookingPreference.note`/JSON หรือ model ย่อย)
- **1 Order = 1 การชำระเงิน** ผูกกับสิ่งเดียว (BookingRequest / RentalBooking / ResaleListing) ตาม `type` + `purpose` — Phase 1 ชำระทีละ order
- เงินทุก field = `Int` หน่วยสตางค์ (`…Satang`) — ยอดสูงสุดต่อ order ≈ 21 ล้านบาท พอสำหรับ Phase 1; ledger ใช้ `BigInt`
- Soft delete ด้วย `deletedAt` เฉพาะ catalog (event, product, banner) — ข้อมูลการเงินห้ามลบ
- `DateTime` ทุก field ใช้ `@db.Timestamptz(3)` (เก็บ UTC แบบมี timezone — จำเป็นต่อ exclusion constraint ของ rental)
- ID ใช้ `cuid()` ของ Prisma (CLAUDE.md อ้าง cuid เช่นกัน)
- ทุกตารางมี `createdAt`, `updatedAt`; ตารางที่แก้พร้อมกันบ่อยมี `version Int` (optimistic lock)
- Constraint ที่ Prisma เขียนไม่ได้ → อยู่ใน migration SQL (§4)
- ชื่อคอลัมน์ใน DB เป็น snake_case ผ่าน `@map` ทุก field (SQL ใน §4 อ้างชื่อแบบนี้) — schema ฉบับใช้งานจริงอยู่ที่ `packages/db/prisma/schema.prisma` ส่วน §3 ด้านล่างละ `@map` ไว้ให้อ่านง่าย

## 2. ERD (ย่อ)

```mermaid
erDiagram
  User ||--o{ AuthAccount : has
  User ||--o{ Order : places
  User ||--o{ Ticket : owns
  User ||--o{ RentalBooking : rents
  User ||--o{ ResaleListing : sells
  User ||--o| KycSubmission : verifies
  User ||--o{ BankAccount : has
  SourcePlatform ||--o{ EventListing : sells_on
  EventListing ||--o{ Showtime : has
  EventListing ||--o{ Zone : prices
  User ||--o{ BookingRequest : requests
  EventListing ||--o{ BookingRequest : receives
  BookingRequest ||--o{ BookingPreference : "ranked 1-4"
  BookingRequest ||--o{ BookingAttempt : results
  BookingRequest ||--o| CustomerCredential : may_have
  BookingRequest ||--o{ Order : paid_by
  BookingRequest ||--o{ Ticket : yields
  Order ||--o{ OrderItem : contains
  Order ||--o{ Payment : paid_by
  Payment ||--o{ Refund : refunded_by
  Ticket ||--o| ResaleListing : listed_as
  RentalProduct ||--o{ RentalUnit : has
  RentalUnit ||--o{ RentalBooking : booked_as
  RentalBooking ||--o{ Inspection : inspected
  ResaleListing ||--o{ ResaleEvidence : proves
  ResaleListing ||--o| Dispute : may_have
  LedgerTransaction ||--o{ LedgerEntry : has
  LedgerAccount ||--o{ LedgerEntry : posts
  User ||--o{ PayoutRequest : withdraws
```

## 3. Prisma schema (draft — ใช้เป็นจุดเริ่มของ `packages/db/prisma/schema.prisma`)

```prisma
generator client {
  provider        = "prisma-client-js"
  previewFeatures = ["postgresqlExtensions"]
}

datasource db {
  provider   = "postgresql"
  url        = env("DATABASE_URL")
  extensions = [btree_gist, pg_trgm]
}

// ───────────────────────────── Identity ─────────────────────────────

enum UserStatus {
  ACTIVE
  SUSPENDED
  DELETED
}
enum KycStatus {
  NONE
  PENDING
  APPROVED
  REJECTED
}
enum AuthProvider {
  PASSWORD
  GOOGLE
  LINE
}

model User {
  id               String     @id @default(cuid())
  email            String?    @unique
  emailVerifiedAt  DateTime? @db.Timestamptz(3)
  phone            String?    @unique              // E.164 +66...
  phoneVerifiedAt  DateTime? @db.Timestamptz(3)
  passwordHash     String?                         // argon2id
  displayName      String
  firstName        String?
  lastName         String?
  avatarUrl        String?
  locale           String     @default("th")
  status           UserStatus @default(ACTIVE)
  kycStatus        KycStatus  @default(NONE)
  riskFlags        String[]   @default([])
  lastLoginAt      DateTime? @db.Timestamptz(3)
  createdAt        DateTime @db.Timestamptz(3)   @default(now())
  updatedAt        DateTime @db.Timestamptz(3)   @updatedAt
  deletedAt        DateTime? @db.Timestamptz(3)

  authAccounts     AuthAccount[]
  sessions         Session[]
  addresses        Address[]
  kycSubmissions   KycSubmission[]
  bankAccounts     BankAccount[]
  orders           Order[]
  bookingRequests  BookingRequest[]
  tickets          Ticket[]          @relation("TicketOwner")
  rentalBookings   RentalBooking[]
  resaleListings   ResaleListing[]   @relation("Seller")
  payoutRequests   PayoutRequest[]
  notifications    Notification[]
  notificationPrefs NotificationPreference[]
  consents         Consent[]
  wishlistItems    WishlistItem[]
  couponRedemptions CouponRedemption[]
  userCoupons      UserCoupon[]
  savedPaymentMethods SavedPaymentMethod[]
  pushSubscriptions PushSubscription[]

  @@map("users")
}

model AuthAccount {
  id                String       @id @default(cuid())
  userId            String
  provider          AuthProvider
  providerAccountId String
  createdAt         DateTime @db.Timestamptz(3)     @default(now())
  user              User         @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([provider, providerAccountId])
  @@map("auth_accounts")
}

model Session {
  id               String    @id @default(cuid())
  userId           String
  refreshTokenHash String    @unique
  familyId         String                        // refresh rotation: reuse detection
  userAgent        String?
  ip               String?
  expiresAt        DateTime @db.Timestamptz(3)
  revokedAt        DateTime? @db.Timestamptz(3)
  createdAt        DateTime @db.Timestamptz(3)  @default(now())
  user             User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@map("sessions")
}

model OtpCode {
  id         String   @id @default(cuid())
  target     String                               // phone or email
  purpose    String                               // VERIFY_PHONE | VERIFY_EMAIL | RESET_PASSWORD
  codeHash   String
  attempts   Int      @default(0)
  expiresAt  DateTime @db.Timestamptz(3)
  consumedAt DateTime? @db.Timestamptz(3)
  createdAt  DateTime @db.Timestamptz(3) @default(now())

  @@index([target, purpose])
  @@map("otp_codes")
}

model Address {
  id          String   @id @default(cuid())
  userId      String
  label       String?
  recipient   String
  phone       String
  line1       String
  line2       String?
  subdistrict String
  district    String
  province    String
  postalCode  String
  taxId       String?                              // สำหรับใบกำกับภาษี
  isDefault   Boolean  @default(false)
  createdAt   DateTime @db.Timestamptz(3) @default(now())
  updatedAt   DateTime @db.Timestamptz(3) @updatedAt
  user        User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("addresses")
}

model KycSubmission {
  id              String    @id @default(cuid())
  userId          String
  fullNameTh      String
  fullNameEn      String?
  nationalIdEnc   String                           // AES-256-GCM
  nationalIdLast4 String
  dateOfBirth     DateTime @db.Timestamptz(3)
  idCardImageKey  String                           // private bucket
  selfieImageKey  String
  status          KycStatus @default(PENDING)
  rejectReason    String?
  reviewedById    String?
  reviewedAt      DateTime? @db.Timestamptz(3)
  retainUntil     DateTime? @db.Timestamptz(3)                        // PDPA retention
  createdAt       DateTime @db.Timestamptz(3)  @default(now())
  user            User      @relation(fields: [userId], references: [id])
  reviewedBy      AdminUser? @relation(fields: [reviewedById], references: [id])

  @@index([status, createdAt])
  @@map("kyc_submissions")
}

model Consent {
  id          String   @id @default(cuid())
  userId      String
  type        String                               // TERMS | PRIVACY | MARKETING | RESALE_POLICY | RENTAL_TERMS
  version     String
  granted     Boolean
  ip          String?
  createdAt   DateTime @db.Timestamptz(3) @default(now())
  user        User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, type])
  @@map("consents")
}

// ───────────────────────────── Admin ─────────────────────────────

// 2 role (D16 2026-10-24 รวม OPS/AGENT/FINANCE/CONTENT/SUPPORT เป็น ADMIN)
enum AdminRole {
  SUPER_ADMIN
  ADMIN
}

// ทีมหลังบ้าน (เริ่มต้น CRM, ACC) — ADMIN เห็นเฉพาะเมนูของทีมที่อยู่ (หลายทีม = รวม, ไม่มีทีม = ไม่เห็นเมนู)
model AdminTeam {
  id          String   @id @default(cuid())
  name        String   @unique
  description String?
  createdAt   DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt   DateTime @updatedAt @map("updated_at") @db.Timestamptz(3)

  modules AdminTeamModule[]
  members AdminTeamMember[]

  @@map("admin_teams")
}

model AdminTeamModule {
  teamId    String    @map("team_id")
  moduleKey String    @map("module_key") // key ของ MODULES ใน @trionnext/shared
  team      AdminTeam @relation(fields: [teamId], references: [id], onDelete: Cascade)

  @@id([teamId, moduleKey])
  @@map("admin_team_modules")
}

model AdminTeamMember {
  teamId    String    @map("team_id")
  adminId   String    @map("admin_id")
  createdAt DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  team      AdminTeam @relation(fields: [teamId], references: [id], onDelete: Cascade)
  admin     AdminUser @relation(fields: [adminId], references: [id], onDelete: Cascade)

  @@id([teamId, adminId])
  @@index([adminId])
  @@map("admin_team_members")
}

model AdminUser {
  id            String      @id @default(cuid())
  email         String      @unique
  name          String
  passwordHash  String
  totpSecretEnc String?
  roles         AdminRole[]
  isActive      Boolean     @default(true)
  lastLoginAt   DateTime? @db.Timestamptz(3)
  createdAt     DateTime @db.Timestamptz(3)    @default(now())
  updatedAt     DateTime @db.Timestamptz(3)    @updatedAt

  kycReviews    KycSubmission[]
  assignedRequests BookingRequest[] @relation("AssignedAgent")
  auditLogs     AuditLog[]
  teams         AdminTeamMember[]

  @@map("admin_users")
}

model AuditLog {
  id         String   @id @default(cuid())
  actorType  String                               // ADMIN | USER | SYSTEM
  adminId    String?
  userId     String?
  action     String                               // e.g. refund.approve
  entityType String
  entityId   String
  before     Json?
  after      Json?
  ip         String?
  userAgent  String?
  createdAt  DateTime @db.Timestamptz(3) @default(now())
  admin      AdminUser? @relation(fields: [adminId], references: [id])

  @@index([entityType, entityId])
  @@index([adminId, createdAt])
  @@map("audit_logs")                             // REVOKE UPDATE, DELETE ใน migration
}

model SystemSetting {
  key         String   @id                         // e.g. resale.priceCapPercent
  value       Json
  updatedById String?
  updatedAt   DateTime @db.Timestamptz(3) @updatedAt

  @@map("system_settings")
}

// ───────────────────────────── Catalog & Booking Agent ─────────────────────────────

enum ServiceCategory {
  EVENT_TICKET
  RESTAURANT        // Phase 2 — เตรียมไว้
}

model SourcePlatform {
  id                  String   @id @default(cuid())
  name                String                         // แพลตฟอร์มขายบัตรต้นทาง
  website             String
  supportsTransfer    Boolean  @default(false)       // โอนบัตร/เปลี่ยนชื่อผู้ถือได้
  allowedMethods      String[]                       // COMPANY_ACCOUNT | CUSTOMER_ACCOUNT | PHYSICAL
  deliveryMethods     String[]                       // TRANSFER | IN_CUSTOMER_ACCOUNT | EFILE | PHYSICAL_SHIP | PHYSICAL_MEETUP
  termsNote           String?                        // ข้อจำกัด/เงื่อนไขของแพลตฟอร์มที่ทีมงานต้องรู้
  isActive            Boolean  @default(true)
  eventListings       EventListing[]
  bookingAccounts     BookingAccount[]

  @@map("source_platforms")
}

enum ListingStatus {
  DRAFT
  OPEN
  FULL
  CLOSED
  ENDED
  CANCELLED
}

model EventListing {
  id                  String        @id @default(cuid())
  slug                String        @unique
  category            ServiceCategory @default(EVENT_TICKET)
  kind                String        @default("CURATED")   // CURATED | CUSTOM (สร้างจากคำขอลูกค้า ไม่แสดงสาธารณะ)
  title               String
  titleEn             String?
  eventType           String                         // CONCERT | FESTIVAL | SPORT | EXHIBITION | OTHER
  artists             String[]      @default([])
  venueName           String
  province            String
  description         String
  posterKey           String?
  platformId          String
  sourceUrl           String
  onSaleAt            DateTime @db.Timestamptz(3)
  requestCloseAt      DateTime @db.Timestamptz(3)
  platformLimitPerAccount Int       @default(4)       // limit ใบต่อบัญชีของแพลตฟอร์ม
  capacity            Int                            // จำนวนคำขอสูงสุดที่รับ
  confirmedCount      Int           @default(0)
  feePercent          Int?                           // null = ใช้ agent.feePercent
  allowedMethods      String[]                       // ย่อยจาก platform.allowedMethods
  resaleEnabled       Boolean       @default(true)
  resalePriceCapPct   Int?
  status              ListingStatus @default(DRAFT)
  version             Int           @default(0)
  createdAt           DateTime @db.Timestamptz(3)  @default(now())
  updatedAt           DateTime @db.Timestamptz(3)  @updatedAt
  deletedAt           DateTime? @db.Timestamptz(3)
  platform            SourcePlatform @relation(fields: [platformId], references: [id])
  showtimes           Showtime[]
  zones               Zone[]
  requests            BookingRequest[]
  resaleListings      ResaleListing[]

  @@index([status, onSaleAt])
  @@map("event_listings")                            // CHECK (confirmed_count <= capacity)
}

model Showtime {
  id          String       @id @default(cuid())
  listingId   String
  startsAt    DateTime @db.Timestamptz(3)
  label       String?                                // "รอบ 1", "Day 2"
  listing     EventListing @relation(fields: [listingId], references: [id])
  preferences BookingPreference[]
  tickets     Ticket[]
  resaleListings ResaleListing[]

  @@index([listingId, startsAt])
  @@map("showtimes")
}

model Zone {
  id              String       @id @default(cuid())
  listingId       String
  name            String                             // "VIP", "Standing A"
  faceValueSatang Int
  platformFeeSatang Int        @default(0)           // ค่าธรรมเนียมแพลตฟอร์มต่อใบ (ประมาณการ)
  isSeated        Boolean      @default(true)
  sortOrder       Int          @default(0)
  listing         EventListing @relation(fields: [listingId], references: [id])
  preferences     BookingPreference[]

  @@unique([listingId, name])
  @@map("zones")
}

enum BookingRequestStatus {
  DRAFT
  QUOTE_PENDING
  QUOTED
  REJECTED
  PENDING_PAYMENT
  EXPIRED
  CONFIRMED
  CANCELLED
  ASSIGNED
  IN_PROGRESS
  NEEDS_CUSTOMER_DECISION
  RESULT_SUBMITTED
  SECURED
  FAILED
  DELIVERED
  DISPUTED
  COMPLETED
  REFUNDED
}

model BookingRequest {
  id                 String       @id @default(cuid())
  requestNo          String       @unique            // AG-YYMM-NNNNN
  userId             String
  category           ServiceCategory @default(EVENT_TICKET)
  listingId          String?
  customEventInfo    Json?                           // CUSTOM: { title, url, date, note }
  status             BookingRequestStatus @default(DRAFT)
  bookingMethod      String?                         // COMPANY_ACCOUNT | CUSTOMER_ACCOUNT | PHYSICAL
  deliveryMethod     String?
  maxTicketSatang    Int?                            // ยอดค่าบัตรสูงสุดจากทุกเงื่อนไข
  feePercent         Int?
  estFeeSatang       Int?                            // ค่าบริการคิดจากยอดสูงสุด
  quotedById         String?
  quoteNote          String?
  refundTo           String       @default("WALLET")  // WALLET | ORIGINAL (ส่วนต่าง/คืนเงิน)
  attendeeNames      String[]     @default([])
  queuePosition      Int?                            // ลำดับชำระก่อนได้ก่อน
  assignedAgentId    String?
  bookingAccountId   String?
  decisionDeadline   DateTime? @db.Timestamptz(3)
  securedAt          DateTime? @db.Timestamptz(3)
  deliveredAt        DateTime? @db.Timestamptz(3)
  completedAt        DateTime? @db.Timestamptz(3)
  version            Int          @default(0)
  createdAt          DateTime @db.Timestamptz(3)  @default(now())
  updatedAt          DateTime @db.Timestamptz(3)  @updatedAt
  user               User         @relation(fields: [userId], references: [id])
  listing            EventListing? @relation(fields: [listingId], references: [id])
  assignedAgent      AdminUser?   @relation("AssignedAgent", fields: [assignedAgentId], references: [id])
  bookingAccount     BookingAccount? @relation(fields: [bookingAccountId], references: [id])
  preferences        BookingPreference[]
  attempts           BookingAttempt[]
  credential         CustomerCredential?
  messages           RequestMessage[]
  orders             Order[]
  tickets            Ticket[]
  disputes           Dispute[]

  @@index([listingId, status])
  @@index([assignedAgentId, status])
  @@index([userId, createdAt])
  @@map("booking_requests")
}

model BookingPreference {
  id                String   @id @default(cuid())
  requestId         String
  rank              Int                              // 1–4
  showtimeId        String?
  zoneId            String?                          // null = โซนใดก็ได้ในช่วงราคา
  quantity          Int
  maxPricePerTicketSatang Int
  seatsTogether     Boolean  @default(true)
  allowPartial      Boolean  @default(false)
  minQuantity       Int?
  note              String?
  request           BookingRequest @relation(fields: [requestId], references: [id], onDelete: Cascade)
  showtime          Showtime? @relation(fields: [showtimeId], references: [id])
  zone              Zone?    @relation(fields: [zoneId], references: [id])

  @@unique([requestId, rank])
  @@map("booking_preferences")
}

model BookingAttempt {
  id                  String   @id @default(cuid())
  requestId           String
  agentId             String
  outcome             String                         // SECURED_RANK | ALTERNATIVE_OFFERED | FAILED
  matchedRank         Int?                           // 1–4 หรือ null (ALTERNATIVE)
  showtimeLabel       String?
  zoneLabel           String?
  seatsInfo           String?                        // แถว/ที่นั่ง
  quantity            Int?
  ticketPriceSatang   Int?                           // ต่อใบ จริง
  platformFeeSatang   Int?                           // รวม จริง
  platformOrderRef    String?
  evidenceKeys        String[] @default([])
  alternativeDetail   Json?                          // ทางเลือกที่เสนอลูกค้า
  customerDecision    String?                        // ACCEPTED | DECLINED | TIMEOUT
  reviewStatus        String   @default("PENDING")   // PENDING | APPROVED | RETURNED
  reviewedById        String?                        // ≠ agentId
  reviewNote          String?
  createdAt           DateTime @db.Timestamptz(3) @default(now())
  reviewedAt          DateTime? @db.Timestamptz(3)
  request             BookingRequest @relation(fields: [requestId], references: [id])

  @@index([requestId])
  @@map("booking_attempts")
}

model BookingAccount {
  id                String   @id @default(cuid())
  platformId        String
  label             String                           // ชื่อเรียกภายใน ห้ามใส่รหัสผ่าน
  loginEnc          String                           // เข้ารหัส (vault key)
  secretEnc         String
  ownerNote         String?
  maxRequestsPerOnSale Int   @default(1)
  isActive          Boolean  @default(true)
  platform          SourcePlatform @relation(fields: [platformId], references: [id])
  requests          BookingRequest[]

  @@map("booking_accounts")
}

model CustomerCredential {
  id            String   @id @default(cuid())
  requestId     String   @unique
  loginEnc      String                               // vault key แยกจาก FIELD_ENCRYPTION
  secretEnc     String
  revealFrom    DateTime @db.Timestamptz(3)
  revealUntil   DateTime @db.Timestamptz(3)
  purgeAt       DateTime @db.Timestamptz(3)
  purgedAt      DateTime? @db.Timestamptz(3)
  consentVersion String
  request       BookingRequest @relation(fields: [requestId], references: [id], onDelete: Cascade)

  @@map("customer_credentials")
}

model RequestMessage {
  id         String   @id @default(cuid())
  requestId  String
  senderType String                                  // USER | ADMIN | SYSTEM
  senderId   String?
  body       String
  attachmentKeys String[] @default([])
  createdAt  DateTime @db.Timestamptz(3) @default(now())
  request    BookingRequest @relation(fields: [requestId], references: [id], onDelete: Cascade)

  @@index([requestId, createdAt])
  @@map("request_messages")
}

model WaitlistEntry {
  id         String   @id @default(cuid())
  listingId  String
  userId     String
  notifiedAt DateTime? @db.Timestamptz(3)
  createdAt  DateTime @db.Timestamptz(3) @default(now())

  @@unique([listingId, userId])
  @@map("waitlist_entries")
}

// ───────────────────────────── Commerce ─────────────────────────────

enum OrderType {
  AGENT
  RENTAL
  RESALE
}
enum OrderStatus {
  PENDING_PAYMENT
  PAID
  FULFILLED
  EXPIRED
  CANCELLED
  REFUND_REQUESTED
  PARTIALLY_REFUNDED
  REFUNDED
}

model Order {
  id               String      @id @default(cuid())
  orderNo          String      @unique              // TN-YYMM-000123
  userId           String
  type             OrderType
  status           OrderStatus @default(PENDING_PAYMENT)
  subtotalSatang   Int
  feeSatang        Int         @default(0)
  discountSatang   Int         @default(0)
  depositSatang    Int         @default(0)          // rental deposit (refundable)
  shippingSatang   Int         @default(0)
  totalSatang      Int
  couponId         String?
  holdExpiresAt    DateTime @db.Timestamptz(3)
  paidAt           DateTime? @db.Timestamptz(3)
  idempotencyKey   String?
  taxInvoiceInfo   Json?
  statusBeforeRefund OrderStatus?                   // คืนสถานะเดิมเมื่อคำขอคืนเงินถูกปฏิเสธ
  purpose          String      @default("PRIMARY")  // AGENT_REQUEST | AGENT_TOPUP | RENTAL | RENTAL_EXTENSION | RENTAL_DAMAGE | RESALE
  bookingRequestId String?
  rentalBookingId  String?                           // สำหรับ order เสริมของการเช่า (ต่อเวลา/ค่าเสียหาย)
  walletUsedSatang Int         @default(0)
  version          Int         @default(0)
  createdAt        DateTime @db.Timestamptz(3)    @default(now())
  updatedAt        DateTime @db.Timestamptz(3)    @updatedAt
  user             User        @relation(fields: [userId], references: [id])
  items            OrderItem[]
  payments         Payment[]
  coupon           Coupon?     @relation(fields: [couponId], references: [id])
  rentalBooking    RentalBooking? @relation("RentalPrimaryOrder")
  extraForRental   RentalBooking? @relation("RentalExtraOrders", fields: [rentalBookingId], references: [id])
  resaleListing    ResaleListing? @relation("ResaleOrder")
  bookingRequest   BookingRequest? @relation(fields: [bookingRequestId], references: [id])

  @@unique([userId, idempotencyKey])
  @@index([status, holdExpiresAt])
  @@index([userId, createdAt])
  @@map("orders")
}

model OrderItem {
  id              String   @id @default(cuid())
  orderId         String
  kind            String                            // AGENT_TICKET_BUDGET | AGENT_FEE | RENTAL | RENTAL_ADDON | RESALE_TICKET
  rentalProductId String?
  accessoryId     String?
  resaleListingId String?
  description     String
  quantity        Int      @default(1)
  unitPriceSatang Int
  feeSatang       Int      @default(0)
  totalSatang     Int
  order           Order    @relation(fields: [orderId], references: [id])

  @@map("order_items")
}

enum CouponType {
  PERCENT
  FIXED
}

model Coupon {
  id               String     @id @default(cuid())
  code             String     @unique
  type             CouponType
  value            Int                               // percent (1-100) or satang
  maxDiscountSatang Int?
  minSpendSatang   Int        @default(0)
  appliesTo        OrderType[]
  listingIds       String[]   @default([])
  totalLimit       Int?
  perUserLimit     Int        @default(1)
  usedCount        Int        @default(0)
  startsAt         DateTime @db.Timestamptz(3)
  endsAt           DateTime @db.Timestamptz(3)
  isActive         Boolean    @default(true)
  isPublic         Boolean    @default(false)
  createdAt        DateTime @db.Timestamptz(3)   @default(now())
  orders           Order[]
  redemptions      CouponRedemption[]
  collectedBy      UserCoupon[]

  @@map("coupons")
}

model CouponRedemption {
  id        String   @id @default(cuid())
  couponId  String
  userId    String
  orderId   String   @unique
  createdAt DateTime @db.Timestamptz(3) @default(now())
  coupon    Coupon   @relation(fields: [couponId], references: [id])
  user      User     @relation(fields: [userId], references: [id])

  @@index([couponId, userId])
  @@map("coupon_redemptions")
}

// ───────────────────────────── Payments ─────────────────────────────

enum PaymentStatus {
  PENDING
  REQUIRES_ACTION
  SUCCEEDED
  FAILED
  EXPIRED
}

model Payment {
  id               String        @id @default(cuid())
  orderId          String
  provider         String
  method           String
  providerChargeId String?       @unique
  amountSatang     Int
  status           PaymentStatus @default(PENDING)
  failureCode      String?
  paidAt           DateTime? @db.Timestamptz(3)
  createdAt        DateTime @db.Timestamptz(3)      @default(now())
  updatedAt        DateTime @db.Timestamptz(3)      @updatedAt
  order            Order         @relation(fields: [orderId], references: [id])
  refunds          Refund[]

  @@index([orderId])
  @@map("payments")
}

model PaymentEvent {
  id              String   @id @default(cuid())
  provider        String
  providerEventId String
  type            String
  payload         Json
  signatureValid  Boolean
  processedAt     DateTime? @db.Timestamptz(3)
  error           String?
  receivedAt      DateTime @db.Timestamptz(3) @default(now())

  @@unique([provider, providerEventId])
  @@map("payment_events")
}

enum RefundStatus {
  REQUESTED
  APPROVED
  REJECTED
  PROCESSING
  SUCCEEDED
  FAILED
}

model Refund {
  id               String       @id @default(cuid())
  paymentId        String
  amountSatang     Int
  reason           String
  status           RefundStatus @default(REQUESTED)
  requestedByType  String                             // USER | ADMIN | SYSTEM
  requestedById    String?
  makerAdminId     String?                            // admin ที่ตรวจ/สร้างคำขอ (maker); SYSTEM เมื่อ event ยกเลิก
  approvedById     String?                            // checker: ต้อง ≠ makerAdminId
  providerRefundId String?
  toWallet         Boolean      @default(false)       // คืนเข้า wallet แทนช่องทางเดิม
  createdAt        DateTime @db.Timestamptz(3)     @default(now())
  updatedAt        DateTime @db.Timestamptz(3)     @updatedAt
  payment          Payment      @relation(fields: [paymentId], references: [id])

  @@index([status])
  @@map("refunds")
}

// ───────────────────────────── Tickets (บัตรที่ได้จากการกดแทน) ─────────────────────────────

enum TicketStatus {
  HELD_BY_COMPANY
  DELIVERED
  LISTED_FOR_RESALE
  TRANSFERRED_OUT
  CANCELLED
}

model Ticket {
  id              String       @id @default(cuid())
  requestId       String
  showtimeId      String?
  ownerId         String
  zoneLabel       String
  seatLabel       String?
  faceValueSatang Int
  platformOrderRef String?
  deliveryMethod  String
  deliveryRef     String?                            // tracking / หลักฐานการโอน
  fileKey         String?                            // e-ticket (private bucket)
  status          TicketStatus @default(HELD_BY_COMPANY)
  deliveredAt     DateTime? @db.Timestamptz(3)
  createdAt       DateTime @db.Timestamptz(3)     @default(now())
  request         BookingRequest @relation(fields: [requestId], references: [id])
  showtime        Showtime?    @relation(fields: [showtimeId], references: [id])
  owner           User         @relation("TicketOwner", fields: [ownerId], references: [id])
  resaleListings  ResaleListing[]

  @@index([ownerId])
  @@map("tickets")
}

// ───────────────────────────── Rental ─────────────────────────────

model Branch {
  id        String @id @default(cuid())
  name      String
  address   String
  openHours Json
  units     RentalUnit[]
  bookings  RentalBooking[]

  @@map("branches")
}

model RentalProduct {
  id             String   @id @default(cuid())
  slug           String   @unique
  name           String
  brand          String
  type           String                              // CAMERA | LENS | PHONE | ACCESSORY_KIT
  specs          Json
  imageKeys      String[] @default([])
  pricing        Json                                // [{ days:1, priceSatang }, { days:3, ... }, { days:7, ... }]
  extraDaySatang Int
  depositSatang  Int
  replacementValueSatang Int
  isActive       Boolean  @default(true)
  createdAt      DateTime @db.Timestamptz(3) @default(now())
  updatedAt      DateTime @db.Timestamptz(3) @updatedAt
  deletedAt      DateTime? @db.Timestamptz(3)
  units          RentalUnit[]
  compatibleAccessories Accessory[]

  @@map("rental_products")
}

enum UnitStatus {
  AVAILABLE
  MAINTENANCE
  RETIRED
}

model RentalUnit {
  id         String     @id @default(cuid())
  productId  String
  branchId   String
  serialNo   String     @unique
  condition  String                                  // A | B | C + notes
  status     UnitStatus @default(AVAILABLE)
  notes      String?
  product    RentalProduct @relation(fields: [productId], references: [id])
  branch     Branch     @relation(fields: [branchId], references: [id])
  bookings   RentalBooking[]

  @@map("rental_units")
}

model Accessory {
  id           String   @id @default(cuid())
  name         String
  pricePerDaySatang Int
  stock        Int
  products     RentalProduct[]

  @@map("accessories")
}

enum RentalStatus {
  PENDING_PAYMENT
  CONFIRMED
  READY_FOR_PICKUP
  ACTIVE
  OVERDUE
  RETURNED
  INSPECTED
  DAMAGE_CLAIM
  COMPLETED
  CANCELLED
  EXPIRED
}

model RentalBooking {
  id              String       @id @default(cuid())
  bookingNo       String       @unique
  orderId         String       @unique
  userId          String
  unitId          String
  branchId        String
  depositRefundTo String       @default("WALLET")   // WALLET | ORIGINAL
  startAt         DateTime @db.Timestamptz(3)                           // pickup
  endAt           DateTime @db.Timestamptz(3)                           // return due
  bufferEndAt     DateTime @db.Timestamptz(3)                           // endAt + buffer
  deliveryMethod  String                             // PICKUP | MESSENGER
  addressId       String?
  addons          Json                               // [{accessoryId, qty}]
  status          RentalStatus @default(PENDING_PAYMENT)
  pickedUpAt      DateTime? @db.Timestamptz(3)
  returnedAt      DateTime? @db.Timestamptz(3)
  lateFeeSatang   Int          @default(0)
  damageFeeSatang Int          @default(0)
  depositRefundSatang Int?
  version         Int          @default(0)
  createdAt       DateTime @db.Timestamptz(3)     @default(now())
  updatedAt       DateTime @db.Timestamptz(3)     @updatedAt
  order           Order        @relation("RentalPrimaryOrder", fields: [orderId], references: [id])
  extraOrders     Order[]      @relation("RentalExtraOrders")
  disputes        Dispute[]
  user            User         @relation(fields: [userId], references: [id])
  branch          Branch       @relation(fields: [branchId], references: [id])
  unit            RentalUnit   @relation(fields: [unitId], references: [id])
  inspections     Inspection[]

  @@index([unitId, startAt])
  @@map("rental_bookings")
  // EXCLUDE USING gist (unit_id WITH =, tstzrange(start_at, buffer_end_at) WITH &&) WHERE active
}

model Inspection {
  id         String   @id @default(cuid())
  bookingId  String
  phase      String                                  // HANDOVER | RETURN
  checklist  Json                                    // [{item, ok, note}]
  photoKeys  String[]
  adminId    String
  createdAt  DateTime @db.Timestamptz(3) @default(now())
  booking    RentalBooking @relation(fields: [bookingId], references: [id])

  @@map("inspections")
}

// ───────────────────────────── Resale ─────────────────────────────

enum ResaleSource {
  VIA_TRION
  EXTERNAL
}
enum ResaleStatus {
  DRAFT
  PENDING_REVIEW
  LISTED
  REJECTED
  RESERVED
  SOLD
  DELIVERED
  COMPLETED
  DISPUTED
  CANCELLED
  EXPIRED
  REFUNDED
}

model ResaleListing {
  id               String       @id @default(cuid())
  sellerId         String
  listingId        String                            // EventListing
  showtimeId       String                            // บังคับ: ใช้คำนวณเวลาปิดรับ/auto-complete
  source           ResaleSource
  ticketId         String?                           // VIA_TRION only
  sectionLabel     String
  rowLabel         String?
  seatLabel        String?
  quantity         Int          @default(1)          // ขายเป็นชุด (เช่น คู่) ต้องซื้อพร้อมกัน
  faceValueSatang  Int
  askPriceSatang   Int
  sellerFeeSatang  Int
  buyerFeeSatang   Int
  payoutSatang     Int                               // askPrice - sellerFee
  purchasedFrom    String?                           // EXTERNAL: แพลตฟอร์มต้นทาง
  status           ResaleStatus @default(DRAFT)
  rejectReason     String?
  cancelledBy      String?                           // SELLER | ADMIN | SYSTEM
  reviewedById     String?
  reviewedAt       DateTime? @db.Timestamptz(3)
  buyerId          String?
  orderId          String?      @unique
  deliverBy        DateTime? @db.Timestamptz(3)
  deliveredAt      DateTime? @db.Timestamptz(3)
  buyerConfirmedAt DateTime? @db.Timestamptz(3)
  completedAt      DateTime? @db.Timestamptz(3)
  version          Int          @default(0)
  createdAt        DateTime @db.Timestamptz(3)     @default(now())
  updatedAt        DateTime @db.Timestamptz(3)     @updatedAt
  seller           User         @relation("Seller", fields: [sellerId], references: [id])
  eventListing     EventListing @relation(fields: [listingId], references: [id])
  showtime         Showtime     @relation(fields: [showtimeId], references: [id])
  ticket           Ticket?      @relation(fields: [ticketId], references: [id])
  order            Order?       @relation("ResaleOrder", fields: [orderId], references: [id])
  evidence         ResaleEvidence[]
  dispute          Dispute?

  @@index([listingId, status])
  @@index([status, createdAt])
  @@map("resale_listings")
  // partial unique: (ticket_id) WHERE status IN (PENDING_REVIEW, LISTED, RESERVED, SOLD, DELIVERED, DISPUTED)
}

model ResaleEvidence {
  id        String   @id @default(cuid())
  listingId String
  kind      String                                   // PURCHASE_PROOF | TICKET_IMAGE | DELIVERY_PROOF
  fileKey   String
  uploadedBy String                                  // SELLER | BUYER | ADMIN
  createdAt DateTime @db.Timestamptz(3) @default(now())
  listing   ResaleListing @relation(fields: [listingId], references: [id])

  @@map("resale_evidence")
}

enum DisputeStatus {
  OPEN
  UNDER_REVIEW
  RESOLVED_BUYER
  RESOLVED_SELLER
  CLOSED
}

model Dispute {
  id          String        @id @default(cuid())
  listingId   String?       @unique
  rentalBookingId String?
  bookingRequestId String?
  openedById  String
  reason      String
  details     String
  status      DisputeStatus @default(OPEN)
  resolution  String?
  resolvedById String?
  createdAt   DateTime @db.Timestamptz(3)      @default(now())
  resolvedAt  DateTime? @db.Timestamptz(3)
  listing     ResaleListing? @relation(fields: [listingId], references: [id])
  rentalBooking RentalBooking? @relation(fields: [rentalBookingId], references: [id])
  bookingRequest BookingRequest? @relation(fields: [bookingRequestId], references: [id])

  @@map("disputes")
}

// ───────────────────────────── Ledger / Wallet / Payout ─────────────────────────────

enum LedgerAccountType {
  USER_AVAILABLE      // ถอนได้
  USER_PENDING        // รอปลด escrow
  USER_DEPOSIT_HELD   // มัดจำเช่า
  ESCROW              // เงินผู้ซื้อ resale ที่ถืออยู่
  GATEWAY_CLEARING    // เงินที่ gateway ยังไม่ settle
  PLATFORM_REVENUE    // รายได้ขายบัตร/ค่าเช่า
  PLATFORM_FEE        // ค่าธรรมเนียม resale/service
  PAYOUT_CLEARING     // อนุมัติถอนแล้ว รอโอน
  REFUND_CLEARING
  PLATFORM_BANK       // เงินสดในบัญชีธนาคารบริษัท
  AGENT_TICKET_COST   // ค่าบัตรที่ทีมงานจ่ายแพลตฟอร์มแล้ว รอเบิกจาก escrow
}
enum EntryDirection {
  DEBIT
  CREDIT
}

model LedgerAccount {
  id          String            @id @default(cuid())
  type        LedgerAccountType
  ownerKey    String                               // "PLATFORM" หรือ userId (ไม่ใช้ null เพื่อให้ unique ทำงาน)
  userId      String?
  balanceSatang BigInt          @default(0)          // cached, sign ตาม §6; verified by ledger-integrity job
  version     Int               @default(0)
  entries     LedgerEntry[]

  @@unique([type, ownerKey])
  @@map("ledger_accounts")
}

model LedgerTransaction {
  id           String        @id @default(cuid())
  kind         String                                // ORDER_PAID | RESALE_RELEASE | DEPOSIT_HOLD | DEPOSIT_RELEASE | REFUND | PAYOUT | ADJUSTMENT
  referenceType String
  referenceId  String
  idempotencyKey String      @unique
  memo         String?
  createdAt    DateTime @db.Timestamptz(3)      @default(now())
  entries      LedgerEntry[]

  @@index([referenceType, referenceId])
  @@map("ledger_transactions")
}

model LedgerEntry {
  id            String         @id @default(cuid())
  transactionId String
  accountId     String
  direction     EntryDirection
  amountSatang  BigInt                               // > 0 เสมอ
  createdAt     DateTime @db.Timestamptz(3)       @default(now())
  transaction   LedgerTransaction @relation(fields: [transactionId], references: [id])
  account       LedgerAccount  @relation(fields: [accountId], references: [id])

  @@index([accountId, createdAt])
  @@map("ledger_entries")
}

model BankAccount {
  id               String   @id @default(cuid())
  userId           String
  bankCode         String                            // KBANK, SCB, BBL, KTB, BAY, TTB, GSB, ...
  accountName      String
  accountNumberEnc String
  accountLast4     String
  isDefault        Boolean  @default(false)
  verifiedAt       DateTime? @db.Timestamptz(3)                         // ชื่อตรง KYC
  createdAt        DateTime @db.Timestamptz(3) @default(now())
  user             User     @relation(fields: [userId], references: [id])
  payouts          PayoutRequest[]

  @@map("bank_accounts")
}

enum PayoutStatus {
  REQUESTED
  APPROVED
  PROCESSING
  PAID
  REJECTED
  FAILED
}

model PayoutRequest {
  id            String       @id @default(cuid())
  payoutNo      String       @unique
  userId        String
  bankAccountId String
  amountSatang  Int
  feeSatang     Int          @default(0)
  status        PayoutStatus @default(REQUESTED)
  batchId       String?
  approvedById  String?
  paidById      String?                              // ≠ approvedById
  slipKey       String?
  failureReason String?
  idempotencyKey String      @unique
  createdAt     DateTime @db.Timestamptz(3)     @default(now())
  updatedAt     DateTime @db.Timestamptz(3)     @updatedAt
  user          User         @relation(fields: [userId], references: [id])
  bankAccount   BankAccount  @relation(fields: [bankAccountId], references: [id])
  batch         PayoutBatch? @relation(fields: [batchId], references: [id])

  @@index([status])
  @@map("payout_requests")
}

model PayoutBatch {
  id          String   @id @default(cuid())
  createdById String
  exportedAt  DateTime? @db.Timestamptz(3)
  createdAt   DateTime @db.Timestamptz(3) @default(now())
  requests    PayoutRequest[]

  @@map("payout_batches")
}

// ───────────────────────────── Platform ─────────────────────────────

model Notification {
  id        String   @id @default(cuid())
  userId    String
  type      String                                   // template key e.g. order.paid
  title     String
  body      String
  link      String?
  data      Json?
  readAt    DateTime? @db.Timestamptz(3)
  createdAt DateTime @db.Timestamptz(3) @default(now())
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, readAt])
  @@map("notifications")
}

model NotificationPreference {
  id       String  @id @default(cuid())
  userId   String
  category String                                    // TRANSACTIONAL | REMINDER | MARKETING
  channel  String                                    // EMAIL | LINE | PUSH
  enabled  Boolean
  user     User    @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, category, channel])
  @@map("notification_preferences")
}

model NotificationDelivery {
  id             String   @id @default(cuid())
  notificationId String?
  userId         String
  channel        String
  templateKey    String
  status         String                              // QUEUED | SENT | FAILED
  providerMsgId  String?
  error          String?
  createdAt      DateTime @db.Timestamptz(3) @default(now())

  @@index([userId, createdAt])
  @@map("notification_deliveries")
}

model PushSubscription {
  id        String   @id @default(cuid())
  userId    String
  endpoint  String   @unique
  p256dh    String
  auth      String
  createdAt DateTime @db.Timestamptz(3) @default(now())
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("push_subscriptions")
}

model WishlistItem {
  id         String   @id @default(cuid())
  userId     String
  targetType String                                  // EVENT | RENTAL_PRODUCT
  targetId   String
  createdAt  DateTime @db.Timestamptz(3) @default(now())
  user       User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, targetType, targetId])
  @@map("wishlist_items")
}

model Banner {
  id        String   @id @default(cuid())
  title     String
  imageKey  String
  imageMobileKey String?
  linkUrl   String?
  placement String                                   // HOME_HERO | HOME_STRIP | RENTAL_TOP
  sortOrder Int      @default(0)
  startsAt  DateTime @db.Timestamptz(3)
  endsAt    DateTime @db.Timestamptz(3)
  isActive  Boolean  @default(true)
  createdAt DateTime @db.Timestamptz(3) @default(now())
  deletedAt DateTime? @db.Timestamptz(3)

  @@map("banners")
}

model ContentPage {
  id        String   @id @default(cuid())
  kind      String   @default("PAGE")                 // PAGE | LEGAL | CAMPAIGN
  slug      String
  locale    String   @default("th")
  title     String
  body      String                                   // markdown
  version   String
  publishedAt DateTime? @db.Timestamptz(3)
  createdAt DateTime @db.Timestamptz(3) @default(now())

  @@unique([slug, locale, version])
  @@map("content_pages")
}

model UserCoupon {
  id          String   @id @default(cuid())
  userId      String
  couponId    String
  collectedAt DateTime @db.Timestamptz(3) @default(now())
  user        User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  coupon      Coupon   @relation(fields: [couponId], references: [id])

  @@unique([userId, couponId])
  @@map("user_coupons")
}

model SavedPaymentMethod {
  id            String   @id @default(cuid())
  userId        String
  provider      String
  providerToken String                               // customer/card token ของ gateway
  brand         String
  last4         String
  expMonth      Int
  expYear       Int
  isDefault     Boolean  @default(false)
  createdAt     DateTime @db.Timestamptz(3) @default(now())
  user          User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("saved_payment_methods")
}

model Promotion {
  id        String   @id @default(cuid())
  title     String
  body      String
  imageKey  String?
  couponId  String?
  linkUrl   String?
  startsAt  DateTime @db.Timestamptz(3)
  endsAt    DateTime @db.Timestamptz(3)
  isActive  Boolean  @default(true)
  sortOrder Int      @default(0)

  @@map("promotions")
}

model FaqArticle {
  id        String   @id @default(cuid())
  category  String
  slug      String
  locale    String   @default("th")
  title     String
  body      String                                   // markdown
  sortOrder Int      @default(0)
  isPublished Boolean @default(true)
  updatedAt DateTime @db.Timestamptz(3) @updatedAt

  @@unique([slug, locale])
  @@map("faq_articles")
}

model NotificationTemplate {
  key         String   @id                           // e.g. order.paid
  category    String                                 // TRANSACTIONAL | REMINDER | MARKETING
  content     Json                                   // { th: {title, body, emailHtml, lineFlex}, en: {...} }
  updatedById String?
  updatedAt   DateTime @db.Timestamptz(3) @updatedAt

  @@map("notification_templates")
}

model WalletAdjustment {
  id           String   @id @default(cuid())
  userId       String
  amountSatang Int                                   // + เพิ่ม / - ลด
  reason       String
  status       String   @default("REQUESTED")        // REQUESTED | APPROVED | REJECTED
  makerAdminId String
  checkerAdminId String?                             // ≠ makerAdminId
  ledgerTxId   String?
  createdAt    DateTime @db.Timestamptz(3) @default(now())
  decidedAt    DateTime? @db.Timestamptz(3)

  @@map("wallet_adjustments")
}

model SettlementImport {
  id         String   @id @default(cuid())
  provider   String
  fileKey    String
  periodDate DateTime @db.Timestamptz(3)
  importedById String
  createdAt  DateTime @db.Timestamptz(3) @default(now())
  lines      SettlementLine[]

  @@map("settlement_imports")
}

model SettlementLine {
  id               String   @id @default(cuid())
  importId         String
  providerChargeId String?
  providerRefundId String?
  grossSatang      Int
  feeSatang        Int
  netSatang        Int
  matchStatus      String                            // MATCHED | MISSING_IN_LEDGER | AMOUNT_MISMATCH | MISSING_IN_GATEWAY
  paymentId        String?
  note             String?
  import           SettlementImport @relation(fields: [importId], references: [id])

  @@index([providerChargeId])
  @@map("settlement_lines")
}

model ProcessedEvent {
  consumer    String
  eventId     String
  processedAt DateTime @db.Timestamptz(3) @default(now())

  @@id([consumer, eventId])
  @@map("processed_events")                          // idempotency ของ outbox consumers
}

model IdempotencyRecord {
  key          String   @id                          // `${userId}:${route}:${header}`
  requestHash  String
  responseCode Int
  responseBody Json
  expiresAt    DateTime @db.Timestamptz(3)
  createdAt    DateTime @db.Timestamptz(3) @default(now())

  @@map("idempotency_records")
}

model OutboxEvent {
  id          String   @id @default(cuid())
  type        String
  aggregateId String
  payload     Json
  publishedAt DateTime? @db.Timestamptz(3)
  attempts    Int      @default(0)
  createdAt   DateTime @db.Timestamptz(3) @default(now())

  @@index([publishedAt, createdAt])
  @@map("outbox_events")
}
```

## 4. Constraint ที่ต้องเขียนใน migration SQL

```sql
-- 1) รับคำขอไม่เกิน capacity ของงาน (ด่านสุดท้ายกันรับงานเกินกำลังทีม)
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

-- 6) Audit log append-only (ใช้ trigger เพื่อให้ได้ผลไม่ว่า DB user จะเป็นใคร)
CREATE FUNCTION forbid_audit_mutation() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'audit_logs is append-only'; END; $$ LANGUAGE plpgsql;
CREATE TRIGGER audit_logs_no_update BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION forbid_audit_mutation();

-- 7) ค้นหาภาษาไทยแบบ fallback (เมื่อ Meilisearch ล่ม)
CREATE INDEX event_listings_title_trgm ON event_listings USING gin (title gin_trgm_ops);

-- 8) บัญชีบริษัท 1 บัญชีถูกใช้กับคำขอที่ active ได้ไม่เกินที่กำหนด → ตรวจใน service (SELECT … FOR UPDATE บน booking_accounts)
```

หมายเหตุ: กรณี `COMPLETED` ของ rental ถูกตัดออกจาก exclusion เพราะหลังคืนและตรวจแล้ว `bufferEndAt` จะถูกปรับให้เท่ากับเวลาจริงที่พร้อมให้เช่าต่อ

## 5. เลขที่เอกสาร

| เอกสาร | รูปแบบ | ตัวอย่าง |
| --- | --- | --- |
| Order | `TN-YYMM-NNNNNN` | TN-2610-000123 |
| Booking request | `AG-YYMM-NNNNN` | AG-2610-00017 |
| Rental booking | `RT-YYMM-NNNNN` | RT-2610-00042 |
| Payout | `PO-YYMMDD-NNNN` | PO-261005-0007 |

เลขรัน (Order, Booking request, Rental, Payout) ใช้ PostgreSQL sequence แยกต่อประเภท (ไม่ใช้ `COUNT(*)+1`)

## 6. Ledger sign convention

| กลุ่มบัญชี | ประเภท | ยอด (`balanceSatang`) | ห้ามติดลบ |
| --- | --- | --- | --- |
| สินทรัพย์ | `GATEWAY_CLEARING`, `PLATFORM_BANK`, `AGENT_TICKET_COST` | DR − CR | – |
| หนี้สินต่อผู้ใช้ | `USER_AVAILABLE`, `USER_PENDING`, `USER_DEPOSIT_HELD`, `ESCROW`, `PAYOUT_CLEARING`, `REFUND_CLEARING` | CR − DR | ✓ |
| รายได้ | `PLATFORM_REVENUE`, `PLATFORM_FEE` | CR − DR | – |
