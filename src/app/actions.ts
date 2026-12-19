'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createSession, destroySession } from '@/lib/session';
import { DUMMY_HASH, hashPassword, verifyPassword } from '@/lib/password';
import { loginSucceeded, startLogin } from '@/lib/rate-limit';
import { visitorAddress } from '@/lib/request-guard';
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
import { formId } from '@/lib/form-id';
import { parseEmployeeForm, PASSWORD_MAX, type FieldErrors } from '@/lib/validation';

async function setLocaleCookie(locale: 'ru' | 'uz') {
  (await cookies()).set('locale', locale, { path: '/', maxAge: 365 * 24 * 3600, sameSite: 'lax' });
}

export async function setLocaleAction(formData: FormData) {
  const v = String(formData.get('locale'));
  await setLocaleCookie(v === 'uz' ? 'uz' : 'ru');
  revalidatePath('/', 'layout');
}

// Every check of a password goes through the same limit of attempts.
async function checkPassword(login: string, password: string) {
  const address = visitorAddress(await headers());
  if (!startLogin(address, login)) return 'blocked';
  const found = await getAuthByLogin(login);
  const ok = await verifyPassword(password, found?.passwordHash ?? DUMMY_HASH);
  if (!found || !ok) return 'invalid';
  loginSucceeded(address, login);
  return found;
}

export type LoginState = { error?: 'invalid' | 'blocked' | 'required'; login?: string };

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const login = String(formData.get('login') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  if (!login || !password) return { error: 'required', login };
  if (login.length > 64 || password.length > 128) return { error: 'invalid' };

  const found = await checkPassword(login, password);
  if (found === 'blocked' || found === 'invalid') return { error: found, login };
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

export async function saveEmployeeAction(_prev: EmployeeFormState, formData: FormData): Promise<EmployeeFormState> {
  const admin = await requireAdmin();
  const id = formId(formData);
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
    // An unlocked computer must not be enough to take the account over.
    if (id === admin.id && v.password) {
      const checked = await checkPassword(admin.login, String(formData.get('currentPassword') ?? '').slice(0, PASSWORD_MAX));
      if (checked === 'blocked') return fail({ currentPassword: 'tooManyAttempts' });
      if (checked === 'invalid') return fail({ currentPassword: 'currentPasswordWrong' });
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
