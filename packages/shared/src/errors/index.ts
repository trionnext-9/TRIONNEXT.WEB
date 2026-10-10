/** Error codes ตาม docs/04-api-spec.md §Errors — FE แปลข้อความจาก code */
export const ErrorCode = {
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  COUPON_INVALID: 'COUPON_INVALID',
  PRICE_ABOVE_CAP: 'PRICE_ABOVE_CAP',
  PRICE_BELOW_MIN: 'PRICE_BELOW_MIN',
  PREFERENCE_INVALID: 'PREFERENCE_INVALID',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  FORBIDDEN: 'FORBIDDEN',
  PHONE_NOT_VERIFIED: 'PHONE_NOT_VERIFIED',
  KYC_REQUIRED: 'KYC_REQUIRED',
  REQUESTS_CLOSED: 'REQUESTS_CLOSED',
  CREDENTIAL_WINDOW_CLOSED: 'CREDENTIAL_WINDOW_CLOSED',
  NOT_FOUND: 'NOT_FOUND',
  LISTING_FULL: 'LISTING_FULL',
  REQUEST_LIMIT_REACHED: 'REQUEST_LIMIT_REACHED',
  UNIT_NOT_AVAILABLE: 'UNIT_NOT_AVAILABLE',
  LISTING_NOT_AVAILABLE: 'LISTING_NOT_AVAILABLE',
  INVALID_STATE_TRANSITION: 'INVALID_STATE_TRANSITION',
  IDEMPOTENCY_CONFLICT: 'IDEMPOTENCY_CONFLICT',
  HOLD_EXPIRED: 'HOLD_EXPIRED',
  DECISION_EXPIRED: 'DECISION_EXPIRED',
  PAYMENT_DECLINED: 'PAYMENT_DECLINED',
  INSUFFICIENT_BALANCE: 'INSUFFICIENT_BALANCE',
  RATE_LIMITED: 'RATE_LIMITED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;
export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

export const ERROR_HTTP_STATUS: Record<ErrorCode, number> = {
  VALIDATION_FAILED: 400,
  COUPON_INVALID: 400,
  PRICE_ABOVE_CAP: 400,
  PRICE_BELOW_MIN: 400,
  PREFERENCE_INVALID: 400,
  UNAUTHENTICATED: 401,
  TOKEN_EXPIRED: 401,
  FORBIDDEN: 403,
  PHONE_NOT_VERIFIED: 403,
  KYC_REQUIRED: 403,
  REQUESTS_CLOSED: 403,
  CREDENTIAL_WINDOW_CLOSED: 403,
  NOT_FOUND: 404,
  LISTING_FULL: 409,
  REQUEST_LIMIT_REACHED: 409,
  UNIT_NOT_AVAILABLE: 409,
  LISTING_NOT_AVAILABLE: 409,
  INVALID_STATE_TRANSITION: 409,
  IDEMPOTENCY_CONFLICT: 409,
  HOLD_EXPIRED: 410,
  DECISION_EXPIRED: 410,
  PAYMENT_DECLINED: 422,
  INSUFFICIENT_BALANCE: 422,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
};

export const ERROR_MESSAGES_TH: Record<ErrorCode, string> = {
  VALIDATION_FAILED: 'ข้อมูลไม่ถูกต้อง',
  COUPON_INVALID: 'คูปองนี้ใช้ไม่ได้',
  PRICE_ABOVE_CAP: 'ราคาเกินเพดานที่กำหนด',
  PRICE_BELOW_MIN: 'ราคาต่ำกว่าขั้นต่ำ',
  PREFERENCE_INVALID: 'เงื่อนไขไม่ถูกต้อง',
  UNAUTHENTICATED: 'กรุณาเข้าสู่ระบบ',
  TOKEN_EXPIRED: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง',
  FORBIDDEN: 'ไม่มีสิทธิ์เข้าถึง',
  PHONE_NOT_VERIFIED: 'กรุณายืนยันเบอร์โทรศัพท์ก่อน',
  KYC_REQUIRED: 'กรุณายืนยันตัวตนก่อน',
  REQUESTS_CLOSED: 'งานนี้ปิดรับคำขอแล้ว',
  CREDENTIAL_WINDOW_CLOSED: 'อยู่นอกช่วงเวลาที่เปิดดูข้อมูลบัญชีได้',
  NOT_FOUND: 'ไม่พบข้อมูลที่ต้องการ',
  LISTING_FULL: 'งานนี้รับฝากกดเต็มแล้ว',
  REQUEST_LIMIT_REACHED: 'คุณมีคำขอที่รอชำระของงานนี้อยู่แล้ว',
  UNIT_NOT_AVAILABLE: 'อุปกรณ์ไม่ว่างในช่วงเวลานี้',
  LISTING_NOT_AVAILABLE: 'ประกาศนี้ไม่พร้อมขายแล้ว',
  INVALID_STATE_TRANSITION: 'ทำรายการนี้ในสถานะปัจจุบันไม่ได้',
  IDEMPOTENCY_CONFLICT: 'คำขอซ้ำแต่ข้อมูลไม่ตรงกับครั้งก่อน',
  HOLD_EXPIRED: 'หมดเวลาชำระเงินแล้ว',
  DECISION_EXPIRED: 'หมดเวลาตอบทางเลือกแล้ว',
  PAYMENT_DECLINED: 'การชำระเงินถูกปฏิเสธ',
  INSUFFICIENT_BALANCE: 'ยอดเงินไม่พอ',
  RATE_LIMITED: 'ทำรายการถี่เกินไป กรุณาลองใหม่ภายหลัง',
  INTERNAL_ERROR: 'ระบบขัดข้อง กรุณาลองใหม่',
};

export interface ApiErrorBody {
  error: {
    code: ErrorCode;
    message: string;
    details?: Record<string, unknown>;
    requestId?: string;
  };
}
