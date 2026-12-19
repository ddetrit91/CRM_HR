'use client';

import { useTranslations } from 'next-intl';

export default function ThemeToggle() {
  const t = useTranslations('nav');

  function toggle(e: React.MouseEvent<HTMLButtonElement>) {
    const html = document.documentElement;
    const next = !html.classList.contains('dark');
    const apply = () => {
      html.classList.toggle('dark', next);
      localStorage.setItem('theme', next ? 'dark' : 'light');
    };
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return apply();
    // evening or morning spreads over the page from the button
    const box = e.currentTarget.getBoundingClientRect();
    html.style.setProperty('--flip-x', `${box.left + box.width / 2}px`);
    html.style.setProperty('--flip-y', `${box.top + box.height / 2}px`);
    html.dataset.flip = '';
    document.startViewTransition(apply).finished.finally(() => delete html.dataset.flip);
  }

  return (
    <button type="button" onClick={toggle} className="btn btn-quiet !px-2.5" aria-label={t('theme')} title={t('theme')}>
      <svg viewBox="0 0 24 24" aria-hidden className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <g className="dark:hidden"><path d="M20 14.5A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z" /></g>
        <g className="hidden dark:block"><circle cx="12" cy="12" r="4" /><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400" /></g>
      </svg>
    </button>
  );
}
