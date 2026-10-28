# 01 — Site Map & Routes

สัญลักษณ์ในคอลัมน์ **Access**
- `P` = Public · `A` = ต้อง Login · `A+OTP` = Login + ยืนยันเบอร์โทรแล้ว · `A+KYC` = Login + ผ่าน KYC แล้ว
- คอลัมน์ **New** = ✚ คือหน้าที่เพิ่มจาก Site Map เดิม (เหตุผลอยู่ท้ายไฟล์)
- Route ใช้ภาษาอังกฤษ, รองรับ locale prefix `/en/...` (ไทยเป็นค่าเริ่มต้นไม่มี prefix)

---

## A. Customer Web / PWA (`apps/web`, domain `trionnext.com`)

### 1. หน้าหลัก (Home)
| หน้า | Route | Access | New | หมายเหตุ |
| --- | --- | --- | --- | --- |
| Home | `/` | A | | ยังไม่ login (ลูกค้าหรือทีมงาน) → redirect ไป `/login` ก่อน แล้ว login เสร็จกลับมาหน้านี้ (ผู้ใช้ขอ 2026-10-28; หน้าอื่นที่เป็น `P` เช่น `/events/[slug]` ยังเปิดจากลิงก์ได้โดยไม่ต้อง login) · Section ตามลำดับ: โชว์รีลงานคอนเสิร์ตเกลียว 3 มิติ ธีมมืด (หมุนได้) → แผงเริ่มต้น (Search + ทางลัด 4 บริการ) → วิธีใช้บริการกดแทน 4 ขั้น (แบบย่อ) → Event เร็วๆ นี้ (เลื่อนแนวนอน) → งานที่เปิดรับฝากกด (ใกล้เปิดขาย) → บัตรกำลังฝากขาย → กล้องแนะนำ |
| Banner / Campaign landing | `/campaigns/[slug]` | P | | หน้า campaign ที่ Banner ลิงก์ไป |
| Promotions | `/promotions` | P | | รวมโปรโมชั่น/คูปองสาธารณะ |
| วิธีใช้บริการ (Guide) | `/guide` (`#buy`, `#sell`, `#rent`) | P | ✚ | เมนูหลักบน header (ชี้เมาส์มีเมนูย่อย): ขั้นตอนการซื้อบัตร (= ฝากกด), ขั้นตอนฝากขายบัตร, ขั้นตอนการเช่ากล้อง |
| Help Center / FAQ | `/help`, `/help/[slug]` | P | ✚ | จัดการผ่าน Admin Content |
| ติดต่อเรา | `/contact` | P | ✚ | ฟอร์ม + LINE OA |
| About / Legal | `/about`, `/terms`, `/privacy`, `/refund-policy`, `/resale-policy`, `/rental-terms` | P | ✚ | มี version, ผู้ใช้ต้อง accept version ล่าสุด |
| Error / Maintenance | `/404`, `/500`, `/maintenance` | P | ✚ | Maintenance เปิด/ปิดจาก Admin Settings |
| Cookie consent | (component ทุกหน้า) | P | ✚ | PDPA: แยก necessary / analytics / marketing |

### 2. กดบัตร — บริการกดบัตรแทน (Booking Agent)
Trion Next ไม่ได้ขายบัตรเอง ลูกค้า “ฝากกด” แล้วทีมงานกดบนแพลตฟอร์มต้นทางให้ (ดู `05-business-rules.md` §1)

| หน้า | Route | Access | New | หมายเหตุ |
| --- | --- | --- | --- | --- |
| Event ทั้งหมด (เปิดรับฝากกด) | `/events` | P | | filter: ประเภทงาน, วันเปิดขาย, วันแสดง, จังหวัด, ราคา, สถานะ (ทั้งหมด/เปิดรับ/ใกล้เต็ม/เร็วๆ นี้/ปิดรับแล้ว — งานที่เต็มดูใน "ทั้งหมด", ผู้ใช้ขอ 2026-10-26) |
| Event Detail | `/events/[slug]` | P | | รายละเอียดงาน, แพลตฟอร์มต้นทาง, วันเปิดขาย (countdown), รอบ, โซน + ราคาหน้าบัตร, ค่าบริการ %, วิธีกด/ส่งมอบที่รองรับ, จำนวนที่รับเหลือ, ปุ่ม “ฝากกดบัตร”; SSR/ISR + JSON-LD |
| รอบการแสดง + โซน | (section ใน detail) | P | | ตารางรอบ × โซน × ราคา (แทน “ผังที่นั่ง” เดิม — แสดงภาพผังของผู้จัดเป็นรูปได้) |
| ฝากกดงานอื่น (Custom) | `/agent/custom` | A+OTP | ✚ | กรอกชื่องาน/ลิงก์/วันเปิดขาย/รายละเอียด → รอทีมงานเสนอราคา |
| สร้างคำขอ: เรียงเงื่อนไข 1–4 | `/agent/new?listing=[slug]` | A+OTP | ✚ | แต่ละข้อ: รอบ, โซน, จำนวน, ราคาสูงสุด/ใบ, ต้องนั่งติดกัน, รับบางใบได้; ลากเรียงลำดับ |
| เลือกวิธีกด/ส่งมอบ | `/agent/new/method` | A+OTP | ✚ | บัญชีบริษัท / บัญชีของลูกค้า (กรอก login ใน Vault + ยินยอมเงื่อนไข) / บัตรกระดาษ (ที่อยู่จัดส่ง) — แสดงเฉพาะวิธีที่งานรองรับ |
| ชื่อผู้ถือบัตร | `/agent/new/attendees` | A+OTP | | เมื่อแพลตฟอร์มต้องใช้ |
| ตรวจสอบ & สรุปยอด | `/agent/new/review` | A+OTP | | ยอดชำระ = เงื่อนไขที่แพงสุด + ค่าบริการ, อธิบายการคืนส่วนต่าง, แจ้งชัดว่ากดไม่สำเร็จคืนค่าบัตรเต็มแต่ไม่คืนค่าบริการ, เลือกคืนเงินเข้า Wallet/ช่องทางเดิม |
| ตะกร้า | `/cart` | A | | order ที่รอชำระ (คำขอกดแทน / เช่า / resale) พร้อม countdown |
| Checkout / Payment | `/checkout/[orderId]`, `/checkout/[orderId]/pay` | A+OTP | | ใช้ร่วมทุกบริการ |
| Payment pending / failed | `/checkout/[orderId]/pending`, `/failed` | A | ✚ | |
| ยืนยันคำขอสำเร็จ | `/orders/[orderNo]/success` | A | | “รับคำขอแล้ว — ลำดับที่ X, เปิดขาย …” |
| คำขอกดบัตรของฉัน | `/account/requests` | A | ✚ | แท็บ: รอเปิดขาย / กำลังกด / ได้บัตรแล้ว / ไม่สำเร็จ · แต่ละคำขอเป็นการ์ดแบบตั๋ว: โปสเตอร์ · ชื่องาน + สถานะ · รอยปรุ · ต้นขั้ววันแสดง + "อีก N วัน" (จอกว้าง 2 คอลัมน์) |
| รายละเอียดคำขอ + Timeline | `/account/requests/[requestNo]` | A | ✚ | สถานะ realtime ตอนเปิดขาย, แชตกับทีมงาน (ส่ง OTP ของแพลตฟอร์ม), ผลการกด + หลักฐาน, ยอดคืนส่วนต่าง |
| ยืนยันได้รับบัตร / แจ้งปัญหา | `/account/requests/[requestNo]/receive` | A | ✚ | |
| My Tickets (บัตรของฉัน) | `/account/tickets` | A | | บัตรที่ได้ผ่าน Trion Next: งาน, โซน/ที่นั่ง, วิธีส่งมอบ, ไฟล์ e-ticket (ถ้ามี), ปุ่มฝากขาย |
| Order History | `/account/orders`, `/account/orders/[orderNo]` | A | | ใบเสร็จ PDF, ขอใบกำกับภาษี ✚ |
| Cancel / Refund Status | `/account/orders/[orderNo]/refund` | A | | ยกเลิกคำขอก่อนปิดรับ + สถานะการคืนเงิน |
| Waitlist | (ปุ่มใน detail เมื่อเต็ม) | A | ✚ | แจ้งเตือนเมื่อมีที่ว่าง |

### 3. เช่ากล้อง (Rental)
| หน้า | Route | Access | New | หมายเหตุ |
| --- | --- | --- | --- | --- |
| Camera Listing | `/rentals` | P | | หมวด: กล้อง / เลนส์ / มือถือ / อุปกรณ์เสริม |
| Filter / Search | `/rentals?brand=&type=&priceMin=&priceMax=&availableFrom=&availableTo=` | P | | filter วันว่างได้ทันที |
| Camera Detail | `/rentals/[slug]` | P | | สเปก, ราคาตามช่วงวัน, มัดจำ, ปฏิทินว่าง, รีวิว (Phase 2) |
| เลือกวันเช่า | (step ใน detail) `/rentals/[slug]/book` | A | | date range picker, เวลารับ-คืน, สาขา |
| เลือกอุปกรณ์เสริม | `/rentals/[slug]/book/addons` | A | | แบต, เมม, ขาตั้ง ฯลฯ (มีสต็อกของตัวเอง) |
| เลือกวิธีรับ–คืน | `/rentals/[slug]/book/delivery` | A | ✚ | รับหน้าร้าน / Messenger (ค่าส่งคำนวณ server) |
| ยืนยันตัวตน (KYC) | `/account/verify` | A | ✚ | บังคับก่อนเช่าครั้งแรกและก่อนฝากขาย |
| ตรวจสอบการมัดจำ | `/rentals/[slug]/book/review` | A+KYC | | สรุปค่าเช่า + มัดจำ + เงื่อนไขหักมัดจำ |
| Checkout / Payment | ใช้ `/checkout/[orderId]` ร่วมกัน | A+KYC | | |
| Rental Confirmation | `/orders/[orderNo]/success` | A | | ร่วมกับ ticketing |
| รายการเช่าของฉัน | `/account/rentals` | A | | |
| Rental detail + สถานะรับ–คืน | `/account/rentals/[bookingNo]` | A | | timeline: ยืนยัน → พร้อมรับ → กำลังเช่า → คืนแล้ว → ตรวจสภาพ → คืนมัดจำ |
| ขยายเวลาเช่า | `/account/rentals/[bookingNo]/extend` | A | ✚ | ตรวจว่า unit ว่างต่อหรือไม่ |
| ประวัติการเช่า | `/account/rentals?tab=history` | A | | |

### 4. ฝากขายบัตร (Resale)
| หน้า | Route | Access | New | หมายเหตุ |
| --- | --- | --- | --- | --- |
| Resale Marketplace | `/resale` | P | ✚ | ฝั่งผู้ซื้อ: รายการบัตรที่ฝากขาย filter ตาม event/รอบ/โซน/ราคา |
| Resale by Event | `/events/[slug]/resale` | P | ✚ | แท็บ “บัตรฝากขาย” ในหน้า event |
| Listing Detail | `/resale/[listingId]` | P | ✚ | ราคา, โซน/ที่นั่ง, เทียบราคาหน้าบัตร, badge “Verified by Trion Next” (บัตรที่ได้ผ่านบริการกดแทน) |
| Resale checkout | ใช้ `/checkout/[orderId]` | A+OTP | ✚ | |
| ยืนยันรับบัตร / แจ้งปัญหา | `/account/orders/[orderNo]/resale` | A | ✚ | ผู้ซื้อกด “ได้รับแล้ว” หรือ “แจ้งปัญหา (Dispute)” |
| ฝากขายบัตร (landing) | `/sell` | P | | อธิบายขั้นตอน + ค่าธรรมเนียม |
| เลือก Event | `/sell/new` | A+KYC | | เลือกจากบัตรใน My Tickets (Verified) หรือค้นงาน (บัตรที่ซื้อเอง) |
| กรอกข้อมูลบัตร | `/sell/new/details` | A+KYC | | รอบ, โซน, แถว, ที่นั่ง, จำนวน, ช่องทางที่ซื้อมา |
| Upload หลักฐาน / E-Ticket | `/sell/new/evidence` | A+KYC | | เฉพาะบัตรที่ซื้อเอง: ใบเสร็จ, screenshot, PDF |
| ตั้งราคาขาย | `/sell/new/price` | A+KYC | | แสดงเพดานราคา, ค่าธรรมเนียม, ยอดที่จะได้รับสุทธิ |
| ตรวจสอบรายการ | `/sell/new/review` | A+KYC | | ยอมรับ Resale policy |
| รอ Admin ตรวจสอบ | `/sell/[listingId]/submitted` | A | | บัตร Verified ข้ามขั้นนี้ (auto-approve) |
| รายการฝากขายของฉัน | `/account/resales` | A | | |
| Listing detail (ผู้ขาย) | `/account/resales/[listingId]` | A | | สถานะการขาย + timeline |
| แก้ไข / ยกเลิก | `/account/resales/[listingId]/edit` | A | | แก้ได้เฉพาะสถานะ PENDING_REVIEW / LISTED |
| ส่งมอบบัตร | `/account/resales/[listingId]/deliver` | A | ✚ | upload หลักฐานการโอน/ส่งบัตรให้ผู้ซื้อ (บัตร Verified ที่ยังอยู่บัญชีบริษัท ทีมงานโอนให้) |
| ขายสำเร็จ | `/account/resales/[listingId]/sold` | A | | |
| ยอดเงินที่ได้รับ | `/account/wallet` | A | | ร่วมกับ Wallet |
| ถอนเงิน | `/account/wallet/withdraw` | A+KYC | | |
| ประวัติการขาย | `/account/resales?tab=history` | A | | |

### 5. Account
| หน้า | Route | Access | New | หมายเหตุ |
| --- | --- | --- | --- | --- |
| Login | `/login` | P | | Email/Password + Google + LINE; รองรับ `?next=` |
| Register | `/register` | P | | ยอมรับ Terms/Privacy (เก็บ consent version) |
| OAuth callback | `/auth/callback/[provider]` | P | | google, line |
| ยืนยันอีเมล | `/verify-email?token=` | P | ✚ | |
| ยืนยันเบอร์โทร (OTP) | `/account/verify-phone` | A | ✚ | บังคับก่อนซื้อ/เช่า/ขาย |
| Forgot / Reset Password | `/forgot-password`, `/reset-password?token=` | P | | |
| Account overview | `/account` | A | ✚ | dashboard: คำขอกดบัตรที่ใกล้เปิดขาย, บัตรที่ใกล้ถึง, การเช่าที่ active, ยอด wallet |
| Profile | `/account/profile` | A | | |
| Address Book | `/account/addresses` | A | | ใช้กับ messenger rental และใบกำกับภาษี |
| Payment Methods | `/account/payment-methods` | A | | บัตรที่ tokenize ไว้กับ gateway (แสดงแค่ brand + last4) |
| My Requests / Tickets / Orders / Rentals / Resales | ตามด้านบน | A | | |
| Wallet / Balance | `/account/wallet` | A | | Available / Pending / Held + transactions |
| Bank Account | `/account/bank-accounts` | A+KYC | | ชื่อบัญชีต้องตรงกับชื่อ KYC |
| Notifications | `/account/notifications` | A | | inbox + mark read |
| Notification settings | `/account/settings/notifications` | A | ✚ | เปิด/ปิดรายช่องทาง × ประเภท |
| Coupons | `/account/coupons` | A | | คูปองที่เก็บไว้/ใช้แล้ว/หมดอายุ |
| Wishlist | `/account/wishlist` | A | ✚ | งาน/กล้องที่ติดตาม → แจ้งเตือนเมื่อเปิดรับฝากกด/ว่าง |
| Settings | `/account/settings` | A | | ภาษา, theme |
| Change Password | `/account/settings/password` | A | | |
| Linked logins | `/account/settings/logins` | A | ✚ | ผูก/ถอด Google, LINE |
| Sessions / Devices | `/account/settings/sessions` | A | ✚ | ออกจากระบบอุปกรณ์อื่น |
| Privacy (PDPA) | `/account/settings/privacy` | A | | consent marketing, ดาวน์โหลดข้อมูล ✚, ขอลบบัญชี ✚ |
| Terms | `/terms` | P | | |
| Logout | action (POST `/auth/logout`) | A | | |

### 6. Search
| หน้า | Route | Access | หมายเหตุ |
| --- | --- | --- | --- |
| Global search | `/search?q=&type=all\|event\|resale\|rental&...` | P | แท็บ: ทั้งหมด / งานรับฝากกด / บัตรฝากขาย / อุปกรณ์เช่า |
| Autocomplete | (component) | P | ✚ แนะนำ event, ศิลปิน, venue, รุ่นกล้อง; คำค้นยอดนิยม |

Filter ที่รองรับ: `priceMin`, `priceMax`, `dateFrom`, `dateTo`, `category`, `province`, `status`, `brand` (rental), `availableFrom/To` (rental), `sort` (relevance, date, price_asc, price_desc, popular)

### 7. Notification
- Bell icon + dropdown (10 รายการล่าสุด) ทุกหน้า, หน้า inbox `/account/notifications`
- ช่องทาง: In-app, Email, LINE OA (ต้องผูก LINE), Web Push (ต้องอนุญาต)
- รายการ template ทั้งหมดอยู่ใน `05-business-rules.md` §Notification

---

## B. Admin (`apps/admin`, ใช้โดเมนเดียวกับเว็บที่ `/admin` — Next.js Multi-Zones; แยกเป็น `admin.trionnext.com` ได้ด้วยการตั้ง env)

Roles: `SUPER_ADMIN`, `ADMIN` (D16 — รวม OPS/AGENT/FINANCE/CONTENT/SUPPORT เดิม) — **ตารางสิทธิ์ที่ถูกต้องที่สุดอยู่ใน `06-security-nfr.md` §4** (คอลัมน์ Roles ด้านล่างเป็นสรุป; `ADMIN` เห็นจริงเฉพาะเมนูของทีมที่อยู่ — กำหนดที่หน้า "สิทธิ์การมองเห็น")

| เมนู | Route | Roles | New | หน้าที่ |
| --- | --- | --- | --- | --- |
| แถบเมนู (ทุกหน้า) | — | ทุก role | | ตัวเลขสีแดงข้างเมนูที่มีงานค้าง (`GET /admin/nav-counts`) — ดึงใหม่ทุก 30 วิ / เปลี่ยนหน้า / กลับมาที่แท็บ; แถบเมนูทีมงานบนหน้าเว็บแสดงเหมือนกัน |
| Login + 2FA | `/login`, `/2fa` | ทุก role | ✚ | TOTP บังคับ |
| Dashboard | `/` | ทุก role (ข้อมูลตามสิทธิ์) | | งานเปิดขายวันนี้/สัปดาห์นี้ + คำขอที่ยังไม่มอบหมาย, รอตรวจผล, งานรออนุมัติ, rental ที่ต้องรับ/คืนวันนี้, ยอดวันนี้ |
| Manage Users | `/users`, `/users/[id]` | ADMIN | | ค้นหา, ดู order/rental/resale, ระงับบัญชี, reset |
| Verify User (KYC) | `/kyc`, `/kyc/[id]` | ADMIN | | queue ตรวจบัตรประชาชน + เซลฟี่ |
| Source Platforms | `/platforms` | ADMIN | ✚ | แพลตฟอร์มขายบัตรต้นทาง: วิธีกดที่อนุญาต, วิธีส่งมอบ, โอนบัตรได้ไหม, ข้อจำกัด |
| Manage Events (Listings) | `/events`, `/events/new`, `/events/[id]` | ADMIN | | งานที่เปิดรับฝากกด: แพลตฟอร์ม, ลิงก์, วันเปิดขาย, รอบ, โซน/ราคา, capacity, เวลาปิดรับ, ค่าบริการ %, วิธีกด, resale policy |
| Booking Requests (คิวงาน) | `/requests`, `/requests/[id]` | ADMIN | ✚ | ทุกคำขอ + filter สถานะ/งาน; เสนอราคาคำขอ Custom; แชตกับลูกค้า; timeline |
| On-sale Planner | `/onsale`, `/onsale/[listingId]` | ADMIN | ✚ | ปฏิทินเปิดขาย, มอบหมายคำขอให้ทีมงาน + บัญชีที่ใช้กด (แนะนำอัตโนมัติ), ตรวจความพร้อม (credential, OTP) |
| Agent Console | `/agent`, `/agent/[listingId]` | ADMIN (เฉพาะงานที่ได้รับมอบหมาย) | ✚ | หน้าทำงานวันเปิดขาย: คำขอที่ได้รับ, เงื่อนไข 1–4, เปิด credential (มีเวลาจำกัด), บันทึกผล + หลักฐาน (ได้ข้อ 1–4 หรือกดไม่สำเร็จ) |
| Result Review | `/requests/review` | ADMIN (ผู้ตรวจ ≠ ผู้กด) | ✚ | Supervisor ตรวจผลการกด (ราคา/หลักฐาน) ก่อนตัด escrow + คืนส่วนต่าง |
| Booking Accounts | `/booking-accounts` | ADMIN | ✚ | บัญชีบริษัทบนแต่ละแพลตฟอร์ม (เข้ารหัส), จำนวนงานต่อบัญชี |
| Deliveries | `/deliveries` | ADMIN | ✚ | งานส่งมอบบัตร: โอน / ส่งไฟล์ / จัดส่งบัตรกระดาษ (tracking) |
| Manage Tickets | `/tickets` | ADMIN | | บัตรที่กดได้ทั้งหมด, สถานะส่งมอบ, ผู้ถือ |
| Manage Camera (Catalog) | `/rental/products`, `/rental/products/[id]` | ADMIN | | รุ่น, ราคาตามช่วงวัน, มัดจำ, รูป |
| Rental Units (Inventory) | `/rental/units` | ADMIN | ✚ | serial, สภาพ, สาขา, สถานะ (available/maintenance/retired) |
| Manage Rentals | `/rental/bookings`, `/rental/bookings/[id]` | ADMIN | | ปฏิทินรับ-คืน, assign unit, check-out/check-in |
| Inspection | `/rental/bookings/[id]/inspection` | ADMIN | ✚ | checklist + รูปตอนส่งมอบและรับคืน, ประเมินความเสียหาย |
| Manage Resale | `/resale/listings` | ADMIN | | ดูทุก listing, ซ่อน, ยกเลิก |
| Verify Resale | `/resale/review`, `/resale/review/[id]` | ADMIN | | queue ตรวจหลักฐาน → approve/reject (เหตุผลจาก template) |
| Disputes | `/disputes`, `/disputes/[id]` | ADMIN | ✚ | ข้อพิพาท กดแทน/resale/rental, หลักฐานสองฝ่าย, ตัดสิน |
| Order Management | `/orders`, `/orders/[id]` | ADMIN | | ค้น order, ดู timeline |
| Payment Management | `/payments` | ADMIN | | สถานะ payment, raw webhook events, retry |
| Refund | `/refunds` | ADMIN (maker ≠ checker) | | Maker–Checker |
| Payout | `/payouts`, `/payouts/batches/[id]` | ADMIN | | อนุมัติเป็น batch, export ไฟล์โอน, upload สลิป, mark paid |
| Reconciliation | `/finance/reconciliation` | ADMIN | ✚ | เทียบ settlement report จาก gateway กับ ledger รายวัน |
| Wallet adjustments | `/finance/adjustments` | ADMIN | ✚ | ปรับยอดพร้อมเหตุผล (Maker–Checker) |
| Coupon / Promotion | `/promotions`, `/coupons` | ADMIN | | เงื่อนไข: ประเภทสินค้า, ขั้นต่ำ, จำนวน, ต่อผู้ใช้, ช่วงเวลา |
| Notification | `/notifications/templates`, `/notifications/broadcast` | ADMIN | | แก้ template, ส่ง broadcast (เฉพาะผู้ consent marketing) |
| Content / Banner | `/content/banners`, `/content/pages`, `/content/faq` | ADMIN | | banner ตั้งเวลาแสดง, หน้า legal (มี version) |
| Reports | `/reports` | ADMIN | | อัตราสำเร็จการกดแทนต่องาน/ทีมงาน/เงื่อนไขที่ได้, รายได้ค่าบริการ, ต้นทุนบัตรค้าง, rental utilization, resale GMV, ค่าธรรมเนียม, export CSV |
| Admin Users & Roles | `/settings/admins` | SUPER_ADMIN | ✚ | เชิญ admin, กำหนด role |
| System Settings | `/settings/system` | SUPER_ADMIN | ✚ | ค่าบริการกดแทน, เพดานราคา resale, เวลาต่างๆ, buffer, maintenance mode, payment provider |
| สิทธิ์การมองเห็น | `/m/role-visibility` | SUPER_ADMIN | ✚ | ทีม (CRM, ACC, เพิ่ม/ลบได้): เมนูที่ทีมเห็นทีละเมนู + สมาชิก; ตาราง "บัญชีไหนเห็นเมนูอะไร" — เมนูที่ไม่เห็นซ่อนและ API ปฏิเสธ (มีผลทันที, ลง Audit log) |
| Audit Log | `/audit-logs` | SUPER_ADMIN, ADMIN (อ่าน) | | ค้นตาม actor/entity/ช่วงเวลา, อ่านอย่างเดียว |

---

## C. เหตุผลของหน้าที่เพิ่ม (✚)

| หน้า | เหตุผล |
| --- | --- |
| สร้างคำขอ + เงื่อนไข 1–4 | หัวใจของบริการกดแทน — ทีมงานต้องรู้ลำดับความต้องการและกดได้โดยไม่ต้องโทรถามระหว่างเปิดขาย |
| คำขอกดบัตรของฉัน + แชต | ลูกค้าต้องเห็นสถานะสดในวันเปิดขาย และส่ง OTP ของแพลตฟอร์มให้ทีมงานได้ทันที |
| On-sale Planner / Agent Console / Result Review | ทีมงานมีจำกัด ต้องกระจายงานล่วงหน้า, กดเร็วในหน้าจอเดียว, และมีคนตรวจผลก่อนตัดเงินลูกค้า |
| Source Platforms / Booking Accounts | แต่ละแพลตฟอร์มมีเงื่อนไขต่างกัน และบัญชีบริษัทต้องเก็บอย่างปลอดภัย |
| Deliveries | ส่งมอบบัตรมีหลายวิธี ต้องติดตามจนลูกค้ายืนยัน |
| Resale Marketplace + Listing + ยืนยันรับบัตร | Site map เดิมมีแต่ฝั่งผู้ขาย — ไม่มีหน้าให้ผู้ซื้อซื้อ |
| Dispute | Escrow ต้องมีทางออกเมื่อผู้ซื้อไม่ได้บัตร |
| KYC / Verify phone | ลดบัญชีปลอม, ใช้ตามสิทธิ์เงินมัดจำและการจ่ายเงินผู้ขาย |
| Payment pending/failed | PromptPay เป็น async ต้องมีหน้ารอและหน้าล้มเหลว |
| Inspection | หลักฐานกรณีอุปกรณ์เสียหาย — ไม่มีจะหักมัดจำไม่ได้ |
| Rental Units | การเช่าต้องรู้ว่า “เครื่องไหน” ไปกับใคร (serial) |
| Reconciliation / Adjustments | ฝ่ายการเงินต้องปิดยอดรายวัน; ปรับยอดต้องมี trail |
| Admin Roles / System Settings | ค่าธรรมเนียม/เพดานราคา/เวลา hold ต้องปรับได้โดยไม่ deploy |
| Legal pages / Cookie consent / Privacy (ดาวน์โหลด/ลบข้อมูล) | ข้อกำหนด PDPA |
| Linked logins / Sessions | ผู้ใช้ login หลายวิธีต้องจัดการได้ และ logout อุปกรณ์ที่หายได้ |
| Wishlist | เพิ่ม conversion: แจ้งเตือนเมื่อเปิดขาย/อุปกรณ์ว่าง |
