'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin, requireUser } from '@/lib/auth';
import { performAction, reopenDay } from '@/lib/attendance';
import { REASONS, type Action, type Reason } from '@/lib/attendance-rules';

export type AttendanceState = { error?: string };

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
  revalidatePath('/me');
  revalidatePath('/dashboard');
  revalidatePath('/employees');
}

// The employee is always the signed-in user; the form cannot name someone else.
export async function attendanceAction(_prev: AttendanceState, formData: FormData): Promise<AttendanceState> {
  const user = await requireUser();
  const action = parseAction(formData);
  if (!action) return { error: 'badRequest' };
  const error = await performAction(user.id, action);
  refresh();
  return error ? { error } : {};
}

export async function reopenDayAction(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get('employeeId'));
  if (Number.isInteger(id)) await reopenDay(id);
  refresh();
}

// "Я пришёл" on the arrival screen: the time of the press is stored by performAction.
export async function arriveAction() {
  const user = await requireUser();
  await performAction(user.id, { type: 'arrive' });
  refresh();
  redirect('/me');
}
