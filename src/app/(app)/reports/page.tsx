import { getTranslations } from 'next-intl/server';
import { requireAdmin } from '@/lib/auth';
import { getWorkdays } from '@/lib/attendance';
import { listEmployees } from '@/lib/employees';
import { localDate } from '@/lib/time';
import { dayLine } from '@/lib/timeline';
import ReportForm from '@/components/ReportForm';
import DayTimeline, { HourScale } from '@/components/DayTimeline';

export default async function ReportsPage() {
  await requireAdmin();
  const t = await getTranslations('reports');
  const today = localDate(new Date());
  const staff = (await listEmployees()).filter((p) => p.role === 'employee');
  const days = (await Promise.all(staff.map(async (p) => ({ person: p, day: (await getWorkdays(p.id, 1))[0] }))))
    .flatMap(({ person, day }) => (day?.date === today ? [{ person, day }] : []));
  const lines = days.map(({ day }) => dayLine(day));
  const range = { from: Math.min(...lines.map((l) => l.from)), to: Math.max(...lines.map((l) => l.to)) };

  return (
    <section className="mx-auto max-w-6xl space-y-10">
      <div>
        <h1 className="title">{t('title')}</h1>
        <p className="lead">{t('subtitle')}</p>
      </div>
      <ReportForm today={today} />
      <div>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="heading">{t('todayTitle')}</h2>
          <p className="flex items-center gap-5 text-sm text-muted">
            <span className="flex items-center gap-2"><span className="h-2 w-7 rounded-full bg-lamp" />{t('legendIn')}</span>
            <span className="flex items-center gap-2"><span className="w-7 border-t-2 border-dashed border-muted" />{t('legendOut')}</span>
          </p>
        </div>
        {days.length === 0 ? (
          <p className="text-muted">{t('todayEmpty')}</p>
        ) : (
          <ul className="rows">
            {days.map(({ person, day }) => (
              <li key={person.id} className="grid items-center gap-x-8 gap-y-3 py-4 md:grid-cols-[15rem_minmax(0,1fr)]">
                <div>
                  <div className="font-medium">{person.fullName}</div>
                  <div className="text-sm text-muted">{person.position}</div>
                </div>
                <DayTimeline day={day} range={range} />
              </li>
            ))}
            <li className="!border-b-0 md:pl-[17rem]"><HourScale {...range} /></li>
          </ul>
        )}
      </div>
      <div className="max-w-3xl text-sm">
        <h2 className="heading">{t('rulesTitle')}</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
          <li>{t('ruleOffice')}</li>
          <li>{t('ruleOut')}</li>
          <li>{t('ruleLate')}</li>
          <li>{t('ruleOpen')}</li>
        </ul>
      </div>
    </section>
  );
}
