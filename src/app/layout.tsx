import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { Onest, Unbounded } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale } from 'next-intl/server';
import ThemeScript from '@/components/ThemeScript';
import './globals.css';

export const metadata: Metadata = { title: 'Office CRM' };

// Downloaded once when the site is built and served by our own server: visitors never contact Google.
const text = Onest({ subsets: ['latin', 'latin-ext', 'cyrillic'], variable: '--font-text', display: 'swap' });
const display = Unbounded({ subsets: ['latin', 'latin-ext', 'cyrillic'], variable: '--font-display', display: 'swap' });

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <html lang={locale} className={`${text.variable} ${display.variable}`} suppressHydrationWarning>
      <head>
        <ThemeScript nonce={nonce} />
      </head>
      <body>
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
