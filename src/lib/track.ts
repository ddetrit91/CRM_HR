// The manager's tracking page: where the person followed by phone is now and the way they went today.
import { getTodayByEmployee } from './attendance';
import type { Reason } from './attendance-rules';
import { db } from './db';
import { listEmployees, type Status } from './employees';
import { LIVE_SECONDS } from './position-rules';
import { localTime } from './time';

export type GpsPoint = { lat: number; lon: number; accuracy: number | null; at: string };
type LatLon = [number, number];

export type TrackData = {
  id: number;
  name: string;
  female: boolean;
  status: Status;
  cameAt: string | null; // HH:MM; null: has not arrived today
  reason: Reason | null;
  since: string | null; // HH:MM
  last: { lat: number; lon: number; accuracy: number | null; time: string; ageSec: number; live: boolean } | null;
  path: LatLon[][];
};

const ROUGH_M = 100; // a worse point says only "somewhere around here": it does not draw the way
const STEP_M = 10; // GPS of a phone that lies still trembles; smaller steps are not a movement
const GAP_MS = 2 * 60_000; // after a longer silence a new line starts: the way in between is unknown

export function metres(a: LatLon, b: LatLon): number {
  const rad = Math.PI / 180;
  const dx = (b[1] - a[1]) * rad * Math.cos(((a[0] + b[0]) / 2) * rad);
  return 6_371_000 * Math.hypot(dx, (b[0] - a[0]) * rad);
}

// Points come oldest first. Returns one line for every stretch without a long silence.
export function buildPath(points: GpsPoint[], since: string): LatLon[][] {
  const lines: LatLon[][] = [];
  let prevAt = -Infinity;
  let tip: LatLon | null = null;
  for (const p of points) {
    if (p.at < since || (p.accuracy ?? 0) > ROUGH_M) continue;
    const here: LatLon = [p.lat, p.lon];
    const at = Date.parse(p.at);
    const line = lines.at(-1);
    if (!line || at - prevAt > GAP_MS) lines.push([here]);
    // the less exact the point, the longer the step that counts as a movement
    else if (metres(line.at(-1)!, here) >= Math.max(STEP_M, p.accuracy ?? 0)) line.push(here);
    prevAt = at;
    tip = here;
  }
  const line = lines.at(-1);
  if (line && tip && metres(line.at(-1)!, tip) > 0) line.push(tip); // the line reaches the marker
  return lines;
}

async function gpsSince(employeeId: number, since: string): Promise<GpsPoint[]> {
  const res = await (await db()).execute({
    sql: "SELECT lat, lon, accuracy, at FROM positions WHERE employee_id = ? AND kind = 'geo' AND source = 'phone' AND at >= ? ORDER BY id",
    args: [employeeId, since],
  });
  return res.rows.map((r) => ({ lat: Number(r.lat), lon: Number(r.lon), accuracy: r.accuracy == null ? null : Number(r.accuracy), at: String(r.at) }));
}

// null: nobody is followed. Only for the manager: the caller checks the role.
// Before arrival and after the end of the day there is no place and no way, only the status.
export async function loadTrack(now = new Date()): Promise<TrackData | null> {
  const person = (await listEmployees()).find((p) => p.phoneTracking);
  if (!person) return null;
  const today = (await getTodayByEmployee(now)).get(person.id);
  const open = today && !today.closed && person.status !== 'off';
  const points = open ? await gpsSince(person.id, today.cameAt) : [];
  const last = points.at(-1);
  const ageSec = last ? Math.max(0, Math.round((now.getTime() - Date.parse(last.at)) / 1000)) : 0;
  return {
    id: person.id,
    name: person.fullName,
    female: person.gender === 'f',
    status: person.status,
    cameAt: today ? localTime(new Date(today.cameAt)) : null,
    reason: open ? today.outReason : null,
    since: open && today.outSince ? localTime(new Date(today.outSince)) : null,
    last: last ? { lat: last.lat, lon: last.lon, accuracy: last.accuracy, time: localTime(new Date(last.at)), ageSec, live: ageSec <= LIVE_SECONDS } : null,
    path: open ? buildPath(points, today.cameAt) : [],
  };
}
