import { type ApiErrorBody } from '@trionnext/shared';

/** เรียก API จาก Server Components / Server Actions เท่านั้น (ใช้ URL ภายใน) */
const BASE = process.env.API_INTERNAL_URL ?? 'http://localhost:4000/v1';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly requestId?: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
  }
}

export async function api<T>(
  path: string,
  init: {
    token?: string;
    method?: string;
    body?: unknown;
    revalidate?: number | false;
    /** เช่น `Idempotency-Key` ของ endpoint ที่สร้าง order/payment */
    headers?: Record<string, string>;
  } = {},
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: init.method ?? 'GET',
    headers: {
      'content-type': 'application/json',
      ...(init.token ? { authorization: `Bearer ${init.token}` } : {}),
      ...init.headers,
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    ...(init.token || init.revalidate === false || init.method
      ? { cache: 'no-store' as const }
      : { next: { revalidate: init.revalidate ?? 30 } }),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as ApiErrorBody | null;
    throw new ApiError(
      res.status,
      body?.error.code ?? 'INTERNAL_ERROR',
      body?.error.message ?? res.statusText,
      body?.error.requestId,
      body?.error.details,
    );
  }
  return (await res.json()) as T;
}
