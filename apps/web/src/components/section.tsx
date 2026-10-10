import { type ReactNode } from 'react';

import { Link } from '@/i18n/navigation';

export function Section({
  id,
  title,
  sub,
  href,
  hrefLabel,
  children,
}: {
  id?: string;
  title: string;
  sub?: string;
  href?: string;
  hrefLabel?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-title` : undefined} className="flex scroll-mt-24 flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id={id ? `${id}-title` : undefined} className="font-display text-2xl font-bold tracking-tight text-balance sm:text-3xl">
            {title}
          </h2>
          {sub ? <p className="text-sm text-muted">{sub}</p> : null}
        </div>
        {href && hrefLabel ? (
          <Link href={href} className="flex min-h-11 items-center rounded-full border border-primary px-4 text-sm font-semibold text-primary hover:bg-primary-soft">
            {hrefLabel} →
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}
