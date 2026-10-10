'use client';

import { useQuery } from '@tanstack/react-query';
import {
  AgentQuoteRequest,
  type AgentQuoteResponse,
  type ApiErrorBody,
  bahtToSatang,
  formatTHB,
} from '@trionnext/shared';
import { Button, Input, Select } from '@trionnext/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';

import { type ListingDetail } from '@/lib/types';

interface PrefForm {
  showtimeId: string;
  /** '' = โซนใดก็ได้ */
  zoneId: string;
  quantity: number;
  maxPriceBaht: string;
  seatsTogether: boolean;
  allowPartial: boolean;
  minQuantity: number;
}

interface FormValues {
  bookingMethod: string;
  prefs: PrefForm[];
}

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/v1';
const MAX_PREFS = 4;

/** แปลงฟอร์ม (บาท) เป็น body ของ /agent/quote (สตางค์) แล้วตรวจด้วย schema เดียวกับ backend */
function toQuoteBody(listingId: string, v: FormValues) {
  try {
    const body = {
      listingId,
      bookingMethod: v.bookingMethod,
      preferences: v.prefs.map((p, i) => ({
        rank: i + 1,
        showtimeId: p.showtimeId,
        zoneId: p.zoneId || null,
        quantity: Number(p.quantity),
        maxPricePerTicketSatang: bahtToSatang(p.maxPriceBaht),
        seatsTogether: p.seatsTogether,
        allowPartial: p.allowPartial,
        minQuantity: p.allowPartial ? Number(p.minQuantity) : null,
      })),
    };
    const parsed = AgentQuoteRequest.safeParse(body);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

export function RequestBuilder({ listing }: { listing: ListingDetail }) {
  const t = useTranslations('builder');
  const te = useTranslations('event');
  const locale = useLocale();
  const showDate = (iso: string) =>
    new Intl.DateTimeFormat(locale === 'th' ? 'th-TH' : 'en-GB', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short' }).format(
      new Date(iso),
    );
  const firstZone = listing.zones[0];
  const { control, register } = useForm<FormValues>({
    defaultValues: {
      bookingMethod: listing.allowedMethods[0] ?? 'COMPANY_ACCOUNT',
      prefs: [
        {
          showtimeId: listing.showtimes[0]?.id ?? '',
          zoneId: firstZone?.id ?? '',
          quantity: Math.min(2, listing.platformLimitPerAccount),
          maxPriceBaht: firstZone ? String(firstZone.faceValueSatang / 100) : '',
          seatsTogether: true,
          allowPartial: false,
          minQuantity: 1,
        },
      ],
    },
  });
  const { fields, append, remove, move } = useFieldArray({ control, name: 'prefs' });
  const values = useWatch({ control }) as FormValues;
  const body = useMemo(() => toQuoteBody(listing.id, values), [listing.id, values]);
  // debounce เป็น string เพื่อให้ React ตัด re-render ที่ค่าเท่าเดิม
  const debouncedKey = useDebounced(body ? JSON.stringify(body) : null, 350);

  const quote = useQuery({
    queryKey: ['agent-quote', debouncedKey],
    enabled: debouncedKey != null,
    queryFn: async () => {
      const res = await fetch(`${API}/agent/quote`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: debouncedKey,
      });
      const json = (await res.json()) as AgentQuoteResponse | ApiErrorBody;
      if (!res.ok) throw new Error('error' in json ? json.error.message : res.statusText);
      return json as AgentQuoteResponse;
    },
  });

  const quantities = Array.from({ length: listing.platformLimitPerAccount }, (_, i) => i + 1);

  return (
    <form className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]" onSubmit={(e) => e.preventDefault()}>
      <div className="flex flex-col gap-4">
        <fieldset className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-4">
          <legend className="px-1 text-sm font-semibold">{t('method')}</legend>
          {listing.allowedMethods.map((m) => (
            <label key={m} className="flex min-h-11 items-center gap-3 text-sm">
              <input type="radio" value={m} {...register('bookingMethod')} className="size-4 accent-[var(--tn-primary)]" />
              {te(`method${m}` as 'methodPHYSICAL')}
            </label>
          ))}
        </fieldset>

        <ol className="flex flex-col gap-4">
          {fields.map((field, i) => {
            const rank = i + 1;
            const pref = values.prefs?.[i];
            return (
              <li key={field.id} className="rounded-lg border border-line bg-surface">
                <div className="flex items-center justify-between gap-2 border-b border-dashed border-line px-4 py-2">
                  <h2 className="flex items-center gap-2 font-display font-semibold">
                    <span className="grid size-7 place-items-center rounded-full bg-ink font-mono text-sm text-bg">{rank}</span>
                    {t('pref', { rank })}
                  </h2>
                  <div className="flex items-center gap-1">
                    <Button type="button" variant="ghost" size="sm" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={t('moveUp', { rank })}>
                      ↑
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={i === fields.length - 1}
                      onClick={() => move(i, i + 1)}
                      aria-label={t('moveDown', { rank })}
                    >
                      ↓
                    </Button>
                    <Button type="button" variant="ghost" size="sm" disabled={fields.length === 1} onClick={() => remove(i)} aria-label={t('remove', { rank })}>
                      ✕
                    </Button>
                  </div>
                </div>
                <div className="grid gap-3 p-4 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-sm">
                    <span className="font-semibold">{t('showtime')}</span>
                    <Select {...register(`prefs.${i}.showtimeId`)}>
                      {listing.showtimes.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label} · {showDate(s.startsAt)}
                        </option>
                      ))}
                    </Select>
                  </label>
                  <label className="flex flex-col gap-1 text-sm">
                    <span className="font-semibold">{t('zone')}</span>
                    <Select {...register(`prefs.${i}.zoneId`)}>
                      {listing.zones.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.name} · {formatTHB(z.faceValueSatang, { compact: true })}
                        </option>
                      ))}
                      <option value="">{t('anyZone')}</option>
                    </Select>
                  </label>
                  <label className="flex flex-col gap-1 text-sm">
                    <span className="font-semibold">{t('quantity')}</span>
                    <Select {...register(`prefs.${i}.quantity`, { valueAsNumber: true })}>
                      {quantities.map((q) => (
                        <option key={q} value={q}>
                          {q}
                        </option>
                      ))}
                    </Select>
                  </label>
                  <label className="flex flex-col gap-1 text-sm">
                    <span className="font-semibold">{t('maxPrice')}</span>
                    <Input inputMode="decimal" autoComplete="off" {...register(`prefs.${i}.maxPriceBaht`)} />
                  </label>
                  <label className="flex min-h-11 items-center gap-3 text-sm">
                    <input type="checkbox" {...register(`prefs.${i}.seatsTogether`)} className="size-4 accent-[var(--tn-primary)]" />
                    {t('together')}
                  </label>
                  <div className="flex min-h-11 flex-wrap items-center gap-3 text-sm">
                    <label className="flex items-center gap-3">
                      <input type="checkbox" {...register(`prefs.${i}.allowPartial`)} className="size-4 accent-[var(--tn-primary)]" />
                      {t('partial')}
                    </label>
                    {pref?.allowPartial ? (
                      <label className="flex items-center gap-2">
                        <span>{t('minQty')}</span>
                        <Select className="w-20" {...register(`prefs.${i}.minQuantity`, { valueAsNumber: true })}>
                          {quantities.filter((q) => q <= Number(pref.quantity)).map((q) => (
                            <option key={q} value={q}>
                              {q}
                            </option>
                          ))}
                        </Select>
                      </label>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        {fields.length < MAX_PREFS ? (
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              const last = values.prefs?.[values.prefs.length - 1];
              append({ ...(last as PrefForm), seatsTogether: last?.seatsTogether ?? true });
            }}
          >
            + {t('add', { count: fields.length })}
          </Button>
        ) : null}
      </div>

      <aside aria-live="polite" className="flex h-fit flex-col gap-4 rounded-lg border border-line bg-surface p-5 lg:sticky lg:top-24">
        <div>
          <h2 className="font-display text-lg font-bold">{t('summary')}</h2>
          <p className="text-xs text-muted">{t('summaryNote')}</p>
        </div>
        {!body ? (
          <p className="rounded-md bg-warning-soft p-3 text-sm text-warning">{t('fixErrors')}</p>
        ) : quote.isError ? (
          <p role="alert" className="rounded-md bg-danger-soft p-3 text-sm text-danger">
            {quote.error.message}
          </p>
        ) : !quote.data || quote.isFetching ? (
          <p className="text-sm text-muted">{t('calculating')}</p>
        ) : (
          <>
            <ol className="flex flex-col gap-1.5 text-sm">
              {quote.data.lines.map((line) => (
                <li key={line.rank} className="flex justify-between gap-3">
                  <span className="min-w-0 truncate">
                    <span className="font-mono">{line.rank}.</span> {line.label} × {line.quantity}
                  </span>
                  <span className="font-mono tabular-nums text-muted">{formatTHB(line.totalSatang)}</span>
                </li>
              ))}
            </ol>
            <dl className="flex flex-col gap-2 border-t border-dashed border-line pt-3 text-sm">
              <div className="flex justify-between gap-3">
                <dt>{t('maxTicket')}</dt>
                <dd className="font-mono tabular-nums">{formatTHB(quote.data.maxTicketSatang)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>{t('estFee', { percent: quote.data.feePercent })}</dt>
                <dd className="font-mono tabular-nums">{formatTHB(quote.data.estFeeSatang)}</dd>
              </div>
              <div className="flex justify-between gap-3 text-base font-bold">
                <dt>{t('total')}</dt>
                <dd className="font-mono tabular-nums">{formatTHB(quote.data.totalSatang)}</dd>
              </div>
            </dl>
            <div className="rounded-md bg-surface-2 p-3 text-sm">
              <p className="flex justify-between gap-3 font-semibold">
                <span>{t('refundFail')}</span>
                <span className="font-mono tabular-nums">{formatTHB(quote.data.refundOnFailureSatang)}</span>
              </p>
              <p className="text-xs text-muted">{t('refundFailNote')}</p>
            </div>
          </>
        )}
        <div className="flex flex-col gap-2">
          <Button size="lg" type="submit" disabled aria-describedby="submit-note">
            {t('submit')}
          </Button>
          <p id="submit-note" className="text-xs text-muted">
            {t('submitNote')}
          </p>
        </div>
      </aside>
    </form>
  );
}
