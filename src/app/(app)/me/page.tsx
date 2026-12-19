import { getTranslations } from 'next-intl/server';
import { requireWorking } from '@/lib/auth';
import { getWorkdays, listOpenRequests } from '@/lib/attendance';
import { localDate, localTime } from '@/lib/time';
import AttendanceControls from '@/components/AttendanceControls';
import DayCard from '@/components/DayCard';
import Avatar from '@/components/Avatar';

export default async function MyDayPage() {
  const user = await requireWorking();
  const t = await getTranslations('me');
  const tr = await getTranslations('reasons');
  const days = await getWorkdays(user.id);
  const today = days.find((d) => d.date === localDate(new Date()));

  const clock = (iso: string) => localTime(new Date(iso));
  const open = today?.absences.find((a) => a.to === null && a.reason !== 'end_of_day');

  function now(): string {
    if (!today) return t('notYet');
    if (user.status === 'in') return t('since', { time: clock(today.absences.findLast((a) => a.to)?.to ?? today.cameAt) });
    if (user.status === 'out' && open) return t('outSince', { reason: tr(open.reason), time: clock(open.from) });
    return today.leftAt ? t('doneAt', { time: clock(today.leftAt) }) : t('notYet');
  }

  return (
    <section className="mx-auto grid max-w-6xl gap-x-16 gap-y-10 lg:grid-cols-[23rem_minmax(0,1fr)]">
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Avatar id={user.id} female={user.gender === 'f'} status={user.status} className="size-20" />
          <div>
            <h1 className="title">{t('title')}</h1>
            <p className="num mt-1 text-muted">{now()}</p>
          </div>
        </div>
        <AttendanceControls
          status={user.status}
          dayClosed={today?.closed === 'end_of_day'}
          requests={await listOpenRequests(user.id)}
        />
        <p className="text-sm text-muted">{t('rule')}</p>
      </div>
      <div className="min-w-0">
        <h2 className="heading mb-3">{t('history')}</h2>
        {days.length === 0 ? (
          <p className="text-muted">{t('noHistory')}</p>
        ) : (
          <ul className="rows">
            {days.map((d) => <DayCard key={d.id} day={d} />)}
          </ul>
        )}
      </div>
    </section>
  );
}
