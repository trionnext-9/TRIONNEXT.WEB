'use client';

import { type PaymentMethod } from '@trionnext/shared';
import { Button } from '@trionnext/ui';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';

import { useRouter } from '@/i18n/navigation';
import { payOrder } from '@/lib/checkout-actions';

const METHODS: PaymentMethod[] = ['PROMPTPAY', 'CARD', 'MOBILE_BANKING'];

/**
 * เลือกช่องทาง + กดชำระ (POST /orders/:id/payments 🔁) — คีย์ Idempotency-Key ต่อ 1 ครั้งที่เปิดหน้า
 * กดซ้ำระหว่างรอได้ผลเดิม · สำเร็จแล้ว refresh หน้าให้ server แสดงสถานะชำระแล้ว
 */
export function PayForm({ orderId, amountLabel }: { orderId: string; amountLabel: string }) {
  const t = useTranslations('checkout');
  const router = useRouter();
  const key = useRef<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('PROMPTPAY');
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pay() {
    if (paying) return;
    key.current ??= crypto.randomUUID();
    setPaying(true);
    setError(null);
    const res = await payOrder(orderId, method, key.current);
    if (res.ok) {
      // หน้าสั้นลงหลังชำระ (เหลือกล่อง "ชำระเงินแล้ว") — เลื่อนขึ้นบนสุด ไม่งั้นมือถือค้างอยู่ที่ footer
      window.scrollTo({ top: 0 });
      return router.refresh();
    }
    setPaying(false);
    if (res.code === 'UNAUTHENTICATED') return router.push({ pathname: '/login', query: { next: `/checkout/${orderId}` } });
    setError(res.message);
    if (res.code === 'HOLD_EXPIRED') router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">{t('method')}</legend>
        {METHODS.map((m) => (
          <label
            key={m}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-line bg-surface px-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary-soft has-[:checked]:font-semibold has-[:checked]:text-primary"
          >
            <input
              type="radio"
              name="payment-method"
              value={m}
              checked={method === m}
              onChange={() => setMethod(m)}
              className="size-4 accent-[var(--tn-primary)]"
            />
            {t(`method_${m}`)}
          </label>
        ))}
      </fieldset>
      <Button size="lg" type="button" className="w-full" onClick={() => void pay()} disabled={paying}>
        {paying ? t('paying') : t('pay', { amount: amountLabel })}
      </Button>
      {error ? (
        <p role="alert" className="rounded-md bg-danger-soft p-3 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
