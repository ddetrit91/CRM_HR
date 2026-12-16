import { useTranslations } from 'next-intl';
import { durationMinutes, isWeekend, localTime } from '@/lib/time';
import type { Workday } from '@/lib/attendance';

export default function DayCard({ day }: { day: Workday }) {
  const t = useTranslations('me');
  const tr = useTranslations('reasons');
  const time = (iso: string) => localTime(new Date(iso));

  return (
    <li className="card p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">{day.date}</span>
        {isWeekend(day.date) ? (
          <span className="rounded-full bg-off/15 px-2.5 py-0.5 text-xs font-semibold text-off">{t('weekend')}</span>
        ) : day.lateMinutes > 0 ? (
          <span className="rounded-full bg-warn/15 px-2.5 py-0.5 text-xs font-semibold text-warn">
            {t('late', { minutes: day.lateMinutes })}
          </span>
        ) : (
          <span className="rounded-full bg-ok/15 px-2.5 py-0.5 text-xs font-semibold text-ok">{t('onTime')}</span>
        )}
      </div>
      <p className="mt-2 text-muted">
        {t('came')}: <b className="text-text">{time(day.cameAt)}</b> · {t('left')}:{' '}
        <b className="text-text">
          {day.leftAt ? time(day.leftAt) : day.closed === 'forgotten' ? t('notMarked') : '—'}
        </b>
      </p>
      <ul className="mt-2 space-y-1">
        {day.absences
          .filter((a) => a.reason !== 'end_of_day')
          .map((a, i) => (
            <li key={i} className="text-muted">
              {time(a.from)}–{a.to ? time(a.to) : day.closed ? t('notMarked') : '…'} · {tr(a.reason)}
              {a.requestTitle ? ` (${a.requestTitle})` : ''}
              {a.to ? ` · ${t('minutes', { minutes: durationMinutes(a.from, a.to) })}` : ''}
            </li>
          ))}
      </ul>
    </li>
  );
}
