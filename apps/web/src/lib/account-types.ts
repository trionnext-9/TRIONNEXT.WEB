/** รูปแบบข้อมูลจาก /me/... (apps/api me-portal) — ทุกยอดเงินเป็นสตางค์ (Int), วันที่เป็น ISO UTC */

export interface MyRental {
  bookingNo: string;
  status: string;
  product: { slug: string; name: string; brand: string; type: string };
  branchName: string;
  deliveryMethod: string;
  startAt: string;
  endAt: string;
  pickedUpAt: string | null;
  returnedAt: string | null;
  lateFeeSatang: number;
  damageFeeSatang: number;
  depositRefundSatang: number | null;
  depositRefundTo: string;
  order: { orderNo: string; totalSatang: number; depositSatang: number; status: string };
  createdAt: string;
}

export interface MyResale {
  id: string;
  status: string;
  source: 'VIA_TRION' | 'EXTERNAL';
  event: { slug: string; title: string; venueName: string };
  showtime: { label: string | null; startsAt: string };
  sectionLabel: string;
  rowLabel: string | null;
  seatLabel: string | null;
  quantity: number;
  faceValueSatang: number;
  askPriceSatang: number;
  sellerFeeSatang: number;
  payoutSatang: number;
  rejectReason: string | null;
  hasBuyer: boolean;
  deliverBy: string | null;
  deliveredAt: string | null;
  buyerConfirmedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface MyOrder {
  orderNo: string;
  type: 'AGENT' | 'RENTAL' | 'RESALE';
  purpose: string;
  status: string;
  totalSatang: number;
  createdAt: string;
  paidAt: string | null;
  itemCount: number;
  title: string | null;
  requestNo: string | null;
  refund: { count: number; latestStatus: string; amountSatang: number } | null;
}

export interface MyOrderDetail {
  orderNo: string;
  type: 'AGENT' | 'RENTAL' | 'RESALE';
  purpose: string;
  status: string;
  subtotalSatang: number;
  feeSatang: number;
  discountSatang: number;
  depositSatang: number;
  shippingSatang: number;
  walletUsedSatang: number;
  totalSatang: number;
  couponCode: string | null;
  hasTaxInvoiceInfo: boolean;
  createdAt: string;
  paidAt: string | null;
  holdExpiresAt: string;
  title: string | null;
  requestNo: string | null;
  rentalBookingNo: string | null;
  items: {
    id: string;
    kind: string;
    description: string;
    quantity: number;
    unitPriceSatang: number;
    feeSatang: number;
    totalSatang: number;
  }[];
  payments: {
    id: string;
    provider: string;
    method: string;
    amountSatang: number;
    status: string;
    paidAt: string | null;
    createdAt: string;
  }[];
  refunds: {
    id: string;
    amountSatang: number;
    reason: string;
    status: string;
    toWallet: boolean;
    createdAt: string;
    updatedAt: string;
  }[];
}

export interface MyWallet {
  balance: { availableSatang: number; pendingSatang: number; heldSatang: number };
  hasLedger: boolean;
  data: {
    id: string;
    bucket: 'available' | 'pending' | 'held';
    signedAmountSatang: number;
    kind: string;
    referenceType: string;
    memo: string | null;
    createdAt: string;
  }[];
}

export interface MyCoupon {
  code: string;
  type: 'PERCENT' | 'FIXED';
  value: number;
  maxDiscountSatang: number | null;
  minSpendSatang: number;
  appliesTo: string[];
  startsAt: string;
  endsAt: string;
  perUserLimit: number;
  usedCount: number;
  lastUsedAt: string | null;
  collectedAt: string;
  state: 'AVAILABLE' | 'UPCOMING' | 'USED' | 'EXPIRED';
}

export interface MyPaymentMethod {
  id: string;
  provider: string;
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
  isDefault: boolean;
  createdAt: string;
}

export interface MyBankAccounts {
  kycStatus: string;
  data: {
    id: string;
    bankCode: string;
    accountName: string;
    accountLast4: string;
    isDefault: boolean;
    verifiedAt: string | null;
    createdAt: string;
  }[];
}

export interface MyNotifications {
  stats: { unread: number };
  data: {
    id: string;
    type: string;
    title: string;
    body: string;
    link: string | null;
    readAt: string | null;
    createdAt: string;
  }[];
  preferences: { category: string; channel: string; enabled: boolean }[];
}

export interface MyWishlistItem {
  id: string;
  targetType: string;
  createdAt: string;
  event: { id: string; slug: string; title: string; venueName: string; onSaleAt: string; status: string } | null;
  product: { id: string; slug: string; name: string; brand: string; type: string; isActive: boolean } | null;
}

export interface MyProfile {
  displayName: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  emailVerified: boolean;
  phone: string | null;
  phoneVerified: boolean;
  locale: string;
  kycStatus: string;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface MyKyc {
  kycStatus: 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';
  latest: {
    status: string;
    fullNameTh: string;
    fullNameEn: string | null;
    nationalIdLast4: string;
    rejectReason: string | null;
    reviewedAt: string | null;
    createdAt: string;
  } | null;
}

export interface MyAddress {
  id: string;
  label: string | null;
  recipient: string;
  phone: string | null;
  line1: string;
  line2: string | null;
  subdistrict: string;
  district: string;
  province: string;
  postalCode: string;
  taxIdLast4: string | null;
  isDefault: boolean;
}

export interface MySettings {
  locale: string;
  hasPassword: boolean;
  logins: { provider: string; createdAt: string }[];
  consents: { type: string; version: string; granted: boolean; createdAt: string }[];
  sessions: { id: string; userAgent: string | null; ip: string | null; createdAt: string; expiresAt: string; active: boolean }[];
}

export interface DataList<T> {
  data: T[];
}
