import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireUser } from '@/lib/auth';
import { hasWorkdayToday } from '@/lib/attendance';
import { getPlan } from '@/lib/office-plan';
import { lateMinutes } from '@/lib/time';
import { arriveAction } from '@/app/attendance-actions';
import OfficePlan from '@/components/OfficePlan';

// Shown after login until the employee presses "I have arrived".
export default async function ArrivePage() {
  const user = await requireUser();
  if (user.role !== 'employee' || user.status !== 'off' || (await hasWorkdayToday(user.id))) redirect('/me');
  const t = await getTranslations('arrive');
  const plan = await getPlan();
  const late = lateMinutes(new Date());
  const seat = plan.seats.find((s) => s.occupant?.id === user.id);

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{t('title', { name: user.fullName.split(' ')[0] })}</h1>
        <p className="mt-1 text-muted">{t('intro')}</p>
      </div>

      <div className="card space-y-1 p-5">
        <div className="text-sm text-muted">{t('yourSeat')}</div>
        <div className="text-2xl font-bold" data-testid="my-seat">
          {seat ? `${seat.label}${seat.pc ? ` · ${seat.pc}` : ''}` : t('noSeat')}
        </div>
      </div>

      {late > 0 && (
        <p role="status" className="rounded-lg bg-warn/10 px-3 py-2 text-sm text-warn">{t('lateWarning', { minutes: late })}</p>
      )}

      <form action={arriveAction}>
        <button className="btn btn-primary w-full !py-5 text-xl">{t('button')}</button>
      </form>

      {seat && <OfficePlan plan={plan} meId={user.id} />}
    </section>
  );
}
