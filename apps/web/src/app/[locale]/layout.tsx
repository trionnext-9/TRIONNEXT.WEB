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
import { routing } from '@/i18n/routing';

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
    <html lang={locale} className={sans.variable}>
      <body className="min-h-dvh overflow-x-clip antialiased">
        <NextIntlClientProvider>
          <Providers>
            <HeaderGate>
              <SiteHeader />
            </HeaderGate>
            <main id="main" className="mx-auto flex max-w-6xl flex-col gap-16 px-4 pt-8">
              {children}
            </main>
            <HeaderGate>
              <SiteFooter />
            </HeaderGate>
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
