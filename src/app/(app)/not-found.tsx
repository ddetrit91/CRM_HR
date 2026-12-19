import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import Lost from '@/components/Lost';

export default async function NotFound() {
  const t = await getTranslations('lost');
  return <Lost title={t('title')} text={t('text')}><Link href="/dashboard" className="btn btn-primary">{t('home')}</Link></Lost>;
}
