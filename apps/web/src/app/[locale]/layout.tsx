import '../globals.css';

import { type Metadata, type Viewport } from 'next';
import { IBM_Plex_Sans_Thai } from 'next/font/google';
import { notFound } from 'next/navigation';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { type ReactNode } from 'react';

import { Providers } from '@/components/providers';
import { HeaderGate } from '@/components/header-gate';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { StaffNavCountsRoot } from '@/components/staff-nav-counts-root';
import { StaffSidebar } from '@/components/staff-sidebar';
import { routing } from '@/i18n/routing';
import { STAFF_NAV_KEY } from '@/lib/staff-nav-state';

const sans = IBM_Plex_Sans_Thai({
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plex-thai',
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  return {
    title: { default: t('title'), template: '%s · Trion Next' },
    description: t('description'),
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0f172a' },
  ],
};

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    // suppressHydrationWarning: สคริปต์ด้านล่างใส่ data-admin-nav บน <html> ก่อน React hydrate
    <html lang={locale} className={sans.variable} suppressHydrationWarning>
      <head>
        {/* สถานะเปิด/ปิดแถบเมนูทีมงาน (StaffSidebarToggle) ก่อนวาดหน้า กันแถบโผล่แล้วหายตอนโหลด */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var s=localStorage.getItem('${STAFF_NAV_KEY}');if(s==='open'||s==='closed')document.documentElement.dataset.adminNav=s}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-dvh overflow-x-clip antialiased">
        <NextIntlClientProvider>
          <Providers>
            {/* ทีมงาน: แถบเมนูหลังบ้านค้างทางซ้าย (จอ ≥1280px) — ลูกค้า/ผู้ชมทั่วไปไม่มีแถบ คอลัมน์ขวาเต็มจอเหมือนเดิม */}
            <StaffNavCountsRoot>
              <div className="flex">
                <HeaderGate>
                  <StaffSidebar />
                </HeaderGate>
                <div className="min-w-0 flex-1">
                  <HeaderGate>
                    <SiteHeader />
                  </HeaderGate>
                  <main id="main" className="mx-auto flex max-w-6xl flex-col gap-16 px-4 pt-8">
                    {children}
                  </main>
                  <HeaderGate>
                    <SiteFooter />
                  </HeaderGate>
                </div>
              </div>
            </StaffNavCountsRoot>
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
