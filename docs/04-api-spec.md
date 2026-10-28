# 04 — API Specification

Base URL: `https://api.trionnext.com/v1` · Admin: `https://api.trionnext.com/v1/admin` · OpenAPI: `/v1/docs`
รูปแบบ: JSON, `camelCase`, เงินเป็น satang (`int`), เวลาเป็น ISO-8601 UTC

## 1. Conventions

### Auth
- Customer: `Authorization: Bearer <accessToken>` (15 นาที) + refresh ผ่าน httpOnly cookie `tn_rt` → `POST /auth/refresh`
- Admin: token แยก audience `admin`, ต้องผ่าน TOTP ทุก login
- Guard ตามระดับ: `Public`, `Auth`, `PhoneVerified`, `KycApproved`, `AdminRole(...roles)`

### Headers
| Header | ใช้เมื่อ |
| --- | --- |
| `Idempotency-Key` (UUID) | **บังคับ** สำหรับ endpoint ที่ติด 🔁 ด้านล่าง |
| `X-Turnstile-Token` | register, login (เมื่อพยายามผิดหลายครั้ง), สร้างคำขอกดแทน, สร้าง order |
| `Accept-Language` | `th` (default) / `en` |
| `X-Request-Id` | ส่งกลับทุก response เพื่อ trace |

### Pagination
Cursor-based: `?limit=20&cursor=<opaque>` → `{ "data": [...], "nextCursor": "..." | null }`

### Errors
```json
{
  "error": {
    "code": "LISTING_FULL",
    "message": "งานนี้รับฝากกดเต็มแล้ว",
    "details": { "waitlistAvailable": true },
    "requestId": "req_01H..."
  }
}
```
| HTTP | ตัวอย่าง code |
| --- | --- |
| 400 | `VALIDATION_FAILED`, `COUPON_INVALID`, `PRICE_ABOVE_CAP`, `PRICE_BELOW_MIN`, `PREFERENCE_INVALID` |
| 401 | `UNAUTHENTICATED`, `TOKEN_EXPIRED` |
| 403 | `FORBIDDEN`, `PHONE_NOT_VERIFIED`, `KYC_REQUIRED`, `REQUESTS_CLOSED`, `REQUESTS_NOT_OPEN` (งานประกาศล่วงหน้า ยังไม่เปิดรับ), `CREDENTIAL_WINDOW_CLOSED` |
| 404 | `NOT_FOUND` |
| 409 | `LISTING_FULL`, `REQUEST_LIMIT_REACHED`, `UNIT_NOT_AVAILABLE`, `LISTING_NOT_AVAILABLE`, `INVALID_STATE_TRANSITION`, `IDEMPOTENCY_CONFLICT` |
| 410 | `HOLD_EXPIRED` |
| 422 | `PAYMENT_DECLINED`, `INSUFFICIENT_BALANCE` |
| 429 | `RATE_LIMITED` (มี `Retry-After`) |

### Idempotency
- เก็บ `(userId, route, Idempotency-Key)` → response 24 ชม.
- คีย์เดิม + body เดิม → ส่ง response เดิม; คีย์เดิม + body ต่าง → `409 IDEMPOTENCY_CONFLICT`

---

## 2. Customer API

### Auth & Account
| Method | Path | Guard | หมายเหตุ |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | email, password, displayName, consents[] |
| POST | `/auth/login` | Public | email + password |
| POST | `/auth/oauth/:provider/start` | Public (เรียกจาก server ของเว็บ) | body `{redirectUri}` → `{url, state, nonce, codeVerifier}` (PKCE S256); เว็บเก็บ state/nonce/verifier ใน cookie httpOnly แล้ว redirect ไป provider — ทำแล้ว: `google` |
| POST | `/auth/oauth/:provider/callback` | Public (เรียกจาก server ของเว็บ) | provider redirect กลับมาที่เว็บ `/auth/callback/[provider]` → เว็บตรวจ state แล้วส่ง `{code, codeVerifier, nonce, redirectUri}` มาแลก; สร้างบัญชีใหม่ / login บัญชีที่ผูกแล้ว; อีเมลที่มีบัญชีอยู่แล้ว → `ACCOUNT_LINK_REQUIRED` (ไม่ผูกอัตโนมัติ ตาม 06 §3) |
| POST | `/auth/refresh` | cookie | rotate refresh token; reuse → revoke ทั้ง family |
| POST | `/auth/logout` | Auth | |
| POST | `/auth/forgot-password` / `/auth/reset-password` | Public | ตอบ 200 เสมอ (ไม่บอกว่ามีอีเมลไหม) |
| POST | `/auth/verify-email` | Public | token |
| POST | `/me/phone/otp` → `/me/phone/verify` | Auth | rate limit 5 ครั้ง/ชม. |
| GET/PATCH | `/me` | Auth | profile |
| GET/POST/PATCH/DELETE | `/me/addresses[/:id]` | Auth | |
| GET/DELETE | `/me/payment-methods[/:id]` | Auth | token จาก gateway |
| GET/POST/DELETE | `/me/auth-accounts[/:provider]` | Auth | link/unlink (ต้องเหลือวิธี login ≥ 1) |
| GET/DELETE | `/me/sessions[/:id]` | Auth | |
| POST | `/me/password` | Auth | |
| POST | `/me/kyc` | Auth | multipart: idCard, selfie + ข้อมูล → PENDING |
| GET | `/me/kyc` | Auth | สถานะ |
| GET/PUT | `/me/notification-preferences` | Auth | |
| POST | `/me/push-subscriptions` | Auth | |
| GET/PATCH | `/me/notifications`, `/me/notifications/:id/read`, `/me/notifications/read-all` | Auth | |
| GET/POST/DELETE | `/me/wishlist` | Auth | |
| GET | `/me/coupons` | Auth | |
| POST | `/me/privacy/export` | Auth | สร้างไฟล์ส่งทางอีเมล (async) |
| POST | `/me/privacy/delete-request` | Auth | ตรวจว่าไม่มี order/rental/payout ค้าง |
| POST | `/me/consents` | Auth | |

### Catalog & Search
| Method | Path | Guard | หมายเหตุ |
| --- | --- | --- | --- |
| GET | `/home` | Public | รวม banners, openForRequests, upcomingOnSale, resaleHighlights, featuredRentals, promotions (cache 60s) |
| GET | `/events` | Public | EventListing ที่เปิดแสดง (`COMING_SOON`, `OPEN`, `FULL`, `CLOSED`); filter: eventType, province, onSaleFrom/To, showFrom/To, priceMin/Max, status (`open` รวมใกล้เต็ม · `nearly_full` · `coming_soon` · `full` · `closed`), sort |
| GET | `/events/:slug` | Public | รายละเอียด + showtimes + zones (ราคาหน้าบัตร) + platform + วิธีกด/ส่งมอบ + ค่าบริการ % + `remainingCapacity` |
| GET | `/branches` | Public | สาขารับ-คืนอุปกรณ์เช่า |
| GET | `/promotions` | Public | |
| POST | `/contact` | Public + Turnstile | ฟอร์มติดต่อ |
| GET | `/rentals/products` | Public | filter: type, brand, priceMin/Max, availableFrom/To |
| GET | `/rentals/products/:slug` | Public | |
| GET | `/rentals/products/:slug/availability?from=&to=` | Public | ปฏิทินวันว่างรายวัน |
| GET | `/rentals/products/:slug/quote?from=&to=&addons=&deliveryMethod=` | Public | สรุปค่าเช่า/ค่าส่ง/มัดจำก่อนจอง |
| GET | `/resale/listings` | Public | filter: listingId, showtimeId, section, priceMin/Max, sort |
| GET | `/resale/listings/:id` | Public | |
| GET | `/search?q=&type=&...` | Public | Meilisearch multi-index |
| GET | `/search/suggest?q=` | Public | autocomplete |
| GET | `/content/banners?placement=`, `/content/pages/:slug`, `/content/faq` | Public | |

### Booking Agent (คำขอกดบัตรแทน)
| Method | Path | Guard | หมายเหตุ |
| --- | --- | --- | --- |
| POST | `/agent/quote` | Public | `{ listingId, preferences[], bookingMethod }` → `{ maxTicketSatang, estFeeSatang, totalSatang, breakdown[] }` (ใช้แสดงยอดก่อนสร้าง) |
| POST | `/agent/requests` 🔁 | PhoneVerified + Turnstile | Curated: `{ listingId, preferences[1..4], bookingMethod, deliveryMethod, attendeeNames?, addressId?, refundTo }` → request PENDING_PAYMENT + Order (`purpose = AGENT_REQUEST`); ตรวจ capacity (lock listing row) |
| POST | `/agent/requests/custom` 🔁 | PhoneVerified + Turnstile | `{ title, url, onSaleAt?, details, preferences[] }` → QUOTE_PENDING (ยังไม่เก็บเงิน) |
| POST | `/agent/requests/:id/accept-quote` 🔁 | owner | QUOTED → PENDING_PAYMENT + Order |
| PUT | `/agent/requests/:id/credential` | owner | `{ login, secret, consentVersion }` → เก็บใน Vault (เขียนได้อย่างเดียว อ่านกลับไม่ได้) |
| DELETE | `/agent/requests/:id/credential` | owner | ลบทันที |
| GET | `/me/requests`, `/me/requests/:requestNo` | owner | รายการ: `showAt` (วันแสดง: รอบของบัตรที่ได้ → รอบแรกสุดในเงื่อนไข → รอบแรกของงาน), `listing.artist` · รายละเอียด: timeline, ผลการกด, หลักฐาน (signed URL), ยอดคืน |
| GET/POST | `/me/requests/:requestNo/messages` | owner | แชตกับทีมงาน (ส่ง OTP ของแพลตฟอร์ม, แนบรูป) |
| POST | `/me/requests/:requestNo/cancel` 🔁 | owner | ก่อน `requestCloseAt` เท่านั้น → คืนเต็มรวมค่าบริการ |
| POST | `/me/requests/:requestNo/confirm-received` | owner | DELIVERED → COMPLETED |
| POST | `/me/requests/:requestNo/dispute` 🔁 | owner | เปิด dispute + หลักฐาน |
| POST | `/events/:slug/waitlist` / DELETE | Auth | |

### Cart & Checkout
| Method | Path | Guard | หมายเหตุ |
| --- | --- | --- | --- |
| POST | `/rentals/bookings` 🔁 | KycApproved | `{ productId, branchId, startAt, endAt, addons[], deliveryMethod, addressId?, depositRefundTo }` → จัดสรร unit + Order |
| POST | `/resale/listings/:id/purchase` 🔁 | PhoneVerified | lock listing (RESERVED) + Order |
| GET | `/cart` | Auth | order PENDING_PAYMENT ทั้งหมดของผู้ใช้ + เวลาที่เหลือ |
| DELETE | `/orders/:id` | Auth | ยกเลิกก่อนจ่าย → ปล่อยสิ่งที่จองไว้ทันที (capacity / unit / listing) |
| POST | `/orders/:id/coupon` / DELETE | Auth | server คำนวณยอดใหม่ |
| PATCH | `/orders/:id/tax-invoice` | Auth | ข้อมูลใบกำกับภาษี |
| POST | `/orders/:id/payments` 🔁 | Auth | `{ method, cardToken?, bankCode?, useWalletSatang? }` → ChargeResult |
| GET | `/orders/:id` | Auth(owner) | ใช้ polling ระหว่างรอ PromptPay |

### Orders, Tickets, Refunds
| Method | Path | Guard | หมายเหตุ |
| --- | --- | --- | --- |
| GET | `/me/orders` | Auth | filter type, status |
| GET | `/me/orders/:orderNo` | Auth | |
| GET | `/me/orders/:orderNo/receipt.pdf` | Auth | |
| POST | `/me/orders/:orderNo/refund-requests` 🔁 | Auth | เช่า/resale ตามนโยบาย (คำขอกดแทนใช้ `/cancel`) |
| GET | `/me/tickets` | Auth | บัตรที่ได้ผ่าน Trion Next |
| GET | `/me/tickets/:id` | Auth | รายละเอียด + ไฟล์ e-ticket (signed URL) |

### Rentals (ของฉัน)
| Method | Path | Guard |
| --- | --- | --- |
| GET | `/me/rentals`, `/me/rentals/:bookingNo` | Auth |
| POST | `/me/rentals/:bookingNo/extend` 🔁 | Auth → Order ใหม่สำหรับส่วนต่าง |
| POST | `/me/rentals/:bookingNo/cancel` 🔁 | Auth (ตามนโยบายยกเลิก) |
| POST | `/me/rentals/:bookingNo/dispute` 🔁 | Auth (โต้แย้งค่าเสียหายภายใน 7 วัน) |

### Resale (ผู้ขาย/ผู้ซื้อ)
| Method | Path | Guard | หมายเหตุ |
| --- | --- | --- | --- |
| POST | `/me/resale/listings` | KycApproved | สร้าง DRAFT `{ source: VIA_TRION\|EXTERNAL, ticketId?, listingId, showtimeId, section, row?, seat?, quantity, faceValueSatang, askPriceSatang }` |
| POST | `/me/resale/listings/:id/evidence` | owner | multipart → presigned upload |
| POST | `/me/resale/listings/:id/submit` | owner | VIA_TRION → LISTED ทันที, EXTERNAL → PENDING_REVIEW |
| GET | `/me/resale/listings[/:id]` | owner | |
| PATCH | `/me/resale/listings/:id` | owner | แก้ราคา (LISTED) / แก้ข้อมูล (→ PENDING_REVIEW ใหม่) |
| POST | `/me/resale/listings/:id/cancel` | owner | ได้เฉพาะยังไม่มีผู้ซื้อ |
| POST | `/me/resale/listings/:id/deliver` | owner | หลักฐานส่งมอบ |
| GET | `/resale/fee-quote?listingId=&askPriceSatang=` | Public | คำนวณค่าธรรมเนียม/เพดาน/ยอดสุทธิ |
| POST | `/me/orders/:orderNo/resale/confirm` | buyer | ยืนยันได้รับบัตร → COMPLETED |
| POST | `/me/orders/:orderNo/resale/dispute` 🔁 | buyer | เปิด dispute + หลักฐาน |

### Wallet & Payout
| Method | Path | Guard | หมายเหตุ |
| --- | --- | --- | --- |
| GET | `/me/wallet` | Auth | `{ availableSatang, pendingSatang, heldSatang }` |
| GET | `/me/wallet/transactions` | Auth | จาก ledger entries ของบัญชีผู้ใช้ |
| GET/POST/DELETE | `/me/bank-accounts[/:id]` | KycApproved | |
| POST | `/me/payouts` 🔁 | KycApproved | `{ bankAccountId, amountSatang }` ≥ ขั้นต่ำ, ≤ available |
| GET | `/me/payouts` | Auth | |

### Uploads
`POST /uploads/presign` `{ purpose: KYC_ID|KYC_SELFIE|RESALE_EVIDENCE|DELIVERY_PROOF|REQUEST_MESSAGE, contentType, size }` → `{ uploadUrl, fileKey }` (จำกัด 10MB, jpg/png/pdf; scan ไฟล์ใน worker)

### Webhooks
`POST /webhooks/payments/:provider` — ไม่มี auth แต่ verify signature, ตอบ 200 เร็ว, ประมวลผลผ่าน queue

---

## 3. Admin API (prefix `/admin`)

ทุก endpoint: `AdminRole` guard + audit interceptor (mutations)

| กลุ่ม | Endpoints หลัก | Roles |
| --- | --- | --- |
| Auth | `POST /auth/login`, `POST /auth/totp/setup`, `POST /auth/totp/verify`, `POST /auth/logout` | all |
| Dashboard | `GET /dashboard/summary?date=` | all (ตามสิทธิ์) |
| ตัวเลขงานค้างบนแถบเมนู | `GET /admin/nav-counts` → `{ counts: { <moduleKey>: n } }` เฉพาะเมนูที่ทีมเห็น: `requests` (QUOTE_PENDING + CONFIRMED), `agent-console` (ASSIGNED + IN_PROGRESS; สิทธิ์จำกัด = เฉพาะที่ได้รับมอบหมาย), `result-review` (ผลรอตรวจ), `deliveries` (SECURED), `kyc` (PENDING), `rental-bookings` (RETURNED + OVERDUE), `resale-review` (PENDING_REVIEW), `disputes` (OPEN + UNDER_REVIEW), `refunds` / `payouts` / `adjustments` (REQUESTED) | all (ตามทีม) |
| Users | `GET /users`, `GET /users/:id`, `POST /users/:id/suspend`, `/unsuspend` | SUPER, OPS, SUPPORT |
| KYC | `GET /kyc?status=PENDING`, `GET /kyc/:id` (signed URLs), `POST /kyc/:id/approve`, `/reject` | OPS |
| Platforms | CRUD `/platforms` | OPS |
| Event listings | CRUD `/events`, `/events/:id/showtimes`, `/events/:id/zones`, `POST /events/:id/announce` (DRAFT → COMING_SOON) 🔁, `POST /events/:id/open` (DRAFT / COMING_SOON → OPEN) 🔁, `/close`, `/cancel`, `PATCH /events/:id/capacity` | OPS, CONTENT (ไม่รวม capacity/cancel) |
| Requests | `GET /requests?listingId=&status=&agentId=`, `GET /requests/:id`, `POST /requests/:id/quote` `{ listing/zones/fee }`, `/reject`, `GET/POST /requests/:id/messages` | OPS, SUPPORT |
| On-sale planner | `GET /onsale?from=&to=`, `GET /onsale/:listingId/plan` (แนะนำการกระจายงาน), `POST /requests/assign` 🔁 `{ assignments: [{ requestId, agentId, bookingAccountId? }] }` | OPS |
| Agent console | `GET /agent/my-requests?listingId=`, `POST /agent/requests/:id/start`, `POST /agent/requests/:id/credential/reveal` (เฉพาะ agent ที่ได้รับมอบหมาย + ในช่วงเวลา; ลง audit; คืนค่า 1 ครั้ง ไม่ cache), `POST /agent/requests/:id/result` 🔁 `{ outcome, matchedRank?, zone, seats, quantity, ticketPriceSatang, platformFeeSatang, platformOrderRef, evidenceKeys[] }` — `outcome` = `SECURED_RANK` \| `FAILED` (ไม่มีการเสนอทางเลือก — D18) | AGENT |
| Result review | `GET /requests/review`, `POST /attempts/:id/approve` 🔁 (checker ≠ agent → SECURED + ledger + คืนส่วนต่าง), `/return` | OPS |
| Booking accounts | CRUD `/booking-accounts` (secret เขียนได้อย่างเดียว) | OPS (สร้าง), SUPER_ADMIN |
| Deliveries | `GET /deliveries?status=`, `POST /tickets/:id/deliver` `{ method, ref, fileKey? }` | OPS, AGENT |
| Rental catalog | CRUD `/rental/products`, `/rental/units`, `/rental/accessories`, `/branches` | OPS, CONTENT |
| Rental ops | `GET /rental/bookings?date=&status=`, `POST /rental/bookings/:id/ready`, `/handover`, `/return`, `/inspection`, `/damage-claim`, `/complete`, `POST /rental/bookings/:id/reassign-unit` | OPS |
| Resale | `GET /resale/listings`, `GET /resale/review`, `GET /resale/review/:id`, `POST /resale/listings/:id/approve`, `/reject`, `/hide` | OPS |
| Disputes | `GET /disputes`, `GET /disputes/:id`, `POST /disputes/:id/resolve` 🔁 `{ outcome: BUYER\|SELLER, refundSatang?, note }` | OPS, SUPPORT |
| Orders | `GET /orders`, `GET /orders/:id` | OPS, SUPPORT, FINANCE |
| Payments | `GET /payments`, `GET /payments/:id/events`, `POST /payments/:id/sync` | FINANCE |
| Refunds | `GET /refunds`, `POST /refunds` 🔁 (maker), `POST /refunds/:id/approve` (checker), `/reject` | maker: OPS/SUPPORT/FINANCE · checker: FINANCE |
| Payouts | `GET /payouts?status=`, `POST /payouts/batches` (เลือก requests), `GET /payouts/batches/:id/export.csv`, `GET /payouts/batches/:id`, `POST /payouts/:id/approve` 🔁, `/mark-paid` (slip), `/mark-failed`, `/reject` | FINANCE |
| Adjustments | `GET /finance/adjustments`, `POST /finance/adjustments` 🔁 (maker), `/:id/approve` (checker) | FINANCE |
| Reconciliation | `POST /finance/reconciliation/import` (settlement file), `GET /finance/reconciliation?date=` | FINANCE |
| Promotions | CRUD `/coupons`, `/promotions` | CONTENT, OPS |
| Notifications | CRUD `/notification-templates`, `POST /notifications/broadcast` | CONTENT |
| Content | CRUD `/banners`, `/pages`, `/faq` | CONTENT |
| Reports | `GET /reports/agent` (อัตราสำเร็จ, เงื่อนไขที่ได้, ต่อทีมงาน), `/reports/revenue`, `/reports/rentals`, `/reports/resale`, `/reports/agent-cost` (+ `.csv`) | FINANCE, OPS, SUPER |
| Admins | CRUD `/admins`, `POST /admins/:id/reset-totp` | SUPER_ADMIN |
| Settings | `GET/PUT /settings/:key` | SUPER_ADMIN |
| Audit | `GET /audit-logs?actor=&entityType=&entityId=&from=&to=` | SUPER_ADMIN, FINANCE(read) |

---

## 4. ตัวอย่าง flow: ฝากกดบัตร (Curated)

```
1. GET  /events/:slug                                   → ดูรอบ/โซน/ราคา/ค่าบริการ/ที่เหลือ
2. POST /agent/quote {listingId, preferences[1..4]}     → แสดงยอดชำระ (เงื่อนไขแพงสุด + ค่าบริการ)
3. POST /agent/requests  Idempotency-Key                 ← 201 { requestId, orderId, holdExpiresAt(30 นาที), totalSatang }
                                                         ← 409 LISTING_FULL (เสนอ waitlist) · 403 REQUESTS_CLOSED
4. (CUSTOMER_ACCOUNT) PUT /agent/requests/:id/credential
5. POST /orders/:id/payments {method:"PROMPTPAY"}        ← { qrPayload, expiresAt }
6. webhook charge.succeeded → Order PAID → request CONFIRMED → ledger GW→ESCROW → notify agent.confirmed
7. Admin: POST /requests/assign (ก่อนเปิดขาย 2 ชม.) → ASSIGNED
8. วันเปิดขาย: agent /start → IN_PROGRESS → (reveal credential) → กดบนแพลตฟอร์ม
   a) ได้เงื่อนไขข้อ n: POST /agent/requests/:id/result → RESULT_SUBMITTED
      → OPS POST /attempts/:id/approve → SECURED → ledger: ESCROW→AGENT_TICKET_COST/PLATFORM_FEE/คืนส่วนต่าง
   b) ไม่ได้ทั้ง 4 ข้อ: POST /agent/requests/:id/result {outcome:"FAILED"} → FAILED → คืนค่าบัตรเต็ม (ไม่คืนค่าบริการ) → REFUNDED
9. POST /tickets/:id/deliver → DELIVERED → ลูกค้า confirm-received → COMPLETED (หรือ auto 72 ชม.)
```

กรณี webhook มาช้าหลัง order หมดอายุ: ถ้างานยังรับคำขอได้ (capacity ยังว่าง และยังไม่ปิดรับ) → ยืนยันคำขอ; ไม่เช่นนั้น auto-refund เต็มจำนวน + แจ้งผู้ใช้
