import { useTranslations } from 'next-intl';
import { dayLine, type DayLine } from '@/lib/timeline';
import type { Workday } from '@/lib/attendance';

const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

// A working day as a line from morning to evening: solid while in the office, dashed while outside.
// `range` gives several people one common scale, so their lines can be compared; the hours are then written once by HourScale.
export default function DayTimeline({ day, range }: { day: Workday; range?: Pick<DayLine, 'from' | 'to'> }) {
  const tr = useTranslations('reasons');
  const t = useTranslations('me');
  const own = dayLine(day);
  const line = { ...own, ...range };
  const at = (m: number) => ((m - line.from) / (line.to - line.from)) * 100;
  const text = line.segments.map((s) => `${clock(s.from)}–${clock(s.to)} ${s.reason ? tr(s.reason) : t('inOffice')}`).join(', ');

  return (
    <div role="img" aria-label={text || `${t('came')} ${clock(line.came)}`} className="num">
      <div className="day-track">
        {line.segments.map((s, i) => {
          const place = { left: `${at(s.from)}%`, width: `${at(s.to) - at(s.from)}%` };
          const title = `${clock(s.from)}–${clock(s.to)} ${s.reason ? tr(s.reason) : t('inOffice')}`;
          return s.kind === 'in'
            ? <span key={i} className="day-in" style={place} title={title} />
            : <span key={i} className="day-gap" style={place} title={title}><span className="day-out inset-x-1" /></span>;
        })}
        <span className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-lamp bg-surface" style={{ left: `${at(line.came)}%` }} />
        {line.now !== null && <span className="absolute -top-1.5 h-5 w-0.5 -translate-x-1/2 bg-text" style={{ left: `${at(line.now)}%` }} />}
        {line.end !== null && <span className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-lamp" style={{ left: `${at(line.end)}%` }} />}
      </div>
      {!range && <HourScale from={line.from} to={line.to} />}
    </div>
  );
}

export function HourScale({ from, to }: Pick<DayLine, 'from' | 'to'>) {
  const last = (to - from) / 60;
  return (
    <div aria-hidden className="num relative mt-2 h-4 text-xs text-muted">
      {Array.from({ length: last + 1 }, (_, i) => {
        if (i === 1 || i === last - 1) return null; // no room next to the ends of the scale
        const edge = i === 0 ? '' : i === last ? '-translate-x-full' : '-translate-x-1/2';
        const narrow = i > 0 && i < last && (i % 4 || i > last - 3) ? 'hidden sm:block' : '';
        return <span key={i} className={`absolute ${edge} ${narrow}`} style={{ left: `${(i / last) * 100}%` }}>{clock(from + i * 60)}</span>;
      })}
    </div>
  );
}
