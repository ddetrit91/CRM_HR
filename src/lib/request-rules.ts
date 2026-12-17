export const REQUEST_STATUSES = ['new', 'assigned', 'in_progress', 'done'] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

// What an employee may set on a request assigned to them.
export const EXECUTOR_STATUSES: RequestStatus[] = ['assigned', 'in_progress', 'done'];

export function isRequestStatus(v: unknown): v is RequestStatus {
  return REQUEST_STATUSES.includes(v as RequestStatus);
}

// Keeps status and executor consistent:
// - new + executor  -> assigned
// - assigned / in_progress without executor is not possible (error)
export function resolveStatus(
  status: RequestStatus,
  executorId: number | null,
): { status: RequestStatus } | { error: 'executorRequired' } {
  if (executorId === null) {
    return status === 'assigned' || status === 'in_progress' ? { error: 'executorRequired' } : { status };
  }
  return { status: status === 'new' ? 'assigned' : status };
}

// Used when the manager changes only the executor, e.g. from the list.
export function statusAfterAssign(current: RequestStatus, executorId: number | null): RequestStatus {
  if (executorId === null) return current === 'assigned' || current === 'in_progress' ? 'new' : current;
  return current === 'new' ? 'assigned' : current;
}

export function isOverdue(dueDate: string | null, status: RequestStatus, today: string): boolean {
  return dueDate !== null && status !== 'done' && dueDate < today;
}
