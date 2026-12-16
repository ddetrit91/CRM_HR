'use client';

import { useActionState, useState } from 'react';
import { useTranslations } from 'next-intl';
import { motion } from 'motion/react';
import { loginAction, type LoginState } from '@/app/actions';

export default function LoginForm() {
  const t = useTranslations('login');
  const te = useTranslations('errors');
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, {});
  const [show, setShow] = useState(false);
  const errorKey = state.error === 'invalid' ? 'invalidLogin' : state.error;

  return (
    <motion.form
      action={action}
      initial={{ opacity: 0, y: 24, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 160, damping: 20 }}
      className="card w-full max-w-sm space-y-5 p-7 shadow-xl"
    >
      <div>
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <p className="mt-1 text-sm text-muted">{t('subtitle')}</p>
      </div>

      <label className="block space-y-1.5">
        <span className="text-sm font-medium">{t('login')}</span>
        <input name="login" autoComplete="username" autoCapitalize="none" spellCheck={false} required className="input" />
      </label>

      <label className="block space-y-1.5">
        <span className="text-sm font-medium">{t('password')}</span>
        <div className="relative">
          <input
            name="password"
            type={show ? 'text' : 'password'}
            autoComplete="current-password"
            required
            className="input pr-12"
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            className="absolute inset-y-0 right-2 px-2 text-sm text-muted hover:text-text"
            aria-label={show ? t('hide') : t('show')}
            title={show ? t('hide') : t('show')}
          >
            {show ? '🙈' : '👁'}
          </button>
        </div>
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

      <button className="btn btn-primary w-full" disabled={pending}>
        {pending ? '…' : t('submit')}
      </button>
    </motion.form>
  );
}
