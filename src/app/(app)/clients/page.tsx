import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { requireAdmin } from '@/lib/auth';
import { listClients } from '@/lib/clients';

export default async function ClientsPage() {
  await requireAdmin();
  const t = await getTranslations('clients');
  const clients = await listClients();

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
        <Link href="/clients/new" className="btn btn-primary">+ {t('add')}</Link>
      </div>
      {clients.length === 0 ? (
        <p className="text-muted">{t('empty')}</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {clients.map((c) => (
            <li key={c.id} className="card flex flex-col gap-2 p-4">
              <div className="font-semibold">{c.name}</div>
              <a href={`tel:${c.phone.replace(/[^+\d]/g, '')}`} className="text-sm text-accent">{c.phone}</a>
              <div className="text-sm text-muted">{c.address}</div>
              <div className="mt-auto flex flex-wrap items-center gap-2 pt-2 text-sm">
                <Link href={`/clients/${c.id}`} className="btn btn-ghost !py-1">{t('edit')}</Link>
                <Link href={`/requests/new?client=${c.id}`} className="btn btn-ghost !py-1">+ {t('addRequest')}</Link>
                <span className="ml-auto text-muted">{t('requestsCount', { count: c.requestCount })}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
