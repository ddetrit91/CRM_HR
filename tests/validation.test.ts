import { describe, expect, it } from 'vitest';
import { parseEmployeeForm } from '@/lib/validation';

function form(data: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(data)) fd.set(k, v);
  return fd;
}

const base = { fullName: 'Тест Тестов', position: 'QA', login: 'tester', password: 'longenough1', role: 'employee', language: 'ru', gender: 'm', seat: '' };

describe('employee form validation', () => {
  it('accepts valid data', () => {
    const r = parseEmployeeForm(form(base), { passwordRequired: true });
    expect(r.ok).toBe(true);
  });
  it('requires a password for new employees only', () => {
    expect(parseEmployeeForm(form({ ...base, password: '' }), { passwordRequired: true }).ok).toBe(false);
    expect(parseEmployeeForm(form({ ...base, password: '' }), { passwordRequired: false }).ok).toBe(true);
  });
  it('rejects short passwords and bad logins', () => {
    const r = parseEmployeeForm(form({ ...base, password: 'short', login: 'a b' }), { passwordRequired: true });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.password).toBe('passwordShort');
      expect(r.errors.login).toBe('loginFormat');
    }
  });
  it('accepts only m or f for gender', () => {
    expect(parseEmployeeForm(form({ ...base, gender: 'f' }), { passwordRequired: true }).ok).toBe(true);
    expect(parseEmployeeForm(form({ ...base, gender: 'x' }), { passwordRequired: true }).ok).toBe(false);
  });
  it('rejects unknown roles', () => {
    expect(parseEmployeeForm(form({ ...base, role: 'root' }), { passwordRequired: true }).ok).toBe(false);
  });
});
