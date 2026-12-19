import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { requireUser } from '@/lib/auth';
import { logoutAction } from '@/app/actions';
import Avatar from '@/components/Avatar';
import LocaleSwitch from '@/components/LocaleSwitch';
import MobileMenu from '@/components/MobileMenu';
import NavLinks from '@/components/NavLinks';
import PageTransition from '@/components/PageTransition';
import PhoneTracker from '@/components/PhoneTracker';
import SubmitButton from '@/components/SubmitButton';
import ThemeToggle from '@/components/ThemeToggle';
import Toaster from '@/components/Toaster';

const ON_PHONE = ['dashboard', 'me', 'office', 'requests'];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const t = await getTranslations('nav');
  const app = await getTranslations('app');
  const roles = await getTranslations('roles');
  const ts = await getTranslations('status');
  const isAdmin = user.role === 'admin';
  const pages = ['dashboard', 'me', 'office', 'map', ...(isAdmin ? ['track'] : []), 'requests', ...(isAdmin ? ['clients', 'reports'] : []), 'employees']
    .map((p) => ({ href: `/${p}`, text: t(p) }));
  const onPhone = (l: { href: string }) => ON_PHONE.includes(l.href.slice(1));
  const logout = (
    <form action={logoutAction}>
      <SubmitButton className="btn btn-quiet text-sm">{t('logout')}</SubmitButton>
    </form>
  );
  const me = (
    <Link href="/me" className="flex items-center gap-2 text-sm leading-tight" title={ts(user.status)} data-testid="whoami">
      <Avatar id={user.id} female={user.gender === 'f'} status={user.status} className="size-9" />
      <span className="xl:hidden 2xl:block">
        {user.fullName}
        <span className="block text-muted">{roles(user.role)}, {ts(user.status).toLowerCase()}</span>
      </span>
    </Link>
  );

  return (
    <div className="mx-auto min-h-dvh max-w-[100rem] overflow-x-clip px-4 pb-32 lg:px-8 xl:pb-20">
      <a href="#content" className="skip btn btn-primary">{t('skip')}</a>
      <header className="bar">
        <Link href="/dashboard" className="brand">{app('name')}</Link>
        <NavLinks label={t('menu')} links={pages} />
        <div className="ml-auto hidden items-center gap-1 xl:flex">
          {me}
          <LocaleSwitch />
          <ThemeToggle />
          {logout}
        </div>
        <div className="ml-auto xl:hidden"><ThemeToggle /></div>
      </header>
      <main id="content" tabIndex={-1} className="pt-8 outline-none lg:pt-12">{user.phoneTracking && user.status !== 'off' && <PhoneTracker />}<PageTransition>{children}</PageTransition></main>
      <MobileMenu label={t('menu')} more={t('more')} close={t('close')} main={pages.filter(onPhone)} rest={pages.filter((l) => !onPhone(l))}>
        {me}
        <span className="ml-auto" />
        <LocaleSwitch />
        {logout}
      </MobileMenu>
      <Toaster />
    </div>
  );
}
