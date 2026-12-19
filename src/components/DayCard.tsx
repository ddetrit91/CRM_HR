import { useFormatter, useTranslations } from 'next-intl';
import { durationMinutes, isWeekend, localTime } from '@/lib/time';
import { spanText } from '@/lib/span';
import type { Workday } from '@/lib/attendance';
import DayTimeline from './DayTimeline';

export default function DayCard({ day }: { day: Workday }) {
  const t = useTranslations('me');
  const tr = useTranslations('reasons');
  const format = useFormatter();
  const time = (iso: string) => localTime(new Date(iso));
  const absences = day.absences.filter((a) => a.reason !== 'end_of_day');

  return (
    <li className="space-y-4 py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="font-medium first-letter:uppercase">
          {format.dateTime(new Date(`${day.date}T12:00:00Z`), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}
        </span>
        {isWeekend(day.date) ? (
          <span className="text-sm text-muted">{t('weekend')}</span>
        ) : day.lateMinutes > 0 ? (
          <span className="text-sm text-danger">{t('late', { span: spanText(t, day.lateMinutes) })}</span>
        ) : (
          <span className="text-sm text-ok">{t('onTime')}</span>
        )}
      </div>
      <DayTimeline day={day} />
      <p className="num text-sm text-muted">
        {t('came')} <b className="font-medium text-text">{time(day.cameAt)}</b>
        {(day.leftAt || day.closed === 'forgotten') && (
          <>, {t('left').toLowerCase()} <b className="font-medium text-text">{day.leftAt && day.closed !== 'forgotten' ? time(day.leftAt) : t('notMarked')}</b></>
        )}
      </p>
      {absences.length > 0 && (
        <ul className="num space-y-1 text-sm text-muted">
          {absences.map((a, i) => (
            <li key={i}>
              {time(a.from)}–{a.to ? time(a.to) : day.closed ? t('notMarked') : '…'} {tr(a.reason)}
              {a.requestTitle ? ` (${a.requestTitle})` : ''}
              {a.to ? `, ${spanText(t, durationMinutes(a.from, a.to))}` : ''}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
