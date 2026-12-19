import { getLocale, getTranslations } from 'next-intl/server';
import { setLocaleAction } from '@/app/actions';

export default async function LocaleSwitch() {
  const current = await getLocale();
  const t = await getTranslations('nav');
  return (
    <form action={setLocaleAction} className="flex rounded-xl bg-surface-2 p-0.5" aria-label={t('language')}>
      {(['ru', 'uz'] as const).map((l) => (
        <button
          key={l}
          name="locale"
          value={l}
          aria-pressed={current === l}
          className={`min-h-9 rounded-[.65rem] px-2.5 text-sm font-medium transition-colors ${
            current === l ? 'bg-accent text-accent-fg' : 'text-muted hover:text-text'
          }`}
        >
          {l === 'ru' ? 'Ru' : 'Uz'}
        </button>
      ))}
    </form>
  );
}
