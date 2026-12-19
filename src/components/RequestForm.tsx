'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import SubmitButton from './SubmitButton';
import { useErrorFocus } from './useErrorFocus';
import { saveRequestAction, type RequestFormState } from '@/app/crm-actions';
import { REQUEST_STATUSES } from '@/lib/request-rules';
import type { CrmRequest } from '@/lib/requests';

type Props = {
  request: CrmRequest | null;
  clients: { id: number; name: string }[];
  employees: { id: number; fullName: string }[];
  presetClientId?: number;
};

export default function RequestForm({ request, clients, employees, presetClientId }: Props) {
  const t = useTranslations('requests');
  const ts = useTranslations('reqStatus');
  const te = useTranslations('errors');
  const id = request?.id ?? null;
  const [state, action] = useActionState<RequestFormState, FormData>(saveRequestAction, {});
  const v = state.values;
  const form = useErrorFocus(state);
  const err = state.errors ?? {};
  const field = (k: keyof typeof err) => (err[k] ? <p className="mt-1 text-sm text-danger" role="alert">{te(err[k] as string)}</p> : null);

  return (
    <form ref={form} action={action} className="card max-w-2xl space-y-5 p-6">
      {id !== null && <input type="hidden" name="id" value={id} />}
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">{t('client')}</span>
        <select name="clientId" defaultValue={v?.clientId ?? request?.clientId ?? presetClientId ?? ''} required className="input">
          <option value="" disabled>—</option>
          {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {field('client')}
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">{t('titleField')}</span>
        <input name="title" defaultValue={v?.title ?? request?.title} required className="input" />
        {field('title')}
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">{t('description')}</span>
        <textarea name="description" rows={4} defaultValue={v?.description ?? request?.description} className="input" />
        {field('description')}
      </label>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">{t('executor')}</span>
          <select name="executorId" defaultValue={v?.executorId ?? request?.executorId ?? ''} className="input">
            <option value="">{t('noExecutor')}</option>
            {employees.map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}
          </select>
          {field('executor')}
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">{t('status')}</span>
          <select name="status" defaultValue={v?.status ?? request?.status ?? 'new'} className="input">
            {REQUEST_STATUSES.map((s) => <option key={s} value={s}>{ts(s)}</option>)}
          </select>
          {field('status')}
        </label>
      </div>
      <label className="block sm:max-w-xs">
        <span className="mb-1.5 block text-sm font-medium">{t('due')}</span>
        <input name="dueDate" type="date" defaultValue={v?.dueDate ?? request?.dueDate ?? ''} className="input" />
        {field('due')}
      </label>
      <div className="flex gap-3">
        <SubmitButton>{t('save')}</SubmitButton>
        <Link href="/requests" className="btn btn-ghost">{t('cancel')}</Link>
      </div>
    </form>
  );
}
