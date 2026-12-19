import { describe, expect, it } from 'vitest';
import { dueOf } from '../src/lib/due';
import { DAY_FROM, DAY_TO, DESK_HOURS, chapterAt, clockText, isDark, litDesks, minuteAt } from '../src/lib/example-day';
import { parseFlash } from '../src/lib/flash';
import { quickRanges } from '../src/lib/quick-ranges';
import { parseRange } from '../src/lib/report-rules';
import { spanText } from '../src/lib/span';

describe('due date in words', () => {
  const today = '2026-12-31';
  it('knows today, tomorrow over the new year and a later date', () => {
    expect(dueOf('2026-12-31', false, today)).toEqual({ kind: 'today' });
    expect(dueOf('2027-01-01', false, today)).toEqual({ kind: 'tomorrow' });
    expect(dueOf('2027-01-05', false, today)).toEqual({ kind: 'date' });
    expect(dueOf(null, false, today)).toEqual({ kind: 'none' });
  });
  it('counts overdue days only while the request is open', () => {
    expect(dueOf('2026-12-29', false, today)).toEqual({ kind: 'late', days: 2 });
    expect(dueOf('2026-12-29', true, today)).toEqual({ kind: 'date' });
  });
});

describe('the day on the sign-in page', () => {
  it('runs from morning to evening and stays inside', () => {
    expect(clockText(minuteAt(0))).toBe('08:30');
    expect(minuteAt(1)).toBe(DAY_TO);
    expect(minuteAt(-1)).toBe(DAY_FROM);
    expect([isDark(DAY_FROM), isDark(12 * 60), isDark(DAY_TO)]).toEqual([true, false, true]);
    expect([chapterAt(DAY_FROM), chapterAt(13 * 60), chapterAt(DAY_TO)]).toEqual(['before', 'lunch', 'evening']);
  });
  it('lights desks while people are there', () => {
    expect(litDesks(DAY_FROM).filter(Boolean).length).toBe(2);
    expect(litDesks(15 * 60 - 1).filter(Boolean).length).toBe(DESK_HOURS.length);
    expect(litDesks(DAY_TO).some(Boolean)).toBe(false);
  });
});

describe('small helpers', () => {
  it('reads a notice and ignores rubbish', () => {
    expect(parseFlash(encodeURIComponent('{"key":"arrived"}'))).toEqual({ key: 'arrived' });
    expect(parseFlash('%7Bbroken')).toBeNull();
    expect(parseFlash(encodeURIComponent('{"key":"left","values":{"time":5}}'))).toBeNull();
    expect(parseFlash(undefined)).toBeNull();
  });
  it('says long spans in hours', () => {
    const say = (k: string, v: Record<string, number>) => `${k}:${Object.values(v).join()}`;
    expect([spanText(say, 59), spanText(say, 60), spanText(say, 752)]).toEqual(['minutes:59', 'hours:1,0', 'hours:12,32']);
  });
  it('offers valid report periods, weeks start on Monday', () => {
    const r = quickRanges('2026-03-01'); // Sunday
    expect(r.quickWeek).toEqual({ from: '2026-02-23', to: '2026-03-01' });
    expect(r.quickPrev).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(r.quickMonth).toEqual({ from: '2026-03-01', to: '2026-03-01' });
    for (const x of Object.values(r)) expect(parseRange(x.from, x.to)).not.toBeNull();
  });
});
