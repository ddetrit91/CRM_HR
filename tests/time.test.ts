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
