import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { requireWorking } from '@/lib/auth';
import { listEmployees } from '@/lib/employees';
import SearchList from '@/components/SearchList';
import Avatar from '@/components/Avatar';
import StatusBadge from '@/components/StatusBadge';

export default async function EmployeesPage() {
  const user = await requireWorking();
  const isAdmin = user.role === 'admin';
  const t = await getTranslations('employees');
  const roles = await getTranslations('roles');
  const people = await listEmployees();
  const items = people.map((p) => ({
    id: p.id,
    text: `${p.fullName} ${p.position} ${p.seatLabel ?? ''} ${isAdmin ? p.login : ''}`,
    node: (
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-8 gap-y-1 py-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_11rem]">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar id={p.id} female={p.gender === 'f'} status={p.status} className="size-12" />
          <div className="min-w-0">
          {isAdmin
            ? <Link href={`/employees/${p.id}`} className="link text-lg font-medium">{p.fullName}</Link>
            : <span className="text-lg font-medium">{p.fullName}</span>}
          <div className="text-sm text-muted">{p.position}{p.role === 'admin' && `, ${roles('admin').toLowerCase()}`}</div>
          </div>
        </div>
        <div className="justify-self-end md:order-last md:justify-self-start"><StatusBadge status={p.status} /></div>
        <div className="text-sm text-muted">{p.seatLabel ? `${t('seat')}: ${p.seatLabel}` : t('noSeat')}</div>
        <div className="truncate text-sm text-muted max-md:justify-self-end">{isAdmin && `${t('login')}: ${p.login}`}</div>
      </div>
    ),
  }));

  return (
    <section className="mx-auto max-w-6xl space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="title">{t('title')}</h1>
        {isAdmin && <Link href="/employees/new" className="btn btn-primary">{t('add')}</Link>}
      </div>
      <SearchList items={items} label={t('search')} />
    </section>
  );
}
