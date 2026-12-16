'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';

export default function ThemeToggle() {
  const t = useTranslations('nav');
  const [dark, setDark] = useState(false);

  useEffect(() => setDark(document.documentElement.classList.contains('dark')), []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('theme', next ? 'dark' : 'light');
  }

  return (
    <button type="button" onClick={toggle} className="btn btn-ghost !px-3" aria-label={t('theme')} title={t('theme')}>
      <span aria-hidden>{dark ? '☀️' : '🌙'}</span>
    </button>
  );
}
