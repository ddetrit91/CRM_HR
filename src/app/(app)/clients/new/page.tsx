import { getTranslations } from 'next-intl/server';
import { requireAdmin } from '@/lib/auth';
import ClientForm from '@/components/ClientForm';

export default async function NewClientPage() {
  await requireAdmin();
  const t = await getTranslations('clients');
  return (
    <section className="mx-auto max-w-6xl space-y-6">
      <h1 className="title">{t('newTitle')}</h1>
      <ClientForm client={null} />
    </section>
  );
}
