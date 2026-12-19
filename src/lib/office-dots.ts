// The dots of the manager's mini-map: everybody who is in the office now, where, and when they last marked themselves.
import { getTodayByEmployee, type TodayInfo } from './attendance';
import { listEmployees, type Employee } from './employees';
import { getPlan, type Plan } from './office-plan';
import type { OfficeDot } from './office-spread';
import { livePositions, type LivePosition } from './positions';
import { roomAt } from './rooms';
import { isSeated } from './seated';
import { localTime } from './time';

export function officeDots(people: Employee[], plan: Plan, positions: LivePosition[], today: Map<number, TodayInfo>): OfficeDot[] {
  return people
    .filter((p) => p.status === 'in')
    .map((p) => {
      const report = positions.find((l) => l.employeeId === p.id && l.kind === 'plan');
      const desk = plan.seats.find((s) => s.occupant?.id === p.id);
      const at = report ? { employeeId: p.id, x: report.x!, y: report.y! } : null;
      const seated = desk && (!at || isSeated(at, plan));
      const zone = at && !seated ? roomAt(plan.zones, at) : null;
      const info = today.get(p.id);
      const mark = info?.returnedAt ?? info?.cameAt;
      return {
        id: p.id,
        name: p.fullName,
        x: at?.x ?? desk?.x ?? null,
        y: at?.y ?? desk?.y ?? null,
        live: !!at,
        seat: seated ? desk.label : null,
        zone: zone && { kind: zone.kind, name: zone.name },
        markedAt: mark ? localTime(new Date(mark)) : null,
      };
    });
}

export async function loadOfficeDots(): Promise<OfficeDot[]> {
  const people = await listEmployees(); // first: it closes days forgotten yesterday
  const [plan, positions, today] = await Promise.all([getPlan(), livePositions(), getTodayByEmployee()]);
  return officeDots(people, plan, positions, today);
}
