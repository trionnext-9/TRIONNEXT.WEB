import { describe, expect, it } from 'vitest';

import { ADMIN_ROLES, PERMISSIONS, accessOf, can, roleAccess } from './index.js';

describe('rbac (docs/06 §4)', () => {
  it('SUPER_ADMIN มีทุกสิทธิ์', () => {
    for (const p of PERMISSIONS) expect(roleAccess('SUPER_ADMIN', p)).toEqual({ level: 'full' });
  });

  it('Admins & Settings มีแค่ SUPER_ADMIN', () => {
    for (const r of ADMIN_ROLES) expect(can([r], 'adminsSettings')).toBe(r === 'SUPER_ADMIN');
  });

  it('AGENT เห็นเฉพาะงานที่ได้รับมอบหมาย และไม่เห็นการเงิน/KYC', () => {
    expect(accessOf(['AGENT'], 'agentConsole')).toEqual({
      level: 'limited',
      scope: 'ASSIGNED_ONLY',
    });
    expect(accessOf(['AGENT'], 'requests')).toEqual({ level: 'limited', scope: 'ASSIGNED_ONLY' });
    for (const p of [
      'kyc',
      'orders',
      'refundCreate',
      'refundApprove',
      'finance',
      'auditLog',
    ] as const) {
      expect(can(['AGENT'], p)).toBe(false);
    }
  });

  it('Maker–Checker: SUPPORT สร้างคำขอคืนเงินได้ แต่อนุมัติไม่ได้ — FINANCE อนุมัติได้', () => {
    expect(can(['SUPPORT'], 'refundCreate')).toBe(true);
    expect(can(['SUPPORT'], 'refundApprove')).toBe(false);
    expect(can(['FINANCE'], 'refundApprove')).toBe(true);
    expect(can(['OPS'], 'refundApprove')).toBe(false);
  });

  it('ตรวจผลการกดบัตร (checker) เป็นของ OPS ไม่ใช่ AGENT', () => {
    expect(can(['OPS'], 'resultReview')).toBe(true);
    expect(can(['AGENT'], 'resultReview')).toBe(false);
  });

  it('หลาย role เลือกระดับสูงสุด', () => {
    expect(accessOf(['SUPPORT', 'OPS'], 'users')).toEqual({ level: 'full' });
    expect(accessOf(['CONTENT', 'SUPPORT'], 'rentals')).toEqual({
      level: 'limited',
      scope: 'CATALOG_ONLY',
    });
    expect(accessOf([], 'dashboard')).toEqual({ level: 'none' });
  });

  it('บัตรทั้งหมด (Tickets): OPS แก้ได้, SUPPORT ดูอย่างเดียว, role อื่นไม่เห็น', () => {
    expect(ADMIN_ROLES.filter((r) => can([r], 'tickets'))).toEqual([
      'SUPER_ADMIN',
      'OPS',
      'SUPPORT',
    ]);
    expect(accessOf(['OPS'], 'tickets')).toEqual({ level: 'full' });
    expect(accessOf(['SUPPORT'], 'tickets')).toEqual({ level: 'limited', scope: 'VIEW_ONLY' });
  });
});
