import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getCurrentUser } from '@/lib/auth';
import LoginForm from '@/components/LoginForm';
import LocaleSwitch from '@/components/LocaleSwitch';
import ThemeToggle from '@/components/ThemeToggle';

export default async function LoginPage() {
  if (await getCurrentUser()) redirect('/dashboard');
  const t = await getTranslations('app');
  return (
    <main className="relative grid min-h-dvh place-items-center p-4">
      <div className="absolute right-4 top-4 flex items-center gap-2">
        <LocaleSwitch />
        <ThemeToggle />
      </div>
      <div className="flex w-full flex-col items-center gap-6">
        <div className="text-center">
          <div className="text-3xl font-extrabold tracking-tight">{t('name')}</div>
          <div className="mt-1 text-muted">{t('tagline')}</div>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
