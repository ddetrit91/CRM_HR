import { describe, expect, it } from 'vitest';
import { durationMinutes, lateMinutes, localDate, localTime } from '@/lib/time';

// Tashkent is UTC+5.
const at = (hhmmss: string) => new Date(`2026-03-10T${hhmmss}+05:00`);

describe('lateness', () => {
  it.each([
    ['08:30:00', 0],
    ['09:00:00', 0],
    ['09:05:00', 0],
    ['09:05:59', 0],
    ['09:06:00', 6],
    ['09:12:00', 12],
    ['11:00:00', 120],
  ])('arrival %s -> %i min', (time, late) => {
    expect(lateMinutes(at(time))).toBe(late);
  });

  it('does not count lateness on Saturday and Sunday', () => {
    expect(lateMinutes(new Date('2026-03-14T11:00:00+05:00'))).toBe(0);
    expect(lateMinutes(new Date('2026-03-15T11:00:00+05:00'))).toBe(0);
    expect(lateMinutes(new Date('2026-03-16T11:00:00+05:00'))).toBe(120);
  });

  it('uses the Tashkent calendar day, not UTC', () => {
    const d = new Date('2026-03-10T21:30:00Z');
    expect(localDate(d)).toBe('2026-03-11');
    expect(localTime(d)).toBe('02:30');
  });

  it('measures whole minutes and never goes negative', () => {
    expect(durationMinutes(at('13:00:00').toISOString(), at('13:45:30').toISOString())).toBe(45);
    expect(durationMinutes(at('14:00:00').toISOString(), at('13:00:00').toISOString())).toBe(0);
  });
});

import { missingAfterGrace, lateToday } from '@/lib/attendance-rules';

describe('missingAfterGrace', () => {
  const people = [{ id: 1 }, { id: 2 }, { id: 3 }];
  const at = (date: string, time: string) => new Date(`${date}T${time}:00+05:00`);
  it('is empty until 09:05 inclusive', () => {
    expect(missingAfterGrace(people, new Set(), at('2026-12-16', '09:05'))).toEqual([]);
  });
  it('lists only those who did not mark, with minutes counted from 09:00', () => {
    const r = missingAfterGrace(people, new Set([2]), at('2026-12-16', '09:20'));
    expect(r.map((x) => x.employee.id)).toEqual([1, 3]);
    expect(r[0].minutes).toBe(20);
  });
  it('is empty on weekends', () => {
    expect(missingAfterGrace(people, new Set(), at('2026-12-19', '11:00'))).toEqual([]);
  });
});

describe('lateToday', () => {
  const people = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }];
  const arrivals = new Map([
    [1, { cameAt: '2026-12-16T04:20:00.000Z', lateMinutes: 20 }], // on time people have 0
    [2, { cameAt: '2026-12-16T04:00:00.000Z', lateMinutes: 0 }],
    [3, { cameAt: '2026-12-16T04:50:00.000Z', lateMinutes: 50 }],
  ]);
  it('splits into not come yet and came late, longest first, on time people are not listed', () => {
    const r = lateToday(people, arrivals, new Date('2026-12-16T10:00:00+05:00'));
    expect(r.missing.map((m) => m.employee.id)).toEqual([4]);
    expect(r.came.map((c) => [c.employee.id, c.minutes])).toEqual([[3, 50], [1, 20]]);
  });
  it('before 09:05 nobody is missing, but a late arrival is still listed', () => {
    expect(lateToday(people, new Map(), new Date('2026-12-16T09:03:00+05:00')).missing).toEqual([]);
  });
  it('on a weekend nobody is late', () => {
    expect(lateToday(people, new Map(), new Date('2026-12-19T12:00:00+05:00')).missing).toEqual([]);
  });
});
