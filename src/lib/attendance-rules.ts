import { lateMinutes } from './time';
import type { Status } from './employees';

export const REASONS = ['lunch', 'request', 'personal', 'end_of_day'] as const;
export type Reason = (typeof REASONS)[number];

export type Action = { type: 'arrive' } | { type: 'return' } | { type: 'leave'; reason: Reason; requestId?: number };

export type RuleError = 'alreadyArrived' | 'dayClosed' | 'notInOffice' | 'notOut' | 'notAtWork' | 'requestRequired';

// Employees who have not marked arrival although the grace period (09:05) is over.
// Weekends have no lateness, so nobody is "missing" then.
export function missingAfterGrace<T extends { id: number }>(
  employees: T[],
  markedIds: Set<number>,
  now: Date,
): { employee: T; minutes: number }[] {
  const minutes = lateMinutes(now);
  if (minutes === 0) return [];
  return employees.filter((e) => !markedIds.has(e.id)).map((employee) => ({ employee, minutes }));
}

// Everybody late today, for the manager: those who still have not come (minutes so far)
// and those who came after 09:05 (minutes as recorded). The longest lateness comes first.
export function lateToday<T extends { id: number }>(
  employees: T[],
  arrivals: Map<number, { cameAt: string; lateMinutes: number }>,
  now: Date,
): { missing: { employee: T; minutes: number }[]; came: { employee: T; minutes: number; cameAt: string }[] } {
  const missing = missingAfterGrace(employees, new Set(arrivals.keys()), now).sort((a, b) => b.minutes - a.minutes);
  const came = employees
    .flatMap((employee) => {
      const a = arrivals.get(employee.id);
      return a && a.lateMinutes > 0 ? [{ employee, minutes: a.lateMinutes, cameAt: a.cameAt }] : [];
    })
    .sort((a, b) => b.minutes - a.minutes);
  return { missing, came };
}

export type Today = { closed: boolean } | null;

// Returns null when the action is allowed for this status and today's workday.
export function checkAction(status: Status, today: Today, action: Action): RuleError | null {
  if (today?.closed) return 'dayClosed';
  if (action.type === 'arrive') return today || status !== 'off' ? 'alreadyArrived' : null;
  if (!today || status === 'off') return 'notAtWork';
  if (action.type === 'return') return status === 'out' ? null : 'notOut';
  if (action.reason === 'end_of_day') return null;
  if (status !== 'in') return 'notInOffice';
  if (action.reason === 'request' && !action.requestId) return 'requestRequired';
  return null;
}
