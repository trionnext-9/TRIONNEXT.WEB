import type { NextConfig } from 'next';

/**
 * หลังบ้านเป็น "zone" แยกของโดเมนเดียวกับหน้าเว็บ (Next.js Multi-Zones):
 * ผู้ใช้เข้าทาง WEB_URL/admin — หน้าเว็บ rewrite /admin/* มาที่แอปนี้ (ADMIN_INTERNAL_URL)
 * ตอนขึ้นจริงจะแยกโดเมน (admin.trionnext.com) ก็ได้ โดยเปลี่ยนแค่ env
 */
const webHost = new URL(process.env.WEB_URL ?? 'http://localhost:3000').host;

const config: NextConfig = {
  basePath: '/admin',
  transpilePackages: ['@trionnext/ui'],
  poweredByHeader: false,
  // ซ่อนปุ่ม "N" (Next.js Dev Tools) มุมจอตอน dev — ถ้ามี error จริง Next.js ยังแจ้งเหมือนเดิม
  devIndicators: false,
  experimental: {
    // ฟอร์ม (server actions) ถูกส่งผ่านโดเมนหน้าเว็บ ต้องอนุญาต origin นั้น ไม่งั้นถูกปฏิเสธเป็น CSRF
    serverActions: { allowedOrigins: [webHost] },
  },
};

export default config;
