export type FieldErrors = Partial<Record<'fullName' | 'position' | 'login' | 'password' | 'currentPassword' | 'role' | 'language' | 'gender' | 'seat', string>>;

export type ParsedEmployee = {
  fullName: string;
  position: string;
  login: string;
  password: string;
  role: 'admin' | 'employee';
  language: 'ru' | 'uz';
  gender: 'm' | 'f';
  seatId: number | null;
};

const LOGIN_RE = /^[a-z0-9._-]{3,32}$/i;

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

// Passwords that are guessed first: only digits, a few repeated characters, keyboard rows and common words, the login itself.
const COMMON = /^(password|passw0rd|parol|qwerty|qwertz|asdfgh|zxcvbn|1q2w3e|admin|welcome|letmein|iloveyou|пароль|йцукен)/i;
export function isWeakPassword(password: string, login: string): boolean {
  if (/^\d+$/.test(password) || new Set(password.toLowerCase()).size < 5 || COMMON.test(password)) return true;
  return login.length >= 3 && password.toLowerCase().includes(login.toLowerCase());
}

// Error values are message keys (errors.<key>), translated in the UI.
export function parseEmployeeForm(fd: FormData, { passwordRequired }: { passwordRequired: boolean }) {
  const get = (k: string) => String(fd.get(k) ?? '').trim();
  const errors: FieldErrors = {};

  const fullName = get('fullName');
  const position = get('position');
  const login = get('login');
  const password = String(fd.get('password') ?? '');
  const role = get('role');
  const language = get('language');
  const gender = get('gender');
  const seatRaw = get('seat');

  if (fullName.length < 2 || fullName.length > 80) errors.fullName = 'nameLength';
  if (position.length < 2 || position.length > 80) errors.position = 'positionLength';
  if (!LOGIN_RE.test(login)) errors.login = 'loginFormat';
  if (role !== 'admin' && role !== 'employee') errors.role = 'invalid';
  if (language !== 'ru' && language !== 'uz') errors.language = 'invalid';
  if (gender !== 'm' && gender !== 'f') errors.gender = 'invalid';

  if (password || passwordRequired) {
    if (password.length < PASSWORD_MIN) errors.password = 'passwordShort';
    else if (password.length > PASSWORD_MAX) errors.password = 'passwordLong';
    else if (isWeakPassword(password, login)) errors.password = 'passwordWeak';
  }

  let seatId: number | null = null;
  if (seatRaw) {
    const n = Number(seatRaw);
    if (Number.isInteger(n) && n > 0) seatId = n;
    else errors.seat = 'invalid';
  }

  if (Object.keys(errors).length) return { ok: false as const, errors };
  return {
    ok: true as const,
    value: { fullName, position, login, password, role, language, gender, seatId } as ParsedEmployee,
  };
}
