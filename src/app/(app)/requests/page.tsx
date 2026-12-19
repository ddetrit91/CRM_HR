import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { requireWorking } from '@/lib/auth';
import { getClientById } from '@/lib/clients';
import { countByStatus, employeeOptions, listRequests, type RequestFilter } from '@/lib/requests';
import { REQUEST_STATUSES, isOverdue, isRequestStatus } from '@/lib/request-rules';
import { localDate } from '@/lib/time';
import { AssignSelect, FilterSelect } from '@/components/AutoSelect';
import { DueText } from '@/components/RequestMeta';
import RequestStatusBadge from '@/components/RequestStatusBadge';
import SearchList from '@/components/SearchList';

type Search = { status?: string; executor?: string; client?: string };
const positive = (v?: string) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : undefined);

export default async function RequestsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requireWorking();
  const isAdmin = user.role === 'admin';
  const sp = await searchParams;
  const t = await getTranslations('requests');
  const ts = await getTranslations('reqStatus');

  const status = isRequestStatus(sp.status) ? sp.status : undefined;
  // Employees only ever see their own requests; the other filters are for the manager.
  const base: Omit<RequestFilter, 'status'> = {};
  if (!isAdmin) base.onlyExecutor = user.id;
  else {
    base.executorId = sp.executor === 'none' ? 'none' : positive(sp.executor);
    base.clientId = positive(sp.client);
  }

  const [requests, counts, employees, client] = await Promise.all([
    listRequests({ ...base, status }),
    countByStatus(base),
    isAdmin ? employeeOptions() : Promise.resolve([]),
    base.clientId ? getClientById(base.clientId) : Promise.resolve(null),
  ]);
  const total = REQUEST_STATUSES.reduce((sum, s) => sum + counts[s], 0);
  const today = localDate(new Date());
  const late = requests.filter((r) => isOverdue(r.dueDate, r.status, today)).length;
  const executor = base.executorId === undefined ? '' : String(base.executorId);
  const filtered = !!status || !!executor || !!base.clientId;

  function href(next: { status?: string; executor?: string }) {
    const all = { status, executor, client: base.clientId && String(base.clientId), ...next };
    const q = new URLSearchParams(Object.entries(all).filter((e): e is [string, string] => !!e[1]));
    return q.size ? `/requests?${q}` : '/requests';
  }
  const staff = employees.map((e) => ({ value: String(e.id), text: e.fullName }));
  const filters = [{ value: '', text: t('anyExecutor') }, { value: 'none', text: t('unassigned') }, ...staff];

  const items = requests.map((r) => ({
    id: r.id,
    text: `${r.title} ${r.clientName} ${r.address} ${r.executorName ?? ''}`,
    node: (
      <div className="grid gap-x-8 gap-y-3 py-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div className="min-w-0">
          <Link href={`/requests/${r.id}`} className="link text-lg font-medium">{r.title}</Link>
          <div className="text-sm text-muted">{r.clientName}, {r.address}</div>
          <div className="mt-1.5 text-sm"><DueText request={r} today={today} /></div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <RequestStatusBadge status={r.status} />
          {isAdmin && (
            <AssignSelect requestId={r.id} value={String(r.executorId ?? '')} label={`${t('executor')}: ${r.title}`} options={[{ value: '', text: t('noExecutor') }, ...staff]} />
          )}
        </div>
      </div>
    ),
  }));

  return (
    <section className="mx-auto max-w-6xl space-y-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="title">{isAdmin ? t('title') : t('myTitle')}</h1>
          {late > 0 && <p className="mt-2 font-medium text-danger">{t('lateCount', { count: late })}</p>}
          {client && <p className="lead">{t('ofClient', { name: client.name })}</p>}
        </div>
        {isAdmin && <Link href="/requests/new" className="btn btn-primary">{t('add')}</Link>}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <nav className="flex flex-wrap items-center gap-2" aria-label={t('status')}>
          <Link href={href({ status: '' })} scroll={false} aria-current={status ? undefined : 'true'} className="num chip">{t('all')} <span className="opacity-70">{total}</span></Link>
          {REQUEST_STATUSES.map((s) => (
            <Link key={s} href={href({ status: s })} scroll={false} aria-current={status === s ? 'true' : undefined} className="num chip">{ts(s)} <span className="opacity-70">{counts[s]}</span></Link>
          ))}
        </nav>
        {isAdmin && (
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted">{t('filterExecutor')}</span>
            <FilterSelect value={executor} options={filters} label={t('filterExecutor')} hrefs={Object.fromEntries(filters.map((f) => [f.value, href({ executor: f.value })]))} />
          </div>
        )}
      </div>

      {requests.length > 0 ? (
        <SearchList items={items} label={t('search')} />
      ) : (
        <p className="text-lg">{filtered ? t('emptyFilter') : isAdmin ? t('emptyAll') : t('emptyMine')}</p>
      )}
      {filtered && <Link href="/requests" className="link inline-block">{t('reset')}</Link>}
    </section>
  );
}
