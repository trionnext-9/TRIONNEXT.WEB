'use server';

import { type AgentCreateRequest, type AgentCreateResponse, type PaymentMethod } from '@trionnext/shared';

import { api, ApiError } from './api';
import { getToken } from './session';

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: string; message: string; details?: Record<string, unknown> };

export interface PayResult {
  orderId: string;
  orderNo: string;
  status: 'PAID';
  paymentId: string;
  method: string;
  requestNo: string | null;
}

/** เรียก API ที่ต้อง login จาก Server Action (token อยู่ใน cookie httpOnly ฝั่ง server เท่านั้น) */
async function call<T>(path: string, body: unknown, idempotencyKey: string): Promise<ActionResult<T>> {
  const token = await getToken();
  if (!token) return { ok: false, code: 'UNAUTHENTICATED', message: '' };
  try {
    const data = await api<T>(path, { token, method: 'POST', body, headers: { 'idempotency-key': idempotencyKey } });
    return { ok: true, data };
  } catch (err) {
    if (err instanceof ApiError) return { ok: false, code: err.code, message: err.message, details: err.details };
    throw err;
  }
}

/** ส่งคำขอฝากกด → คำขอ PENDING_PAYMENT + order (ยอดคำนวณที่ server จากเงื่อนไข) */
export async function createAgentRequest(body: AgentCreateRequest, idempotencyKey: string) {
  return call<AgentCreateResponse>('/agent/requests', body, idempotencyKey);
}

export async function payOrder(orderId: string, method: PaymentMethod, idempotencyKey: string) {
  return call<PayResult>(`/orders/${encodeURIComponent(orderId)}/payments`, { method }, idempotencyKey);
}
