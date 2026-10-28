import { formatTHB } from '@trionnext/shared';

export const money = (satang: number, compact = false) => formatTHB(satang, { compact });

const tz = 'Asia/Bangkok';
const tag = (locale: string) => (locale === 'th' ? 'th-TH' : 'en-GB');

/** เก็บ UTC แปลงเป็นเวลาไทยที่ชั้นแสดงผลเท่านั้น */
export function dateTime(iso: string, locale: string) {
  return new Intl.DateTimeFormat(tag(locale), {
    timeZone: tz,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function date(iso: string, locale: string) {
  return new Intl.DateTimeFormat(tag(locale), { timeZone: tz, day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(iso),
  );
}

/** ช่วงวัน เช่น "29–30 ต.ค. 2569" — วันเดียวกันได้วันเดียว */
export function dateRange(fromIso: string, toIso: string, locale: string) {
  return new Intl.DateTimeFormat(tag(locale), { timeZone: tz, day: 'numeric', month: 'short', year: 'numeric' }).formatRange(
    new Date(fromIso),
    new Date(toIso),
  );
}

export function monthYear(iso: string, locale: string) {
  return new Intl.DateTimeFormat(tag(locale), { timeZone: tz, month: 'long', year: 'numeric' }).format(new Date(iso));
}

export function dayMonth(iso: string, locale: string) {
  const d = new Date(iso);
  const day = new Intl.DateTimeFormat(tag(locale), { timeZone: tz, day: 'numeric' }).format(d);
  const month = new Intl.DateTimeFormat(tag(locale), { timeZone: tz, month: 'short' }).format(d);
  const weekday = new Intl.DateTimeFormat(tag(locale), { timeZone: tz, weekday: 'short' }).format(d);
  return { day, month, weekday };
}

/** ปีตามปฏิทินของภาษา เฉพาะตัวเลข (ไทย = 2569 ไม่มีคำว่า "พ.ศ.") */
export function year(iso: string, locale: string) {
  return (
    new Intl.DateTimeFormat(tag(locale), { timeZone: tz, year: 'numeric' })
      .formatToParts(new Date(iso))
      .find((p) => p.type === 'year')?.value ?? ''
  );
}

/** จำนวนวันตามปฏิทินเวลาไทยจาก now ถึง iso (วันนี้ = 0, ผ่านไปแล้ว = ติดลบ) */
export function daysUntil(iso: string, now: number) {
  const day = (ms: number) => Date.parse(new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date(ms)));
  return Math.round((day(new Date(iso).getTime()) - day(now)) / 86_400_000);
}

export function time(iso: string, locale: string) {
  return new Intl.DateTimeFormat(tag(locale), { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}

/** สีประจำงาน (ใช้สร้างโปสเตอร์แบบตัวอักษรเมื่อยังไม่มีรูปจริง) */
export function hueOf(seed: string) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}
