import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

/**
 * AES-256-GCM แบบมี key id (rotate ได้)
 * keyring format: "kid:base64key,kid2:base64key" — key แรกใช้เข้ารหัส, ทุก key ใช้ถอดรหัส
 * ciphertext format: "kid.iv.tag.data" (base64url)
 * FIELD_ENCRYPTION_KEYS ใช้กับข้อมูลส่วนบุคคล, VAULT_ENCRYPTION_KEYS ใช้กับ credential — ห้ามใช้ key ข้ามกัน
 */
export class Keyring {
  private readonly keys = new Map<string, Buffer>();
  private readonly activeKid: string;

  constructor(spec: string | undefined, name: string) {
    if (!spec) throw new Error(`${name} is not set`);
    for (const entry of spec.split(',')) {
      const [kid, b64] = entry.trim().split(':');
      if (!kid || !b64) throw new Error(`${name}: invalid entry`);
      const key = Buffer.from(b64, 'base64');
      if (key.length !== 32) throw new Error(`${name}: key ${kid} must be 32 bytes`);
      this.keys.set(kid, key);
    }
    const first = spec.split(',')[0]?.split(':')[0];
    if (!first) throw new Error(`${name}: empty keyring`);
    this.activeKid = first;
  }

  encrypt(plaintext: string): string {
    const key = this.keys.get(this.activeKid);
    if (!key) throw new Error('active key missing');
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const data = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    return [this.activeKid, iv, cipher.getAuthTag(), data]
      .map((p) => (typeof p === 'string' ? p : p.toString('base64url')))
      .join('.');
  }

  decrypt(ciphertext: string): string {
    const [kid, iv, tag, data] = ciphertext.split('.');
    if (!kid || !iv || !tag || data === undefined) throw new Error('invalid ciphertext');
    const key = this.keys.get(kid);
    if (!key) throw new Error(`unknown key id ${kid}`);
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]).toString('utf8');
  }
}

export const fieldKeyring = () => new Keyring(process.env.FIELD_ENCRYPTION_KEYS, 'FIELD_ENCRYPTION_KEYS');
export const vaultKeyring = () => new Keyring(process.env.VAULT_ENCRYPTION_KEYS, 'VAULT_ENCRYPTION_KEYS');
