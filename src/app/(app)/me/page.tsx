import { getTranslations } from 'next-intl/server';
import { requireWorking } from '@/lib/auth';
import { getWorkdays, listOpenRequests } from '@/lib/attendance';
import { localDate } from '@/lib/time';
import AttendanceControls from '@/components/AttendanceControls';
import DayCard from '@/components/DayCard';
import StatusBadge from '@/components/StatusBadge';

export default async function MyDayPage() {
  const user = await requireWorking();
  const t = await getTranslations('me');
  const days = await getWorkdays(user.id);
  const today = days.find((d) => d.date === localDate(new Date()));

  return (
    <section className="mx-auto max-w-xl space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
        <StatusBadge status={user.status} />
      </div>
      <AttendanceControls
        status={user.status}
        dayClosed={today?.closed === 'end_of_day'}
        requests={await listOpenRequests(user.id)}
      />
      <p className="text-sm text-muted">{t('rule')}</p>
      <h2 className="text-lg font-semibold">{t('history')}</h2>
      {days.length === 0 ? (
        <p className="text-muted">{t('noHistory')}</p>
      ) : (
        <ul className="space-y-3">
          {days.map((d) => <DayCard key={d.id} day={d} />)}
        </ul>
      )}
    </section>
  );
}
