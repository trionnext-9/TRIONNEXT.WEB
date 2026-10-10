import { getTranslations, setRequestLocale } from 'next-intl/server';

import { api } from '@/lib/api';

interface Faq {
  id: string;
  category: 'agent' | 'rental' | 'resale';
  title: string;
  body: string;
}

export async function generateMetadata() {
  const t = await getTranslations('help');
  return { title: t('title') };
}

export default async function HelpPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('help');
  const faqs = await api<Faq[]>('/content/faq');
  const groups = (['agent', 'rental', 'resale'] as const).map((c) => [c, faqs.filter((f) => f.category === c)] as const);
  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <h1 className="font-display text-3xl font-bold">{t('title')}</h1>
      {groups.map(([cat, items]) =>
        items.length === 0 ? null : (
          <section key={cat} aria-labelledby={`faq-${cat}`} className="flex flex-col gap-3">
            <h2 id={`faq-${cat}`} className="font-display text-xl font-bold">
              {t(cat)}
            </h2>
            <div className="divide-y divide-line rounded-lg border border-line bg-surface">
              {items.map((f) => (
                <details key={f.id} className="group p-4">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                    {f.title}
                    <span aria-hidden className="font-mono text-muted transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-2 max-w-[65ch] text-sm text-muted">{f.body}</p>
                </details>
              ))}
            </div>
          </section>
        ),
      )}
    </div>
  );
}
