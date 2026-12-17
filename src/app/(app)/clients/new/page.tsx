import { getTranslations } from 'next-intl/server';
import { requireAdmin } from '@/lib/auth';
import ClientForm from '@/components/ClientForm';

export default async function NewClientPage() {
  await requireAdmin();
  const t = await getTranslations('clients');
  return (
    <section className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">{t('newTitle')}</h1>
      <ClientForm client={null} />
    </section>
  );
}
