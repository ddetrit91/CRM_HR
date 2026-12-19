'use client';

import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';
import { FLASH_COOKIE, parseFlash, type Flash, type ToastKey } from '@/lib/flash';

type Item = Flash & { id: number };
const BAD: ToastKey[] = ['failed', 'offline'];
const EVENT = 'office-toast';
let last = 0;

// Call from any client component: the notice appears at the bottom of the screen and goes away by itself.
export function toast(key: ToastKey, values?: Flash['values']) {
  window.dispatchEvent(new CustomEvent<Flash>(EVENT, { detail: { key, values } }));
}

export default function Toaster() {
  const t = useTranslations('toast');
  const path = usePathname();
  const [items, setItems] = useState<Item[]>([]);
  const close = useCallback((id: number) => setItems((v) => v.filter((i) => i.id !== id)), []);
  const show = useCallback((f: Flash) => {
    const id = ++last;
    setItems([{ ...f, id }]); // one at a time: the latest answer replaces the previous one
    setTimeout(() => close(id), BAD.includes(f.key) ? 9000 : 4500);
  }, [close]);

  useEffect(() => {
    const on = (e: Event) => show((e as CustomEvent<Flash>).detail);
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, [show]);

  // a message left by the server before it sent us to this page
  useEffect(() => {
    const raw = document.cookie.split('; ').find((c) => c.startsWith(`${FLASH_COOKIE}=`))?.slice(FLASH_COOKIE.length + 1);
    if (!raw) return;
    document.cookie = `${FLASH_COOKIE}=; path=/; max-age=0`;
    const f = parseFlash(raw);
    if (f && t.has(f.key)) show(f);
  }, [path, show, t]);

  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-24 z-[60] flex flex-col items-center gap-2 lg:bottom-8">
      {items.map((i) => (
        <div key={i.id} className={`toast ${BAD.includes(i.key) ? 'toast-bad' : ''}`}>
          <svg viewBox="0 0 20 20" aria-hidden className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {BAD.includes(i.key) ? <path d="M10 5.5v6M10 14.8v.1" /> : <path d="m4.5 10.5 3.700 3.700 7.300-8" />}
          </svg>
          <span>{t(i.key, i.values)}</span>
          <button type="button" onClick={() => close(i.id)} className="-mr-1 ml-1 grid size-8 place-items-center opacity-70 hover:opacity-100" aria-label={t('close')}>
            <svg viewBox="0 0 20 20" aria-hidden className="size-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="m5 5 10 10M15 5 5 15" /></svg>
          </button>
        </div>
      ))}
    </div>
  );
}
