'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

export default function PasswordInput(props: Omit<React.ComponentProps<'input'>, 'type' | 'className'>) {
  const t = useTranslations('login');
  const [show, setShow] = useState(false);
  const label = show ? t('hide') : t('show');
  return (
    <div className="relative">
      <input {...props} type={show ? 'text' : 'password'} className="input !pr-12" />
      <button type="button" onClick={() => setShow((v) => !v)} className="absolute inset-y-0 right-1 px-2.5 text-muted hover:text-text" aria-pressed={show} aria-label={label} title={label}>
        <svg viewBox="0 0 24 24" aria-hidden className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z" /><circle cx="12" cy="12" r="2.800" />
          {show && <path d="M4 20 20 4" />}
        </svg>
      </button>
    </div>
  );
}
