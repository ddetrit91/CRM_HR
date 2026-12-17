import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireWorking } from '@/lib/auth';
import { listClients } from '@/lib/clients';
import { employeeOptions, getRequest } from '@/lib/requests';
import { EXECUTOR_STATUSES } from '@/lib/request-rules';
import { setMyRequestStatusAction } from '@/app/crm-actions';
import MapPicker from '@/components/MapPicker';
import RequestForm from '@/components/RequestForm';
import RequestStatusBadge from '@/components/RequestStatusBadge';

export default async function RequestPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireWorking();
  const n = Number((await params).id);
  const request = Number.isInteger(n) ? await getRequest(n) : null;
  const isAdmin = user.role === 'admin';
  // Others cannot even tell that someone else's request exists.
  if (!request || (!isAdmin && request.executorId !== user.id)) notFound();
  const t = await getTranslations('requests');
  const ts = await getTranslations('reqStatus');

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold tracking-tight">{isAdmin ? t('editTitle') : request.title}</h1>
        <RequestStatusBadge status={request.status} />
      </div>

      {isAdmin ? (
        <RequestForm request={request} clients={await listClients()} employees={await employeeOptions()} />
      ) : (
        <div className="card max-w-2xl space-y-3 p-6">
          <div><span className="text-sm text-muted">{t('client')}</span><div className="font-medium">{request.clientName} · {request.clientPhone}</div></div>
          <div><span className="text-sm text-muted">{t('description')}</span><div className="whitespace-pre-line">{request.description || '—'}</div></div>
          <div><span className="text-sm text-muted">{t('due')}</span><div>{request.dueDate ?? t('noDue')}</div></div>
          <form action={setMyRequestStatusAction} className="flex flex-wrap gap-2 pt-2">
            <input type="hidden" name="requestId" value={request.id} />
            {EXECUTOR_STATUSES.map((s) => (
              <button key={s} name="status" value={s} disabled={request.status === s} className="btn btn-ghost disabled:opacity-50">{ts(s)}</button>
            ))}
          </form>
        </div>
      )}

      <div className="max-w-2xl space-y-2">
        <h2 className="font-semibold">{t('address')}: <span className="font-normal text-muted">{request.address}</span></h2>
        {request.lat != null && request.lon != null && <MapPicker lat={request.lat} lon={request.lon} readOnly />}
      </div>
    </section>
  );
}
