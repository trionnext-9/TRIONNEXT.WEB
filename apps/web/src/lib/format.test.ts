import { describe, expect, it } from 'vitest';

import { daysUntil, year } from './format';

describe('daysUntil (การ์ดตั๋ว: อีก N วัน)', () => {
  // 2026-10-28 23:30 เวลาไทย = 16:30 UTC
  const now = Date.parse('2026-10-28T16:30:00Z');

  it('นับตามวันในปฏิทินเวลาไทย ไม่ใช่ทุก 24 ชม.', () => {
    // 00:30 ของวันถัดไป (เวลาไทย) ห่างแค่ 1 ชม. แต่เป็นพรุ่งนี้
    expect(daysUntil('2026-10-28T17:30:00Z', now)).toBe(1);
    // เช้าวันเดียวกัน (เวลาไทย) = วันนี้ แม้ใน UTC จะเป็นวันก่อนหน้า
    expect(daysUntil('2026-10-28T01:00:00Z', now)).toBe(0);
  });

  it('งานในอนาคตนับเป็นบวก งานที่ผ่านไปแล้วติดลบ', () => {
    expect(daysUntil('2026-12-19T12:00:00Z', now)).toBe(52);
    expect(daysUntil('2026-10-20T12:00:00Z', now)).toBe(-8);
  });
});

describe('year', () => {
  it('ไทยเป็น พ.ศ. เฉพาะตัวเลข อังกฤษเป็น ค.ศ.', () => {
    expect(year('2026-12-19T12:00:00Z', 'th')).toBe('2569');
    expect(year('2026-12-19T12:00:00Z', 'en')).toBe('2026');
  });
});
