'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';

type Item = { href: string; text: string };
const ICONS: Record<string, string> = {
  '/dashboard': 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm-6 9c0-3.500 2.500-6 6-6s6 2.500 6 6M16 5.300a3 3 0 0 1 0 5.400M17.500 14.400c2.700.6 4.500 2.800 4.500 5.600',
  '/me': 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.500 2',
  '/office': 'M3 8.500 12 4l9 4.500-9 4.500zM3 8.500V16l9 4.500 9-4.500V8.500M12 13v7.500',
  '/requests': 'M6 3.500h12v17H6zM9 8.500h6M9 12.500h6M9 16.500h3',
};
const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden className="size-6" fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);

// Phones: the four main pages are always under the thumb, the rest opens from "More".
export default function MobileMenu({ main, rest, label, more, close, children }: { main: Item[]; rest: Item[]; label: string; more: string; close: string; children: ReactNode }) {
  const path = usePathname();
  const sheet = useRef<HTMLDialogElement>(null);
  const on = (href: string) => path === href || path.startsWith(`${href}/`);
  useEffect(() => sheet.current?.close(), [path]);
  return (
    <>
      <nav aria-label={label} className="tabbar lg:hidden">
        {main.map((l) => <Link key={l.href} href={l.href} aria-current={on(l.href) ? 'page' : undefined}><Icon d={ICONS[l.href]} />{l.text}</Link>)}
        <button type="button" onClick={() => sheet.current?.showModal()} aria-haspopup="dialog" data-active={rest.some((l) => on(l.href)) || undefined}>
          <Icon d="M5 12h.01M12 12h.01M19 12h.01" />{more}
        </button>
      </nav>
      <dialog ref={sheet} className="dialog sheet" aria-label={more} onClick={(e) => e.target === e.currentTarget && sheet.current?.close()}>
        <ul className="rows">
          {rest.map((l) => <li key={l.href}><Link href={l.href} aria-current={on(l.href) ? 'page' : undefined} className="block py-3.5 text-lg aria-[current]:font-medium">{l.text}</Link></li>)}
        </ul>
        <div className="mt-5 flex flex-wrap items-center gap-2">{children}</div>
        <button type="button" className="btn btn-ghost mt-3 w-full" onClick={() => sheet.current?.close()}>{close}</button>
      </dialog>
    </>
  );
}
