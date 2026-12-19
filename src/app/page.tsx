import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getCurrentUser } from '@/lib/auth';
import { DESK_HOURS } from '@/lib/example-day';
import { generateRandomPlan } from '@/lib/plan-layout';
import { seededRng } from '@/lib/sim-movement';
import LoginForm from '@/components/LoginForm';
import LocaleSwitch from '@/components/LocaleSwitch';
import OfficeDay from '@/components/OfficeDay';
import ThemeToggle from '@/components/ThemeToggle';

// A made-up office for the picture: nobody sees the real plan or real people before signing in.
const EXAMPLE = generateRandomPlan(seededRng(7));
const seats = EXAMPLE.seats.map((s, i) => ({
  ...s,
  occupant: i < DESK_HOURS.length ? { id: i + 1, fullName: '', position: '', status: 'off' as const, female: i % 2 === 1 } : null,
}));

export default async function LoginPage() {
  if (await getCurrentUser()) redirect('/dashboard');
  const t = await getTranslations('app');
  return (
    <main className="lg:grid lg:grid-cols-[minmax(24rem,30rem)_minmax(0,1fr)]">
      <div className="flex flex-col px-5 py-5 lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto lg:px-10">
        <div className="flex items-center gap-1">
          <span className="brand mr-auto">{t('name')}</span>
          <LocaleSwitch />
          <ThemeToggle />
        </div>
        <div className="my-auto w-full max-w-sm space-y-10 py-12">
          <h1 className="title !text-[clamp(1.9rem,3vw,2.7rem)]">{t('tagline')}</h1>
          <LoginForm />
        </div>
        <p className="text-sm text-muted">{t('scroll')}</p>
      </div>
      <OfficeDay seats={seats} zones={EXAMPLE.zones} label={t('picture')} />
    </main>
  );
}
