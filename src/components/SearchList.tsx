'use client';

import { useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';

type Item = { id: number; text: string; node: ReactNode };

// A list with a search box over it. Finds every typed word, in any order, while typing.
export default function SearchList({ items, label, className = 'rows' }: { items: Item[]; label: string; className?: string }) {
  const t = useTranslations('search');
  const [q, setQ] = useState('');
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const found = items.filter((i) => words.every((w) => i.text.toLowerCase().includes(w)));
  return (
    <div className="space-y-4">
      {items.length > 3 && (
        <div className="relative max-w-md">
          <svg viewBox="0 0 20 20" aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="9" cy="9" r="5.500" /><path d="m13.200 13.200 3.800 3.800" /></svg>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={label} aria-label={label} className="input !pl-10" />
        </div>
      )}
      <p aria-live="polite" className={words.length ? 'text-sm text-muted' : 'sr-only'}>{words.length ? t('found', { count: found.length }) : ''}</p>
      {found.length > 0 ? (
        <ul className={className}>{found.map((i) => <li key={i.id}>{i.node}</li>)}</ul>
      ) : (
        <p>
          {t('nothing', { q })}{' '}
          <button type="button" className="link" onClick={() => setQ('')}>{t('clear')}</button>
        </p>
      )}
    </div>
  );
}
