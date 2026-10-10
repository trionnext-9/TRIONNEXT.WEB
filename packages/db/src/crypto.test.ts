import { randomBytes } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { Keyring } from './crypto.js';

const key = () => randomBytes(32).toString('base64');

describe('Keyring', () => {
  it('round-trips and supports rotation', () => {
    const k1 = key();
    const old = new Keyring(`k1:${k1}`, 'T');
    const cipher = old.encrypt('1103700000001');
    expect(cipher).not.toContain('1103700000001');
    const rotated = new Keyring(`k2:${key()},k1:${k1}`, 'T');
    expect(rotated.decrypt(cipher)).toBe('1103700000001');
    expect(rotated.encrypt('x').startsWith('k2.')).toBe(true);
  });

  it('detects tampering', () => {
    const ring = new Keyring(`k1:${key()}`, 'T');
    const parts = ring.encrypt('secret').split('.');
    parts[3] = Buffer.from('tampered').toString('base64url');
    expect(() => ring.decrypt(parts.join('.'))).toThrow();
  });
});
