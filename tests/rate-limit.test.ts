import { describe, expect, it } from 'vitest';
import { clearFails, isBlocked, registerFail } from '@/lib/rate-limit';

describe('login rate limit', () => {
  it('blocks after 5 fails and unblocks after the window', () => {
    const t = 1_000_000;
    for (let i = 0; i < 5; i++) registerFail('Bob', t);
    expect(isBlocked('bob', t + 1000)).toBe(true);
    expect(isBlocked('bob', t + 11 * 60 * 1000)).toBe(false);
    clearFails('bob');
  });
});
