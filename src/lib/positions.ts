import { db, serialized } from './db';
import { KEEP_DAYS, LIVE_SECONDS, mayRecord, mayReport, type PositionInput, type Source } from './position-rules';
import type { Status } from './employees';

type Row = Record<string, unknown>;

export type LivePosition = {
  employeeId: number;
  name: string;
  female: boolean;
  // true while the open absence is a visit to a request (by car); lunch and personal are on foot
  onRequest: boolean;
  status: Status;
  kind: 'plan' | 'geo';
  x: number | null;
  y: number | null;
  lat: number | null;
  lon: number | null;
  source: Source;
  ageSec: number;
};

let lastPrune = 0;

// Saves reports. A report for someone whose day is not open (before arrival, after end of day) is dropped.
// The time is the server's, whatever the sender claims.
export async function recordPositions(points: PositionInput[], now = new Date()): Promise<{ saved: number; skipped: number }> {
  const client = await db();
  let saved = 0;
  await serialized(async () => {
    const senders = new Map<number, { status: Status; phoneTracking: boolean }>();
    const ids = [...new Set(points.flatMap((p) => (p.employeeId === null ? [] : [p.employeeId])))];
    if (ids.length) {
      const res = await client.execute({ sql: `SELECT id, status, phone_tracking FROM employees WHERE id IN (${ids.map(() => '?').join(',')})`, args: ids });
      for (const row of res.rows) senders.set(Number(row.id), { status: row.status as Status, phoneTracking: Number(row.phone_tracking) === 1 });
    }
    const rows = points
      .filter((p) => {
        const who = p.employeeId === null ? undefined : senders.get(p.employeeId);
        return !!who && mayRecord(who.status, p.kind) && mayReport(who.phoneTracking, p.source);
      })
      .map((p) => [p.employeeId, p.kind, p.kind === 'plan' ? p.x : null, p.kind === 'plan' ? p.y : null, p.kind === 'geo' ? p.lat : null, p.kind === 'geo' ? p.lon : null, p.kind === 'geo' ? (p.accuracy ?? null) : null, p.source, now.toISOString()]);
    if (rows.length) {
      await client.execute({
        sql: `INSERT INTO positions (employee_id, kind, x, y, lat, lon, accuracy, source, at) VALUES ${rows.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ')}`,
        args: rows.flat(),
      });
    }
    saved = rows.length;
    if (now.getTime() - lastPrune > 3600_000) {
      lastPrune = now.getTime();
      await client.execute({ sql: 'DELETE FROM positions WHERE at < ?', args: [new Date(now.getTime() - KEEP_DAYS * 86400_000).toISOString()] });
    }
  });
  return { saved, skipped: points.length - saved };
}

// The newest report of each person whose day is open and who reported in the last LIVE_SECONDS.
export async function livePositions(now = new Date()): Promise<LivePosition[]> {
  const client = await db();
  const since = new Date(now.getTime() - LIVE_SECONDS * 1000).toISOString();
  const res = await client.execute({
    sql: `SELECT p.employee_id, p.kind, p.x, p.y, p.lat, p.lon, p.source, p.at, e.full_name, e.gender, e.status,
            EXISTS (SELECT 1 FROM absences a JOIN workdays w ON w.id = a.workday_id
                    WHERE w.employee_id = e.id AND a.to_at IS NULL AND a.reason = 'request') AS on_request
          FROM positions p
          JOIN (SELECT MAX(id) AS id FROM positions GROUP BY employee_id) last ON last.id = p.id
          JOIN employees e ON e.id = p.employee_id
          WHERE e.status IN ('in', 'out') AND p.at >= ?
          ORDER BY e.full_name`,
    args: [since],
  });
  return res.rows.map((r: Row) => ({
    employeeId: Number(r.employee_id),
    name: String(r.full_name),
    female: r.gender === 'f',
    onRequest: Number(r.on_request) === 1,
    status: r.status as Status,
    kind: r.kind as 'plan' | 'geo',
    x: r.x == null ? null : Number(r.x),
    y: r.y == null ? null : Number(r.y),
    lat: r.lat == null ? null : Number(r.lat),
    lon: r.lon == null ? null : Number(r.lon),
    source: r.source as Source,
    ageSec: Math.round((now.getTime() - new Date(String(r.at)).getTime()) / 1000),
  }));
}
