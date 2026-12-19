import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireWorking } from '@/lib/auth';
import { listClients } from '@/lib/clients';
import { employeeOptions, getRequest } from '@/lib/requests';
import { localDate } from '@/lib/time';
import { EXECUTOR_STATUSES } from '@/lib/request-rules';
import { setMyRequestStatusAction } from '@/app/crm-actions';
import MapPicker from '@/components/MapPicker';
import RequestForm from '@/components/RequestForm';
import { DueText, PhoneLink } from '@/components/RequestMeta';
import RequestStatusBadge from '@/components/RequestStatusBadge';
import SubmitButton from '@/components/SubmitButton';
import ToastForm from '@/components/ToastForm';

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
    <section className="mx-auto max-w-6xl space-y-6">
      <div>
        <Link href="/requests" className="link text-sm text-muted">{t('back')}</Link>
        <h1 className="title mt-3">{request.title}</h1>
        <p className="mt-3 flex flex-wrap items-center gap-4"><RequestStatusBadge status={request.status} /><DueText request={request} today={localDate(new Date())} /></p>
      </div>

      <div className="grid items-start gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,42rem)_minmax(0,1fr)]">
      {isAdmin ? (
        <RequestForm request={request} clients={await listClients()} employees={await employeeOptions()} />
      ) : (
        <div className="max-w-2xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="text-lg font-medium">{request.clientName}</div>
            <PhoneLink phone={request.clientPhone} className="btn btn-primary num" />
          </div>
          {request.description && <p className="whitespace-pre-line">{request.description}</p>}
          <div className="space-y-2">
            <h2 className="heading">{t('setStatus')}</h2>
            <div className="flex flex-wrap gap-2">
              {EXECUTOR_STATUSES.map((s) => (
                <ToastForm key={s} action={setMyRequestStatusAction} done="statusChanged" values={{ name: ts(s) }}>
                  <input type="hidden" name="requestId" value={request.id} />
                  <input type="hidden" name="status" value={s} />
                  <SubmitButton className="chip" aria-pressed={request.status === s} disabled={request.status === s}>{ts(s)}</SubmitButton>
                </ToastForm>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="space-y-3">
        <h2 className="font-medium">{t('address')}: <span className="font-normal text-muted">{request.address}</span></h2>
        {request.lat != null && request.lon != null && <MapPicker lat={request.lat} lon={request.lon} readOnly />}
      </div>
      </div>
    </section>
  );
}
