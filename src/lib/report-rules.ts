// Numbers for the attendance report. Pure functions, no database.
import { durationMinutes } from './time';

export type AbsenceIn = { reason: 'lunch' | 'request' | 'personal' | 'end_of_day'; from: string; to: string | null };
export type DayIn = {
  date: string;
  employeeId: number;
  name: string;
  cameAt: string;
  leftAt: string | null;
  closed: 'end_of_day' | 'forgotten' | null;
  lateMinutes: number;
  absences: AbsenceIn[];
};
// officeMin / outMin are null when the end of the day is unknown (the day was forgotten open).
export type DayRow = {
  date: string;
  employeeId: number;
  name: string;
  cameAt: string;
  leftAt: string | null;
  onShift: boolean;
  lateMinutes: number;
  officeMin: number | null;
  outMin: number | null;
};

// In the office = from arrival to leaving minus the time outside. "End of day" is the leaving itself, not an absence.
// A day that is still open counts until `now`; a forgotten day has no end, so no hours.
export function dayRow(d: DayIn, now: Date): DayRow {
  const onShift = d.closed === null && d.leftAt === null;
  const end = d.leftAt ?? (onShift ? now.toISOString() : null);
  let officeMin: number | null = null;
  let outMin: number | null = null;
  if (end) {
    outMin = d.absences
      .filter((a) => a.reason !== 'end_of_day')
      .reduce((sum, a) => sum + durationMinutes(a.from, a.to && a.to < end ? a.to : end), 0);
    officeMin = Math.max(0, durationMinutes(d.cameAt, end) - outMin);
  }
  return { date: d.date, employeeId: d.employeeId, name: d.name, cameAt: d.cameAt, leftAt: d.leftAt, onShift, lateMinutes: d.lateMinutes, officeMin, outMin };
}

export type Summary = { employeeId: number; name: string; days: number; lateCount: number; officeMin: number; outMin: number };

export function summarize(rows: DayRow[], people: { id: number; name: string }[]): Summary[] {
  const byId = new Map<number, Summary>(people.map((p) => [p.id, { employeeId: p.id, name: p.name, days: 0, lateCount: 0, officeMin: 0, outMin: 0 }]));
  for (const r of rows) {
    const s = byId.get(r.employeeId) ?? { employeeId: r.employeeId, name: r.name, days: 0, lateCount: 0, officeMin: 0, outMin: 0 };
    s.days += 1;
    if (r.lateMinutes > 0) s.lateCount += 1;
    s.officeMin += r.officeMin ?? 0;
    s.outMin += r.outMin ?? 0;
    byId.set(r.employeeId, s);
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
}

// 468 -> "7 ч 48 мин", 60 -> "1 ч", 12 -> "12 мин", 0 -> "0 мин"
export function formatMinutes(total: number, h: string, m: string): string {
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (hours === 0) return `${mins} ${m}`;
  return mins === 0 ? `${hours} ${h}` : `${hours} ${h} ${mins} ${m}`;
}

// The report period: valid dates, start not after end, at most a year.
export const MAX_RANGE_DAYS = 366;
export function parseRange(from: string | null, to: string | null): { from: string; to: string } | null {
  const ok = (v: string | null): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);
  if (!ok(from) || !ok(to) || from > to) return null;
  const days = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000 + 1;
  return days > MAX_RANGE_DAYS ? null : { from, to };
}
