'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import PasswordInput from './PasswordInput';
import SubmitButton from './SubmitButton';
import { useErrorFocus } from './useErrorFocus';
import { saveEmployeeAction, type EmployeeFormState } from '@/app/actions';
import type { Employee, Seat } from '@/lib/employees';

export default function EmployeeForm({ employee, seats, isMe = false }: { employee: Employee | null; seats: Seat[]; isMe?: boolean }) {
  const t = useTranslations('employees');
  const roles = useTranslations('roles');
  const te = useTranslations('errors');
  const id = employee?.id ?? null;
  const [state, action] = useActionState<EmployeeFormState, FormData>(saveEmployeeAction, {});
  const err = state.errors ?? {};
  const v = state.values;
  const form = useErrorFocus(state);

  const field = (k: keyof typeof err) =>
    err[k] ? <p className="mt-1 text-sm text-danger" role="alert">{te(err[k] as string)}</p> : null;

  return (
    <form ref={form} action={action} className="card max-w-xl space-y-5 p-6">
      {id !== null && <input type="hidden" name="id" value={id} />}
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">{t('name')}</span>
        <input name="fullName" defaultValue={v?.fullName ?? employee?.fullName} required className="input" />
        {field('fullName')}
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">{t('position')}</span>
        <input name="position" defaultValue={v?.position ?? employee?.position} required className="input" />
        {field('position')}
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">{t('login')}</span>
        <input
          name="login"
          defaultValue={v?.login ?? employee?.login}
          autoCapitalize="none"
          spellCheck={false}
          autoComplete="off"
          required
          className="input"
        />
        {field('login')}
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">{t('password')}</span>
        <PasswordInput
          name="password"
          autoComplete="new-password"
          required={id === null}
          placeholder={id === null ? t('passwordHintNew') : t('passwordHintEdit')}
        />
        {field('password')}
      </label>
      {isMe && (
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">{t('currentPassword')}</span>
          <PasswordInput name="currentPassword" autoComplete="current-password" placeholder={t('currentPasswordHint')} />
          {field('currentPassword')}
        </label>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">{t('role')}</span>
          <select name="role" defaultValue={v?.role ?? employee?.role ?? 'employee'} className="input">
            <option value="employee">{roles('employee')}</option>
            <option value="admin">{roles('admin')}</option>
          </select>
          {field('role')}
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">{t('language')}</span>
          <select name="language" defaultValue={v?.language ?? employee?.language ?? 'ru'} className="input">
            <option value="ru">Русский</option>
            <option value="uz">O‘zbekcha</option>
          </select>
        </label>
      </div>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">{t('gender')}</span>
        <select name="gender" defaultValue={v?.gender ?? employee?.gender ?? 'm'} className="input sm:max-w-xs">
          <option value="m">{t('male')}</option>
          <option value="f">{t('female')}</option>
        </select>
        {field('gender')}
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">{t('seat')}</span>
        <select name="seat" defaultValue={v?.seat ?? employee?.seatId ?? ''} className="input">
          <option value="">{t('noSeat')}</option>
          {seats.map((s) => {
            const taken = s.takenBy !== null && s.takenBy !== id;
            return (
              <option key={s.id} value={s.id} disabled={taken}>
                {s.label}{s.pc ? `, ${s.pc}` : ''}{taken ? ` (${t('seatTakenSuffix')})` : ''}
              </option>
            );
          })}
        </select>
        {field('seat')}
      </label>
      <div className="flex gap-3">
        <SubmitButton>{t('save')}</SubmitButton>
        <Link href="/employees" className="btn btn-ghost">{t('cancel')}</Link>
      </div>
    </form>
  );
}
