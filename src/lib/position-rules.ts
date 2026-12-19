// What a position report looks like and who may send what. Pure, so it is easy to test.
export const SOURCES = ['sim', 'sensor', 'phone'] as const;
export type Source = (typeof SOURCES)[number];

export type PositionInput =
  | { employeeId: number | null; kind: 'plan'; x: number; y: number; source: Source }
  | { employeeId: number | null; kind: 'geo'; lat: number; lon: number; accuracy?: number | null; source: Source };

export const MAX_BATCH = 100;
export const LIVE_SECONDS = 30; // a position older than this is not shown any more

const num = (v: unknown, lo: number, hi: number): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null;

export function parsePosition(raw: unknown): PositionInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const source = SOURCES.find((s) => s === o.source) ?? 'sensor';
  const employeeId = typeof o.employeeId === 'number' && Number.isInteger(o.employeeId) && o.employeeId > 0 ? o.employeeId : null;
  if (o.kind === 'plan') {
    const x = num(o.x, 0, 100), y = num(o.y, 0, 100);
    return x === null || y === null ? null : { employeeId, kind: 'plan', x, y, source };
  }
  if (o.kind === 'geo') {
    const lat = num(o.lat, -90, 90), lon = num(o.lon, -180, 180);
    return lat === null || lon === null ? null : { employeeId, kind: 'geo', lat, lon, accuracy: num(o.accuracy, 0, 1_000_000), source };
  }
  return null;
}

export function parseBatch(body: unknown): PositionInput[] | null {
  const list = Array.isArray(body) ? body : body && typeof body === 'object' && Array.isArray((body as { points?: unknown }).points) ? (body as { points: unknown[] }).points : [body];
  if (!list.length || list.length > MAX_BATCH) return null;
  const parsed = list.map(parsePosition);
  return parsed.every((p) => p !== null) ? (parsed as PositionInput[]) : null;
}

// Privacy: a position is only kept while the person's day is open (status in office or out).
// A plan point only makes sense inside the office.
export function mayRecord(status: 'off' | 'out' | 'in', kind: 'plan' | 'geo'): boolean {
  if (status === 'off') return false;
  return kind === 'geo' || status === 'in';
}

// A person followed by phone is shown only where the phone really is: made-up (simulator) points are refused.
// Nobody else's phone is listened to.
export function mayReport(phoneTracking: boolean, source: Source): boolean {
  return phoneTracking === (source === 'phone');
}

// Privacy (PRD): the manager sees everybody; an employee sees colleagues on the office plan,
// but outside the office only their own point.
export function maySee(viewer: { id: number; role: 'admin' | 'employee' }, p: { employeeId: number; kind: 'plan' | 'geo' }): boolean {
  return viewer.role === 'admin' || p.kind === 'plan' || p.employeeId === viewer.id;
}

// Positions older than this are removed.
export const KEEP_DAYS = 7;
