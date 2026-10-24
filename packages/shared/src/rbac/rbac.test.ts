import { describe, expect, it } from 'vitest';

import { hiddenModulesFor, MODULES, moduleAccess, teamModules } from './catalog.js';

import { ADMIN_ROLES, PERMISSIONS, accessOf, can, roleAccess } from './index.js';

describe('rbac (docs/06 §4)', () => {
  it('มี 2 role: SUPER_ADMIN และ ADMIN', () => {
    expect(ADMIN_ROLES).toEqual(['SUPER_ADMIN', 'ADMIN']);
  });

  it('SUPER_ADMIN มีทุกสิทธิ์', () => {
    for (const p of PERMISSIONS) expect(roleAccess('SUPER_ADMIN', p)).toEqual({ level: 'full' });
  });

  it('Admins & Settings มีแค่ SUPER_ADMIN', () => {
    for (const r of ADMIN_ROLES) expect(can([r], 'adminsSettings')).toBe(r === 'SUPER_ADMIN');
  });

  it('ADMIN ได้ทุกสิทธิ์ที่ OPS/Agent/Finance/Content/Support เดิมมีรวมกัน', () => {
    for (const p of PERMISSIONS.filter((x) => x !== 'adminsSettings'))
      expect(can(['ADMIN'], p)).toBe(true);
    expect(accessOf(['ADMIN'], 'requests')).toEqual({ level: 'full' });
    expect(accessOf(['ADMIN'], 'refundApprove')).toEqual({ level: 'full' });
  });

  it('ขอบเขตแบบจำกัดที่เหลือของ ADMIN', () => {
    expect(accessOf(['ADMIN'], 'agentConsole')).toEqual({
      level: 'limited',
      scope: 'ASSIGNED_ONLY',
    });
    expect(accessOf(['ADMIN'], 'bookingAccounts')).toEqual({
      level: 'limited',
      scope: 'NO_SECRET_READ',
    });
    expect(accessOf(['ADMIN'], 'auditLog')).toEqual({ level: 'limited', scope: 'READ_ONLY' });
  });

  it('หลาย role เลือกระดับสูงสุด; ไม่มี role = ไม่มีสิทธิ์', () => {
    expect(accessOf(['ADMIN', 'SUPER_ADMIN'], 'auditLog')).toEqual({ level: 'full' });
    expect(accessOf([], 'dashboard')).toEqual({ level: 'none' });
  });
});

describe('สิทธิ์การมองเห็นแบบทีม (ADMIN เห็นเฉพาะเมนูที่ทีมเปิดให้)', () => {
  const payouts = MODULES.find((m) => m.key === 'payouts')!;
  const all = teamModules().map((m) => m.key);

  it('เมนูที่ทีมเปิดได้ = เมนูที่ ADMIN มีสิทธิ์ (ไม่รวมทีมงาน/ตั้งค่า/สิทธิ์การมองเห็น)', () => {
    expect(all).toContain('payouts');
    expect(all).not.toContain('admins');
    expect(all).not.toContain('settings');
    expect(all).not.toContain('role-visibility');
  });

  it('ไม่มีทีม = ไม่เห็นเมนูหลังบ้านเลย; SUPER_ADMIN ไม่มีเมนูถูกซ่อน', () => {
    expect(hiddenModulesFor(['ADMIN'], [])).toEqual(all);
    expect(hiddenModulesFor(['SUPER_ADMIN'], [])).toEqual([]);
    expect(hiddenModulesFor(['ADMIN', 'SUPER_ADMIN'], [])).toEqual([]);
  });

  it('อยู่หลายทีม = เห็นรวมกัน; เมนูที่ทีมไม่ได้เปิด → ไม่มีสิทธิ์', () => {
    const hidden = hiddenModulesFor(['ADMIN'], ['orders', 'users', 'orders']);
    expect(hidden).not.toContain('orders');
    expect(hidden).not.toContain('users');
    expect(hidden).toContain('payouts');
    expect(moduleAccess(['ADMIN'], payouts, hidden).level).toBe('none');
    expect(moduleAccess(['ADMIN'], payouts, hiddenModulesFor(['ADMIN'], ['payouts'])).level).toBe(
      'full',
    );
  });
});
