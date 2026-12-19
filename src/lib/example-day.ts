// The invented day on the sign-in page: when each desk of the example office lights up and goes dark.
export const DAY_FROM = 8 * 60 + 30;
export const DAY_TO = 18 * 60 + 45;
type Span = [from: number, to: number];
const at = (h: number, m = 0) => h * 60 + m;

export const DESK_HOURS: Span[][] = [
  [[at(9, 15), at(13)], [at(14), at(18)]],
  [[at(8), at(18, 20)]],
  [[at(8, 50), at(12, 45)], [at(13, 40), at(17, 50)]],
  [[at(8, 20), at(13)], [at(13, 50), at(18, 10)]],
  [[at(9), at(10, 30)], [at(12), at(18)]],
  [[at(9, 5), at(13, 5)], [at(14), at(17, 30)]],
  [[at(9, 30), at(15)]],
  [[at(8, 55), at(13)], [at(13, 45), at(18, 5)]],
  [[at(9, 20), at(18, 30)]],
];

export const minuteAt = (progress: number) => Math.round(DAY_FROM + Math.min(1, Math.max(0, progress)) * (DAY_TO - DAY_FROM));
export const clockText = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const isDark = (m: number) => m < at(8, 50) || m >= at(17, 40);
export const litDesks = (m: number) => DESK_HOURS.map((spans) => spans.some(([a, b]) => m >= a && m < b));

export type Chapter = 'before' | 'morning' | 'work' | 'lunch' | 'afternoon' | 'evening';
export function chapterAt(m: number): Chapter {
  if (m < at(8, 50)) return 'before';
  if (m < at(9, 45)) return 'morning';
  if (m < at(12, 45)) return 'work';
  if (m < at(14)) return 'lunch';
  if (m < at(17, 40)) return 'afternoon';
  return 'evening';
}
