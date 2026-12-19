'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import SubmitButton from './SubmitButton';
import { useErrorFocus } from './useErrorFocus';
import { saveClientAction, type ClientFormState } from '@/app/crm-actions';
import type { CrmClient } from '@/lib/clients';
import MapPicker from './MapPicker';

export default function ClientForm({ client }: { client: CrmClient | null }) {
  const t = useTranslations('clients');
  const te = useTranslations('errors');
  const id = client?.id ?? null;
  const [state, action] = useActionState<ClientFormState, FormData>(saveClientAction, {});
  const v = state.values;
  const form = useErrorFocus(state);
  const err = state.errors ?? {};
  const field = (k: keyof typeof err) => (err[k] ? <p className="mt-1 text-sm text-danger" role="alert">{te(err[k] as string)}</p> : null);

  const lat = v ? Number(v.lat || NaN) : client?.lat;
  const lon = v ? Number(v.lon || NaN) : client?.lon;

  return (
    <form ref={form} action={action} className="card max-w-2xl space-y-5 p-6">
      {id !== null && <input type="hidden" name="id" value={id} />}
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">{t('name')}</span>
        <input name="name" defaultValue={v?.name ?? client?.name} required className="input" />
        {field('name')}
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">{t('phone')}</span>
        <input name="phone" type="tel" defaultValue={v?.phone ?? client?.phone} required className="input" placeholder="+998 90 000 00 00" />
        {field('phone')}
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">{t('address')}</span>
        <input name="address" defaultValue={v?.address ?? client?.address} required className="input" />
        {field('address')}
      </label>
      <div>
        <span className="mb-1.5 block text-sm font-medium">{t('onMap')}</span>
        {/* key remounts the map when the server returns the typed values */}
        <MapPicker key={`${lat}-${lon}`} lat={Number.isFinite(lat) ? lat : null} lon={Number.isFinite(lon) ? lon : null} />
        {field('point')}
      </div>
      <div className="flex gap-3">
        <SubmitButton>{t('save')}</SubmitButton>
        <Link href="/clients" className="btn btn-ghost">{t('cancel')}</Link>
      </div>
    </form>
  );
}
