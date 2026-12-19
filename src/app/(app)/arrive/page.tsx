import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireUser } from '@/lib/auth';
import { hasWorkdayToday } from '@/lib/attendance';
import { getPlan } from '@/lib/office-plan';
import { spanText } from '@/lib/span';
import { lateMinutes, localTime } from '@/lib/time';
import { arriveAction } from '@/app/attendance-actions';
import OfficeClock from '@/components/OfficeClock';
import OfficePlan from '@/components/OfficePlan';
import { Layer, Stage } from '@/components/Parallax';
import SubmitButton from '@/components/SubmitButton';

// Shown after login until the employee presses "I have arrived".
export default async function ArrivePage() {
  const user = await requireUser();
  if (user.role !== 'employee' || user.status !== 'off' || (await hasWorkdayToday(user.id))) redirect('/me');
  const t = await getTranslations('arrive');
  const me = await getTranslations('me');
  const plan = await getPlan();
  const late = lateMinutes(new Date());
  const seat = plan.seats.find((s) => s.occupant?.id === user.id);

  return (
    <section className="grid gap-x-10 gap-y-8 lg:grid-cols-[23rem_minmax(0,1fr)]">
      <div className="space-y-6 lg:pt-10">
        <div>
          <h1 className="title">{t('title', { name: user.fullName.split(' ')[0] })}</h1>
          <p className="lead">{t('intro')}</p>
        </div>
        <p className="text-lg" data-testid="my-seat">
          {seat ? `${t('seatLine', { seat: seat.label })}${seat.pc ? `, ${seat.pc}` : ''}` : t('noSeat')}
        </p>
        {late > 0 && <p role="status" className="note note-warn text-warn">{t('lateWarning', { span: spanText(me, late) })}</p>}
        {user.phoneTracking && <p className="note text-sm text-muted">{t('phoneTracking')}</p>}
        <form action={arriveAction}>
          <SubmitButton className="btn btn-primary w-full !py-5 text-xl">{t('button')}</SubmitButton>
        </form>
      </div>
      <Stage className="min-w-0">
        <Layer depth={-24} className="-mb-[6%] flex justify-end lg:-mb-[17%]"><OfficeClock initial={localTime(new Date())} /></Layer>
        {seat && <Layer depth={-60} className="relative"><OfficePlan plan={plan} meId={user.id} /></Layer>}
      </Stage>
    </section>
  );
}
