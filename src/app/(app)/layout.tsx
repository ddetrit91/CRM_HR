import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { requireUser } from '@/lib/auth';
import { logoutAction } from '@/app/actions';
import LocaleSwitch from '@/components/LocaleSwitch';
import ThemeToggle from '@/components/ThemeToggle';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const t = await getTranslations('nav');
  const app = await getTranslations('app');
  const roles = await getTranslations('roles');

  return (
    <div className="mx-auto min-h-dvh max-w-5xl px-4 pb-16">
      <header className="z-10 sm:sticky sm:top-0 -mx-4 mb-8 flex flex-wrap items-center gap-3 border-b border-border bg-bg/80 px-4 py-3 backdrop-blur">
        <Link href="/dashboard" className="mr-2 text-lg font-extrabold tracking-tight">{app('name')}</Link>
        <nav className="flex flex-wrap gap-1 text-sm font-medium">
          <Link href="/me" className="rounded-lg px-3 py-1.5 hover:bg-surface-2">{t('me')}</Link>
          <Link href="/dashboard" className="rounded-lg px-3 py-1.5 hover:bg-surface-2">{t('dashboard')}</Link>
          <Link href="/office" className="rounded-lg px-3 py-1.5 hover:bg-surface-2">{t('office')}</Link>
          <Link href="/map" className="rounded-lg px-3 py-1.5 hover:bg-surface-2">{t('map')}</Link>
          <Link href="/requests" className="rounded-lg px-3 py-1.5 hover:bg-surface-2">{t('requests')}</Link>
          {user.role === 'admin' && <Link href="/clients" className="rounded-lg px-3 py-1.5 hover:bg-surface-2">{t('clients')}</Link>}
          {user.role === 'admin' && <Link href="/reports" className="rounded-lg px-3 py-1.5 hover:bg-surface-2">{t('reports')}</Link>}
          <Link href="/employees" className="rounded-lg px-3 py-1.5 hover:bg-surface-2">{t('employees')}</Link>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden text-sm text-muted sm:inline" data-testid="whoami">
            {user.fullName} · {roles(user.role)}
          </span>
          <LocaleSwitch />
          <ThemeToggle />
          <form action={logoutAction}>
            <button className="btn btn-ghost !py-1.5 text-sm">{t('logout')}</button>
          </form>
        </div>
      </header>
      {children}
    </div>
  );
}
