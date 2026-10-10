import { defineRouting } from 'next-intl/routing';

// ไทยเป็นค่าเริ่มต้นไม่มี prefix, อังกฤษใช้ /en/... (docs/01-sitemap.md)
export const routing = defineRouting({
  locales: ['th', 'en'],
  defaultLocale: 'th',
  localePrefix: 'as-needed',
});

export type Locale = (typeof routing.locales)[number];
