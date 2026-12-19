export type Due = { kind: 'none' | 'today' | 'tomorrow' | 'date' } | { kind: 'late'; days: number };

const DAY = 24 * 60 * 60 * 1000;
const day = (d: string) => Date.parse(`${d}T00:00:00Z`);

// How a due date is said to a person. Both dates are YYYY-MM-DD in Tashkent.
export function dueOf(dueDate: string | null, done: boolean, today: string): Due {
  if (!dueDate) return { kind: 'none' };
  const days = Math.round((day(dueDate) - day(today)) / DAY);
  if (days < 0 && !done) return { kind: 'late', days: -days };
  if (days === 0) return { kind: 'today' };
  return { kind: days === 1 ? 'tomorrow' : 'date' };
}
