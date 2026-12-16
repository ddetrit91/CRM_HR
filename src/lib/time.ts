export const TZ = 'Asia/Tashkent';
export const WORK_START_MINUTES = 9 * 60;
export const GRACE_MINUTES = 5;

function parts(at: Date) {
  const f = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  return Object.fromEntries(f.formatToParts(at).map((p) => [p.type, p.value]));
}

// Calendar date in Tashkent, YYYY-MM-DD.
export function localDate(at: Date): string {
  const p = parts(at);
  return `${p.year}-${p.month}-${p.day}`;
}

export function localTime(at: Date): string {
  const p = parts(at);
  return `${p.hour}:${p.minute}`;
}

// Saturday and Sunday are days off. Takes a Tashkent date, YYYY-MM-DD.
export function isWeekend(date: string): boolean {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
}

// Only weekdays count. Arrival up to 09:05 inclusive is on time; later it counts from 09:00.
export function lateMinutes(arrivedAt: Date): number {
  if (isWeekend(localDate(arrivedAt))) return 0;
  const p = parts(arrivedAt);
  const minutes = Number(p.hour) * 60 + Number(p.minute);
  return minutes > WORK_START_MINUTES + GRACE_MINUTES ? minutes - WORK_START_MINUTES : 0;
}

export function durationMinutes(fromIso: string, toIso: string): number {
  return Math.max(0, Math.floor((Date.parse(toIso) - Date.parse(fromIso)) / 60000));
}
