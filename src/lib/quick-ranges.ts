const iso = (d: Date) => d.toISOString().slice(0, 10);

// Ready-made report periods. They never go past today.
export function quickRanges(today: string) {
  const [y, m, d] = today.split('-').map(Number);
  const at = (year: number, month: number, day: number) => iso(new Date(Date.UTC(year, month - 1, day)));
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  return {
    quickToday: { from: today, to: today },
    quickWeek: { from: at(y, m, d - weekday), to: today },
    quickMonth: { from: at(y, m, 1), to: today },
    quickPrev: { from: at(y, m - 1, 1), to: at(y, m, 0) },
  };
}
