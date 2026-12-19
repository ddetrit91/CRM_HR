import { describe, expect, it } from 'vitest';
import type { TodayInfo } from '@/lib/attendance';
import { outPeople } from '@/lib/city-map';
import type { Employee, Status } from '@/lib/employees';
import { officeDots } from '@/lib/office-dots';
import type { Plan } from '@/lib/office-plan';
import type { LivePosition } from '@/lib/positions';

const person = (id: number, status: Status) => ({ id, fullName: `P${id}`, status, gender: 'f' }) as Employee;
const geo = (employeeId: number) => ({ employeeId, kind: 'geo', lat: 41.3, lon: 69.2, source: 'phone' }) as LivePosition;
const lunch = { outReason: 'lunch', outSince: '2026-03-02T08:00:00.000Z', cameAt: '2026-03-02T04:00:00.000Z', returnedAt: null } as TodayInfo;
const admin = { id: 1, role: 'admin' as const };

describe('people on the city map', () => {
  it('shows only those who are out, with the reason and the Tashkent time they left', () => {
    const list = outPeople(admin, [person(1, 'in'), person(2, 'out'), person(3, 'off')], [geo(1), geo(2), geo(3)], new Map([[2, lunch]]));
    expect(list).toEqual([{ id: 2, name: 'P2', female: true, reason: 'lunch', since: '13:00', at: { lat: 41.3, lon: 69.2, source: 'phone' } }]);
  });
  it('someone out without a fresh GPS point is listed without a place', () => {
    const stale = { employeeId: 2, kind: 'plan', x: 1, y: 1 } as LivePosition;
    expect(outPeople(admin, [person(2, 'out')], [stale], new Map())[0].at).toBeNull();
  });
  it('an employee sees only themselves', () => {
    const list = outPeople({ id: 2, role: 'employee' }, [person(2, 'out'), person(3, 'out')], [geo(2), geo(3)], new Map());
    expect(list.map((p) => p.id)).toEqual([2]);
  });
  it('after the return a person leaves the city map and appears on the office plan', () => {
    const back = [person(2, 'in')];
    const plan = { seats: [{ id: 1, label: '1', x: 30, y: 50, occupant: { id: 2 } }], zones: [] } as unknown as Plan;
    expect(outPeople(admin, back, [geo(2)], new Map())).toEqual([]);
    expect(officeDots(back, plan, [geo(2)], new Map())[0]).toMatchObject({ id: 2, seat: '1' });
  });
});
