import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { requireWorking } from '@/lib/auth';
import { countByStatus, employeeOptions, listRequests, type RequestFilter } from '@/lib/requests';
import { REQUEST_STATUSES, isOverdue, isRequestStatus } from '@/lib/request-rules';
import { localDate } from '@/lib/time';
import { assignRequestAction } from '@/app/crm-actions';
import RequestStatusBadge from '@/components/RequestStatusBadge';

type Search = { status?: string; executor?: string };

export default async function RequestsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requireWorking();
  const isAdmin = user.role === 'admin';
  const sp = await searchParams;
  const t = await getTranslations('requests');
  const ts = await getTranslations('reqStatus');

  const status = isRequestStatus(sp.status) ? sp.status : undefined;
  // Employees only ever see their own requests; the executor filter is for the manager.
  const base: Omit<RequestFilter, 'status'> = {};
  if (!isAdmin) base.onlyExecutor = user.id;
  else if (sp.executor === 'none') base.executorId = 'none';
  else if (Number.isInteger(Number(sp.executor)) && Number(sp.executor) > 0) base.executorId = Number(sp.executor);

  const [requests, counts, employees] = await Promise.all([
    listRequests({ ...base, status }),
    countByStatus(base),
    isAdmin ? employeeOptions() : Promise.resolve([]),
  ]);
  const total = REQUEST_STATUSES.reduce((sum, s) => sum + counts[s], 0);
  const today = localDate(new Date());
  const keepExecutor = sp.executor ? `&executor=${encodeURIComponent(sp.executor)}` : '';
  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${active ? 'border-accent bg-accent text-accent-fg' : 'border-border hover:bg-surface-2'}`;

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">{isAdmin ? t('title') : t('myTitle')}</h1>
        {isAdmin && <Link href="/requests/new" className="btn btn-primary">+ {t('add')}</Link>}
      </div>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('status')}>
        <Link href={`/requests${keepExecutor ? `?${keepExecutor.slice(1)}` : ''}`} className={chip(!status)}>{t('all')} · {total}</Link>
        {REQUEST_STATUSES.map((s) => (
          <Link key={s} href={`/requests?status=${s}${keepExecutor}`} className={chip(status === s)}>{ts(s)} · {counts[s]}</Link>
        ))}
      </div>

      {isAdmin && (
        <form method="get" className="flex flex-wrap items-end gap-2">
          {status && <input type="hidden" name="status" value={status} />}
          <label className="block text-sm">
            <span className="mb-1 block text-muted">{t('filterExecutor')}</span>
            <select name="executor" defaultValue={sp.executor ?? ''} className="input !w-auto">
              <option value="">{t('anyExecutor')}</option>
              <option value="none">{t('unassigned')}</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}
            </select>
          </label>
          <button className="btn btn-ghost">{t('apply')}</button>
        </form>
      )}

      {requests.length === 0 ? (
        <p className="text-muted">{t('empty')}</p>
      ) : (
        <ul className="space-y-3">
          {requests.map((r) => {
            const late = isOverdue(r.dueDate, r.status, today);
            return (
              <li key={r.id} className="card space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <Link href={`/requests/${r.id}`} className="font-semibold hover:text-accent">{r.title}</Link>
                    <div className="text-sm text-muted">{r.clientName} · {r.address}</div>
                  </div>
                  <RequestStatusBadge status={r.status} />
                </div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                  <span className={late ? 'font-semibold text-danger' : 'text-muted'}>
                    {t('due')}: {r.dueDate ?? t('noDue')}{late ? ` · ${t('overdue')}` : ''}
                  </span>
                  <span className="text-muted">{t('executor')}: <b className="text-text">{r.executorName ?? t('noExecutor')}</b></span>
                  {isAdmin && (
                    <form action={assignRequestAction} className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto">
                      <input type="hidden" name="requestId" value={r.id} />
                      <select name="executorId" defaultValue={r.executorId ?? ''} aria-label={t('executor')} className="input !w-auto !py-1.5">
                        <option value="">{t('noExecutor')}</option>
                        {employees.map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}
                      </select>
                      <button className="btn btn-ghost !py-1.5">{t('assign')}</button>
                      <Link href={`/requests/${r.id}`} className="btn btn-ghost !py-1.5">{t('edit')}</Link>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
