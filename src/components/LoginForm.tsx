'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { motion } from 'motion/react';
import PasswordInput from './PasswordInput';
import SubmitButton from './SubmitButton';
import { loginAction, type LoginState } from '@/app/actions';

export default function LoginForm() {
  const t = useTranslations('login');
  const te = useTranslations('errors');
  const [state, action] = useActionState<LoginState, FormData>(loginAction, {});
  const errorKey = state.error === 'invalid' ? 'invalidLogin' : state.error;

  return (
    <form action={action} className="w-full space-y-5">
      <div>
        <h2 className="heading">{t('title')}</h2>
        <p className="mt-1 text-sm text-muted">{t('subtitle')}</p>
      </div>

      <label className="block space-y-1.5">
        <span className="text-sm font-medium">{t('login')}</span>
        <input name="login" autoFocus autoComplete="username" defaultValue={state.login} autoCapitalize="none" spellCheck={false} required className="input" />
      </label>

      <label className="block space-y-1.5">
        <span className="text-sm font-medium">{t('password')}</span>
        <PasswordInput name="password" autoComplete="current-password" required />
      </label>

      {errorKey && (
        <motion.p
          role="alert"
          initial={{ opacity: 0, x: -6 }}
          animate={{ opacity: 1, x: 0 }}
          className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger"
        >
          {te(errorKey)}
        </motion.p>
      )}

      <SubmitButton className="btn btn-primary w-full !py-3">{t('submit')}</SubmitButton>
    </form>
  );
}
