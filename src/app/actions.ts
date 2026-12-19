'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createSession, destroySession } from '@/lib/session';
import { DUMMY_HASH, hashPassword, verifyPassword } from '@/lib/password';
import { clearFails, isBlocked, registerFail } from '@/lib/rate-limit';
import { requireAdmin } from '@/lib/auth';
import {
  countAdmins,
  createEmployee,
  getAuthByLogin,
  getEmployee,
  listSeats,
  updateEmployee,
} from '@/lib/employees';
import { setFlash } from '@/lib/set-flash';
import { parseEmployeeForm, type FieldErrors } from '@/lib/validation';

async function setLocaleCookie(locale: 'ru' | 'uz') {
  (await cookies()).set('locale', locale, { path: '/', maxAge: 365 * 24 * 3600, sameSite: 'lax' });
}

export async function setLocaleAction(formData: FormData) {
  const v = String(formData.get('locale'));
  await setLocaleCookie(v === 'uz' ? 'uz' : 'ru');
  revalidatePath('/', 'layout');
}

export type LoginState = { error?: 'invalid' | 'blocked' | 'required'; login?: string };

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const login = String(formData.get('login') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  if (!login || !password) return { error: 'required', login };
  if (login.length > 64 || password.length > 128) return { error: 'invalid' };
  if (isBlocked(login)) return { error: 'blocked', login };
  // Counted before the first await so parallel guesses cannot slip past the limit.
  registerFail(login);

  const found = await getAuthByLogin(login);
  const ok = await verifyPassword(password, found?.passwordHash ?? DUMMY_HASH);
  if (!found || !ok) return { error: 'invalid', login };
  clearFails(login);
  await createSession(found.id, found.passwordHash);
  const user = await getEmployee(found.id);
  if (user) await setLocaleCookie(user.language);
  redirect(user?.role === 'employee' ? '/me' : '/dashboard');
}

export async function logoutAction() {
  await destroySession();
  redirect('/');
}

export type EmployeeFormState = { errors?: FieldErrors; values?: Record<string, string> };

export async function saveEmployeeAction(
  id: number | null,
  _prev: EmployeeFormState,
  formData: FormData,
): Promise<EmployeeFormState> {
  const admin = await requireAdmin();
  // React resets the form after an action; return what was typed (never the password).
  const values = Object.fromEntries(
    ['fullName', 'position', 'login', 'role', 'language', 'gender', 'seat'].map((k) => [k, String(formData.get(k) ?? '')]),
  );
  const fail = (errors: FieldErrors): EmployeeFormState => ({ errors, values });
  const parsed = parseEmployeeForm(formData, { passwordRequired: id === null });
  if (!parsed.ok) return fail(parsed.errors);
  const v = parsed.value;

  if (v.seatId !== null) {
    const seat = (await listSeats()).find((s) => s.id === v.seatId);
    if (!seat) return fail({ seat: 'invalid' });
    if (seat.takenBy !== null && seat.takenBy !== id) return fail({ seat: 'seatTaken' });
  }

  if (id !== null) {
    const current = await getEmployee(id);
    if (!current) redirect('/employees');
    if (current.role === 'admin' && v.role !== 'admin' && (await countAdmins()) <= 1) {
      return fail({ role: 'lastAdmin' });
    }
  }

  try {
    const hash = v.password ? await hashPassword(v.password) : null;
    if (id === null) await createEmployee(v, hash as string);
    else {
      await updateEmployee(id, v, hash);
      if (hash && id === admin.id) await createSession(id, hash);
    }
  } catch (e) {
    if (String(e).includes('UNIQUE') && String(e).includes('login')) return fail({ login: 'loginTaken' });
    throw e;
  }
  revalidatePath('/employees');
  revalidatePath('/dashboard');
  await setFlash('employeeSaved', { name: v.fullName });
  redirect('/employees');
}
