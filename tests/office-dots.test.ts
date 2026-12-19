import { describe, expect, it } from 'vitest';
import type { TodayInfo } from '@/lib/attendance';
import type { Employee, Status } from '@/lib/employees';
import { officeDots } from '@/lib/office-dots';
import type { Plan } from '@/lib/office-plan';
import { spread } from '@/lib/office-spread';
import type { LivePosition } from '@/lib/positions';

const person = (id: number, status: Status) => ({ id, fullName: `P${id}`, status }) as Employee;
const report = (employeeId: number, x: number, y: number) => ({ employeeId, kind: 'plan', x, y }) as LivePosition;
const info = (cameAt: string, returnedAt: string | null = null) => ({ cameAt, returnedAt }) as TodayInfo;
const plan = {
  imageUrl: null,
  seats: [{ id: 1, label: '4', x: 30, y: 50, occupant: { id: 1 } }, { id: 2, label: '5', x: 60, y: 50, occupant: { id: 2 } }],
  zones: [{ id: 1, kind: 'kitchen', name: '', x: 0, y: 0, w: 20, h: 20 }],
} as unknown as Plan;

describe('mini-map dots', () => {
  it('shows only people who are in the office, whatever was reported', () => {
    const people = [person(1, 'in'), person(2, 'out'), person(3, 'off')];
    const dots = officeDots(people, plan, [report(1, 30, 50), report(2, 60, 50), report(3, 5, 5)], new Map());
    expect(dots.map((d) => d.id)).toEqual([1]);
  });
  it('names the desk, the room or the open area', () => {
    const at = (x: number, y: number) => officeDots([person(1, 'in')], plan, [report(1, x, y)], new Map())[0];
    expect(at(30, 50)).toMatchObject({ seat: '4', zone: null, live: true });
    expect(at(10, 10)).toMatchObject({ seat: null, zone: { kind: 'kitchen' } });
    expect(at(80, 90)).toMatchObject({ seat: null, zone: null });
  });
  it('without a fresh report the dot stands at the desk; without a desk it has no place', () => {
    const dots = officeDots([person(1, 'in'), person(9, 'in')], plan, [], new Map());
    expect(dots[0]).toMatchObject({ x: 30, y: 50, seat: '4', live: false });
    expect(dots[1]).toMatchObject({ x: null, y: null, seat: null });
  });
  it('last mark is the arrival, or the latest return, in Tashkent time', () => {
    const mark = (i: TodayInfo) => officeDots([person(1, 'in')], plan, [], new Map([[1, i]]))[0].markedAt;
    expect(mark(info('2026-03-02T04:12:00.000Z'))).toBe('09:12');
    expect(mark(info('2026-03-02T04:12:00.000Z', '2026-03-02T09:00:00.000Z'))).toBe('14:00');
  });
  it('keeps dots on one spot apart and inside the plan', () => {
    const xs = spread([{ x: 99, y: 50 }, { x: 99, y: 50 }, { x: 99, y: 50 }, { x: 10, y: 50 }]).map((d) => d.x);
    expect(xs).toEqual([99, 94, 89, 10]);
  });
});
