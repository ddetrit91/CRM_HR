import { localDate, localTime } from './time';
import type { Workday } from './attendance';
import type { Reason } from './attendance-rules';

export type Segment = { kind: 'in' | 'out'; from: number; to: number; reason: Reason | null };
export type DayLine = {
  from: number; // edges of the scale, minutes since midnight, whole hours
  to: number;
  segments: Segment[];
  came: number;
  end: number | null; // when the person left; null while the day is open or was never closed
  now: number | null; // only for today's open day
};

export const minutesOf = (iso: string) => {
  const [h, m] = localTime(new Date(iso)).split(':').map(Number);
  return h * 60 + m;
};

// One working day as a line: in the office, outside (why), in the office again.
// A day nobody closed has no known end, so only what is certain is drawn.
export function dayLine(day: Pick<Workday, 'date' | 'cameAt' | 'leftAt' | 'closed' | 'absences'>, at = new Date()): DayLine {
  const came = minutesOf(day.cameAt);
  const open = !day.closed && !day.leftAt && day.date === localDate(at);
  const now = open ? Math.max(came, minutesOf(at.toISOString())) : null;
  const end = day.leftAt && day.closed !== 'forgotten' ? minutesOf(day.leftAt) : null;
  const known = end ?? now;

  const segments: Segment[] = [];
  let cursor = came;
  for (const a of day.absences) {
    if (a.reason === 'end_of_day') continue;
    const from = minutesOf(a.from);
    const to = a.to ? minutesOf(a.to) : known;
    if (from > cursor) segments.push({ kind: 'in', from: cursor, to: from, reason: null });
    if (to === null) {
      cursor = -1;
      break;
    }
    segments.push({ kind: 'out', from, to, reason: a.reason });
    cursor = to;
  }
  if (cursor >= 0 && known !== null && known > cursor) segments.push({ kind: 'in', from: cursor, to: known, reason: null });

  const last = Math.max(came, known ?? 0, ...segments.map((s) => s.to));
  return {
    from: Math.min(9 * 60, Math.floor(came / 60) * 60),
    to: Math.min(24 * 60, Math.max(18 * 60, Math.ceil(last / 60) * 60)),
    segments, came, end, now,
  };
}
