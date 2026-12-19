'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin, requireUser } from '@/lib/auth';
import { performAction, reopenDay } from '@/lib/attendance';
import { setFlash } from '@/lib/set-flash';
import { localTime } from '@/lib/time';
import { REASONS, type Action, type Reason } from '@/lib/attendance-rules';

export type AttendanceState = { error?: string; time?: string }; // time: what the server wrote down

function parseAction(fd: FormData): Action | null {
  const type = fd.get('type');
  if (type === 'arrive' || type === 'return') return { type };
  if (type !== 'leave') return null;
  // "request:<id>" picks a visit request together with the reason in one tap.
  const [reason, id] = String(fd.get('reason') ?? '').split(':');
  if (!REASONS.includes(reason as Reason)) return null;
  const requestId = Number(id);
  return { type, reason: reason as Reason, requestId: Number.isInteger(requestId) && requestId > 0 ? requestId : undefined };
}

function refresh() {
  revalidatePath('/', 'layout'); // the header shows the status on every page
}

// The employee is always the signed-in user; the form cannot name someone else.
export async function attendanceAction(_prev: AttendanceState, formData: FormData): Promise<AttendanceState> {
  const user = await requireUser();
  const action = parseAction(formData);
  if (!action) return { error: 'badRequest' };
  const now = new Date();
  const error = await performAction(user.id, action, now);
  refresh();
  return error ? { error } : { time: localTime(now) };
}

export async function reopenDayAction(formData: FormData): Promise<boolean> {
  await requireAdmin();
  const id = Number(formData.get('employeeId'));
  const ok = Number.isInteger(id) && (await reopenDay(id));
  refresh();
  return ok;
}

// "Я пришёл" on the arrival screen: the time of the press is stored by performAction.
export async function arriveAction() {
  const user = await requireUser();
  const error = await performAction(user.id, { type: 'arrive' });
  if (error) await setFlash('failed');
  else await setFlash('arrived', { time: localTime(new Date()) });
  refresh();
  redirect('/me');
}
