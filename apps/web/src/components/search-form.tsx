import { getTranslations } from 'next-intl/server';

export async function SearchForm({ defaultValue, large = false, action }: { defaultValue?: string; large?: boolean; action: string }) {
  const t = await getTranslations('nav');
  return (
    <form role="search" action={action} className="flex w-full items-stretch gap-2">
      <label htmlFor={large ? 'q-large' : 'q'} className="sr-only">
        {t('searchPlaceholder')}
      </label>
      <input
        id={large ? 'q-large' : 'q'}
        name="q"
        type="search"
        defaultValue={defaultValue}
        placeholder={t('searchPlaceholder')}
        className={`w-full min-w-0 rounded-full border border-line bg-surface px-4 text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-primary ${large ? 'min-h-14 text-base' : 'min-h-11 text-sm'}`}
      />
      <button
        type="submit"
        className={`shrink-0 rounded-full bg-primary px-5 font-semibold text-primary-ink hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${large ? 'min-h-14' : 'min-h-11 text-sm'}`}
      >
        {t('search')}
      </button>
    </form>
  );
}
