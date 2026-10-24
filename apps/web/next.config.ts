import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const config: NextConfig = {
  transpilePackages: ['@trionnext/ui'],
  poweredByHeader: false,
  // ให้ Next.js เตือนเมื่อเวอร์ชันที่ติดตั้งมีช่องโหว่ความปลอดภัย (ค่าเริ่มต้นของ Next.js อยู่แล้ว ระบุไว้ให้ชัด)
  experimental: { agentUpgrade: 'security' },
  // หลังบ้านใช้พอร์ต/โดเมนเดียวกับหน้าเว็บ: /admin/* ส่งต่อไปแอป apps/admin (Next.js Multi-Zones)
  async rewrites() {
    const admin = process.env.ADMIN_INTERNAL_URL ?? 'http://localhost:3001';
    return [
      { source: '/admin', destination: `${admin}/admin` },
      { source: '/admin/:path+', destination: `${admin}/admin/:path+` },
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
  // ซ่อนปุ่ม "N" (Next.js Dev Tools) มุมจอตอน dev — ถ้ามี error จริง Next.js ยังแจ้งเหมือนเดิม
  devIndicators: false,
};

export default withNextIntl(config);
