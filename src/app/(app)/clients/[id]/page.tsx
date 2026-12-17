import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireAdmin } from '@/lib/auth';
import { getClientById } from '@/lib/clients';
import ClientForm from '@/components/ClientForm';

export default async function EditClientPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const n = Number((await params).id);
  const client = Number.isInteger(n) ? await getClientById(n) : null;
  if (!client) notFound();
  const t = await getTranslations('clients');
  return (
    <section className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">{t('editTitle')}</h1>
      <ClientForm client={client} />
    </section>
  );
}
