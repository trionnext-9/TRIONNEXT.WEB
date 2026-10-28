/** Response types ของ API (จะถูกแทนด้วย client ที่ orval generate จาก OpenAPI) */
/** COMING_SOON = ประกาศล่วงหน้า "เร็วๆ นี้": เห็นงานได้ แต่ยังส่งคำขอไม่ได้ */
export type PublicListingStatus = 'COMING_SOON' | 'OPEN' | 'FULL' | 'CLOSED' | 'ENDED' | 'CANCELLED';

export interface ListingSummary {
  id: string;
  slug: string;
  title: string;
  titleEn: string | null;
  eventType: string;
  artists: string[];
  venueName: string;
  province: string;
  onSaleAt: string;
  requestCloseAt: string;
  status: PublicListingStatus;
  capacity: number;
  remainingCapacity: number;
  nearlyFull: boolean;
  feePercent: number;
  platformName: string;
  minFaceValueSatang: number | null;
  firstShowAt: string | null;
  lastShowAt: string | null;
}

export interface ListingDetail extends ListingSummary {
  description: string;
  sourceUrl: string;
  platform: { name: string; website: string; supportsTransfer: boolean; deliveryMethods: string[] };
  allowedMethods: string[];
  platformLimitPerAccount: number;
  resaleEnabled: boolean;
  minFeeSatang: number;
  showtimes: { id: string; label: string | null; startsAt: string }[];
  zones: { id: string; name: string; faceValueSatang: number; platformFeeSatang: number; isSeated: boolean }[];
  resaleCount: number;
}

export interface ResaleItem {
  id: string;
  source: 'VIA_TRION' | 'EXTERNAL';
  verified: boolean;
  event: { slug: string; title: string; venueName: string };
  showtime: { label: string | null; startsAt: string };
  sectionLabel: string;
  rowLabel: string | null;
  seatLabel: string | null;
  quantity: number;
  faceValueSatang: number;
  askPriceSatang: number;
  buyerFeeSatang: number;
  buyerTotalSatang: number;
  status?: string;
}

export interface RentalItem {
  id: string;
  slug: string;
  name: string;
  brand: string;
  type: 'CAMERA' | 'LENS' | 'PHONE' | 'ACCESSORY_KIT';
  specs: Record<string, string>;
  pricing: { days: number; priceSatang: number }[];
  fromPricePerDaySatang: number | null;
  extraDaySatang: number;
  depositSatang: number;
  unitsAvailable: number;
}

export interface RentalDetail extends RentalItem {
  branches: { id: string; name: string; address: string }[];
  accessories: { id: string; name: string; pricePerDaySatang: number }[];
  maxDays: number;
  bufferHours: number;
}

export interface HomeData {
  banners: { id: string; title: string; imageKey: string; linkUrl: string | null }[];
  openForRequests: ListingSummary[];
  upcomingEvents: ListingSummary[];
  resaleHighlights: ResaleItem[];
  featuredRentals: RentalItem[];
  promotions: { id: string; title: string; body: string; linkUrl: string | null }[];
}

export interface Page<T> {
  data: T[];
  nextCursor: string | null;
}

export interface RequestListItem {
  requestNo: string;
  status: string;
  listing: { slug: string; title: string; venueName: string; artist: string | null; onSaleAt: string } | null;
  /** วันแสดงที่ใช้บนการ์ดตั๋ว (รอบของบัตรที่ได้ หรือรอบแรกสุดในเงื่อนไข) */
  showAt: string | null;
  paidSatang: number | null;
  createdAt: string;
}

export interface RequestDetail {
  requestNo: string;
  status: string;
  createdAt: string;
  bookingMethod: string | null;
  deliveryMethod: string | null;
  refundTo: string;
  queuePosition: number | null;
  securedAt: string | null;
  deliveredAt: string | null;
  listing: {
    slug: string;
    title: string;
    venueName: string;
    platformName: string;
    onSaleAt: string;
    requestCloseAt: string;
  } | null;
  preferences: {
    rank: number;
    showtimeLabel: string | null;
    showtimeStartsAt: string | null;
    zoneName: string | null;
    quantity: number;
    maxPricePerTicketSatang: number;
    seatsTogether: boolean;
    allowPartial: boolean;
    minQuantity: number | null;
  }[];
  payment: { paidTicketSatang: number; paidFeeSatang: number; paidTotalSatang: number };
  result: {
    matchedRank: number | null;
    showtimeLabel: string | null;
    zoneLabel: string | null;
    seatsInfo: string | null;
    quantity: number | null;
    ticketPriceSatang: number | null;
    platformFeeSatang: number | null;
    platformOrderRef: string | null;
    evidenceCount: number;
  } | null;
  settlement: { kind: 'SECURED' | 'FAILED'; refundSatang: number; feeSatang: number; ticketSatang?: number } | null;
  tickets: { id: string; zoneLabel: string; seatLabel: string | null; status: string }[];
  messages: { id: string; senderType: 'USER' | 'ADMIN' | 'SYSTEM'; body: string; createdAt: string }[];
}

export interface TicketItem {
  id: string;
  status: string;
  zoneLabel: string;
  seatLabel: string | null;
  faceValueSatang: number;
  deliveryMethod: string;
  deliveryRef: string | null;
  hasFile: boolean;
  deliveredAt: string | null;
  showtime: { label: string | null; startsAt: string } | null;
  requestNo: string;
  event: { slug: string; title: string; venueName: string } | null;
}

export interface Me {
  id: string;
  displayName: string;
  email: string | null;
  phoneVerified: boolean;
  kycStatus: string;
}

export interface PublicSettings {
  resale: { priceCapPercent: number; sellerFeePercent: number; buyerFeePercent: number; buyerFeeMinSatang: number; minPriceSatang: number };
}
