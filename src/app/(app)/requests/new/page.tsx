import { getTranslations } from 'next-intl/server';
import { requireAdmin } from '@/lib/auth';
import { listClients } from '@/lib/clients';
import { employeeOptions } from '@/lib/requests';
import RequestForm from '@/components/RequestForm';

export default async function NewRequestPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  await requireAdmin();
  const t = await getTranslations('requests');
  const preset = Number((await searchParams).client);
  return (
    <section className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">{t('newTitle')}</h1>
      <RequestForm
        request={null}
        clients={await listClients()}
        employees={await employeeOptions()}
        presetClientId={Number.isInteger(preset) && preset > 0 ? preset : undefined}
      />
    </section>
  );
}
