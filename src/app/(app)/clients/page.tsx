import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { requireAdmin } from '@/lib/auth';
import { listClients } from '@/lib/clients';
import { PhoneLink } from '@/components/RequestMeta';
import SearchList from '@/components/SearchList';

export default async function ClientsPage() {
  await requireAdmin();
  const t = await getTranslations('clients');
  const clients = await listClients();
  const items = clients.map((c) => ({
    id: c.id,
    text: `${c.name} ${c.phone} ${c.phone.replace(/\D/g, '')} ${c.address}`,
    node: (
      <div className="grid gap-x-8 gap-y-2 py-5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto] md:items-center">
        <div className="min-w-0">
          <Link href={`/clients/${c.id}`} className="link text-lg font-medium">{c.name}</Link>
          <div className="text-sm text-muted">{c.address}</div>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
          <PhoneLink phone={c.phone} />
          {c.requestCount > 0
            ? <Link href={`/requests?client=${c.id}`} className="num link text-sm">{t('requestsCount', { count: c.requestCount })}</Link>
            : <span className="num text-sm text-muted">{t('requestsCount', { count: 0 })}</span>}
        </div>
        <Link href={`/requests/new?client=${c.id}`} className="btn btn-ghost justify-self-start">{t('addRequest')}</Link>
      </div>
    ),
  }));

  return (
    <section className="mx-auto max-w-6xl space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="title">{t('title')}</h1>
        <Link href="/clients/new" className="btn btn-primary">{t('add')}</Link>
      </div>
      {clients.length === 0 ? <p className="text-lg">{t('empty')}. {t('firstStep')}</p> : <SearchList items={items} label={t('search')} />}
    </section>
  );
}
