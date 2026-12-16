import type { Status } from './employees';

export const REASONS = ['lunch', 'request', 'personal', 'end_of_day'] as const;
export type Reason = (typeof REASONS)[number];

export type Action = { type: 'arrive' } | { type: 'return' } | { type: 'leave'; reason: Reason; requestId?: number };

export type RuleError = 'alreadyArrived' | 'dayClosed' | 'notInOffice' | 'notOut' | 'notAtWork' | 'requestRequired';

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
