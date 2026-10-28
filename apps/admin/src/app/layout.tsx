import './globals.css';

import { type Metadata } from 'next';
import { IBM_Plex_Sans_Thai } from 'next/font/google';
import { type ReactNode } from 'react';

const sans = IBM_Plex_Sans_Thai({
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plex-thai',
});

export const metadata: Metadata = { title: 'Trion Next Admin', robots: { index: false } };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // suppressHydrationWarning: สคริปต์ด้านล่างใส่ data-admin-nav บน <html> ก่อน React hydrate
    <html lang="th" className={sans.variable} suppressHydrationWarning>
      <head>
        {/* สถานะเปิด/ปิดแถบเมนู (key เดียวกับหน้าเว็บ) ก่อนวาดหน้า กันแถบโผล่แล้วหายตอนโหลด — เหมือน apps/web [locale]/layout */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var s=localStorage.getItem('tn-admin-nav');if(s==='open'||s==='closed')document.documentElement.dataset.adminNav=s}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
