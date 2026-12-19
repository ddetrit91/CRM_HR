'use client';

import { useLayoutEffect } from 'react';

// Applies the saved theme (or the system one) before first paint to avoid a flash.
const SCRIPT = `try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

// The script works in server HTML. When the browser itself builds the page (a "not found" answer),
// scripts do not run, so the same choice is applied once more from the effect.
export default function ThemeScript({ nonce }: { nonce?: string }) {
  useLayoutEffect(() => {
    try {
      const saved = localStorage.getItem('theme');
      const dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
      document.documentElement.classList.toggle('dark', dark);
    } catch {} // storage is blocked: stay with the light theme
  }, []);
  const type = typeof window === 'undefined' ? 'text/javascript' : 'text/plain';
  return <script nonce={nonce} type={type} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
}
