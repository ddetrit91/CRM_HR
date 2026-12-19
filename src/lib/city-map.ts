// What the city map shows: everybody whose status is "out" and the open requests.
import { getTodayByEmployee, type TodayInfo } from './attendance';
import type { Reason } from './attendance-rules';
import { listEmployees, type Employee } from './employees';
import type { Source } from './position-rules';
import { livePositions, type LivePosition } from './positions';
import { listRequests, type CrmRequest } from './requests';
import { localTime } from './time';

export type OutPerson = {
  id: number;
  name: string;
  female: boolean;
  reason: Reason | null;
  since: string | null; // HH:MM
  at: { lat: number; lon: number; source: Source } | null; // null: no fresh position
};
export type RequestPin = Pick<CrmRequest, 'id' | 'title' | 'address' | 'status' | 'executorName'> & { lat: number; lon: number };
export type CityMapData = { people: OutPerson[]; requests: RequestPin[] };

type Viewer = Pick<Employee, 'id' | 'role'>;

// Reasons, times and places outside the office are for the manager; an employee sees only themselves.
export function outPeople(viewer: Viewer, people: Employee[], positions: LivePosition[], today: Map<number, TodayInfo>): OutPerson[] {
  return people
    .filter((p) => p.status === 'out' && (viewer.role === 'admin' || p.id === viewer.id))
    .map((p) => {
      const info = today.get(p.id);
      const geo = positions.find((l) => l.employeeId === p.id && l.kind === 'geo');
      return {
        id: p.id,
        name: p.fullName,
        female: p.gender === 'f',
        reason: info?.outReason ?? null,
        since: info?.outSince ? localTime(new Date(info.outSince)) : null,
        at: geo ? { lat: geo.lat!, lon: geo.lon!, source: geo.source } : null,
      };
    });
}

export async function loadCityMap(viewer: Viewer): Promise<CityMapData> {
  const people = await listEmployees(); // first: it closes days forgotten yesterday
  const [positions, today, requests] = await Promise.all([
    livePositions(),
    getTodayByEmployee(),
    listRequests(viewer.role === 'admin' ? {} : { onlyExecutor: viewer.id }),
  ]);
  return {
    people: outPeople(viewer, people, positions, today),
    requests: requests
      .filter((r) => r.status !== 'done' && r.lat !== null && r.lon !== null)
      .map((r) => ({ id: r.id, title: r.title, address: r.address, status: r.status, executorName: r.executorName, lat: r.lat!, lon: r.lon! })),
  };
}
