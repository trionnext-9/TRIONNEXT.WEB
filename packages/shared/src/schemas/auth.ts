import { z } from 'zod';

/** เวอร์ชันข้อกำหนด/นโยบายความเป็นส่วนตัวที่ผู้ใช้ยอมรับตอนสมัคร (บันทึกใน Consent) — เปลี่ยนเมื่อแก้หน้า legal */
export const LEGAL_VERSION = '2026-10';

export const PASSWORD_MIN = 8;

export const RegisterSchema = z.object({
  displayName: z.string().trim().min(1).max(50),
  email: z.email().max(254).transform((v) => v.trim().toLowerCase()),
  password: z.string().min(PASSWORD_MIN).max(128),
  /** ต้องยอมรับข้อกำหนดและนโยบายความเป็นส่วนตัว */
  acceptTerms: z.literal(true),
});
export type RegisterInput = z.infer<typeof RegisterSchema>;

export const LoginSchema = z.object({
  email: z.email().max(254).transform((v) => v.trim().toLowerCase()),
  password: z.string().min(1).max(128),
});
export type LoginInput = z.infer<typeof LoginSchema>;
