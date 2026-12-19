'use client';

import { useRouter } from 'next/navigation';
import { startTransition } from 'react';
import { useTranslations } from 'next-intl';
import Lost from '@/components/Lost';

export default function PageError({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations('lost');
  const router = useRouter();
  const retry = () => startTransition(() => { router.refresh(); reset(); });
  return (
    <Lost title={t('errorTitle')} text={t('errorText')}>
      <button type="button" className="btn btn-primary" onClick={retry}>{t('retry')}</button>
      <a href="/dashboard" className="btn btn-ghost">{t('home')}</a>
    </Lost>
  );
}
