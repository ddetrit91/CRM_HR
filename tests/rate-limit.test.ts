import { describe, expect, it } from 'vitest';
import { LOCAL, loginSucceeded, phoneMayReport, startLogin } from '@/lib/rate-limit';

const HOUR = 3_600_000;
const times = (n: number, f: (i: number) => boolean) => Array.from({ length: n }, (_, i) => f(i)).filter(Boolean).length;

describe('login rate limit', () => {
  it('blocks one login after 5 fails and unblocks after the window', () => {
    expect(times(7, () => startLogin('1.1.1.1', 'Bob', HOUR))).toBe(5);
    expect(startLogin('1.1.1.1', 'bob', HOUR + 1000)).toBe(false);
    expect(startLogin('1.1.1.1', 'bob', HOUR + 11 * 60_000)).toBe(true);
  });
  it('a stranger cannot lock the owner of the login out', () => {
    times(9, () => startLogin('2.2.2.2', 'admin', 2 * HOUR));
    expect(startLogin(LOCAL, 'admin', 2 * HOUR)).toBe(true);
    expect(startLogin('3.3.3.3', 'admin', 2 * HOUR)).toBe(true);
  });
  it('stops one address that tries many logins', () => {
    expect(times(30, (i) => startLogin('4.4.4.4', `user${i}`, 3 * HOUR))).toBe(20);
  });
  it('stops many addresses together but not this computer', () => {
    expect(times(150, (i) => startLogin(`5.5.5.${i}`, 'admin', 4 * HOUR))).toBe(100);
    expect(startLogin(LOCAL, 'admin', 4 * HOUR)).toBe(true);
  });
  it('a right password does not use the attempts up', () => {
    const ok = times(40, () => {
      const allowed = startLogin('6.6.6.6', 'malika', 5 * HOUR);
      loginSucceeded('6.6.6.6', 'malika');
      return allowed;
    });
    expect(ok).toBe(40);
  });
});

it('a phone may report at most once in 2 seconds, each person on their own', () => {
  expect(phoneMayReport(1, 10_000)).toBe(true);
  expect(phoneMayReport(1, 11_000)).toBe(false);
  expect(phoneMayReport(2, 11_000)).toBe(true);
  expect(phoneMayReport(1, 12_000)).toBe(true);
});
