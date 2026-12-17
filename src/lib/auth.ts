import { cache } from 'react';
import { redirect } from 'next/navigation';
import { passwordVersion, readSession } from './session';
import { hasWorkdayToday } from './attendance';
import { getEmployee, getPasswordHash, type Employee } from './employees';

export const getCurrentUser = cache(async (): Promise<Employee | null> => {
  const session = await readSession();
  if (!session) return null;
  const hash = await getPasswordHash(session.userId);
  if (!hash || passwordVersion(hash) !== session.version) return null;
  return getEmployee(session.userId);
});

export async function requireUser(): Promise<Employee> {
  const user = await getCurrentUser();
  if (!user) redirect('/');
  return user;
}

export async function requireAdmin(): Promise<Employee> {
  const user = await requireUser();
  if (user.role !== 'admin') redirect('/dashboard');
  return user;
}

// Employees must mark arrival first: until they do (and have no workday today) every page sends them to /arrive.
// Called from each page, because a layout does not run again when navigating between pages.
export async function requireWorking(): Promise<Employee> {
  const user = await requireUser();
  if (user.role === 'employee' && user.status === 'off' && !(await hasWorkdayToday(user.id))) redirect('/arrive');
  return user;
}
