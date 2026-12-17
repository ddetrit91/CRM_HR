// Office plan geometry. Every position is a PERCENT of the plan (0..100 of its width and height),
// so seats and zones stay in place when the picture is shown at any size.
export const ZONE_KINDS = ['kitchen', 'meeting', 'restroom', 'reception', 'server', 'lounge', 'director', 'print', 'storage', 'phone'] as const;
export type ZoneKind = (typeof ZONE_KINDS)[number];

export type LayoutSeat = { label: string; pc: string; x: number; y: number; employeeId: number | null };
export type LayoutZone = { kind: ZoneKind; name: string; x: number; y: number; w: number; h: number };
export type Layout = { seats: LayoutSeat[]; zones: LayoutZone[] };

export const ZONE_ICON: Record<ZoneKind, string> = {
  kitchen: '☕', meeting: '👥', restroom: '🚻', reception: '🛎', server: '🖥', lounge: '🛋', director: '💼', print: '🖨', storage: '📦', phone: '📞',
};

export const LIMITS = { seats: 60, zones: 40, label: 10, pc: 20, zoneName: 40, minZone: 2 };
// Width / height of the generated (picture-less) plan.
export const PLAN_ASPECT = 1.45;
// Approximate size of a desk card, in percent of the plan (at the narrowest display width).
export const SEAT_W = 13;
export const SEAT_H = 21;

const PC_RE = /^[\p{L}\p{N}][\p{L}\p{N} _.-]*$/u;
const round2 = (n: number) => Math.round(n * 100) / 100;
const inRange = (n: unknown, min: number, max: number): n is number => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;

export type LayoutError =
  | 'layoutInvalid'
  | 'tooMany'
  | 'seatLabelRequired'
  | 'seatLabelDuplicate'
  | 'pcInvalid'
  | 'pcDuplicate'
  | 'employeeDuplicate'
  | 'employeeMissing'
  | 'zoneInvalid';

export function parseLayout(raw: string): { ok: true; value: Layout } | { ok: false; error: LayoutError } {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'layoutInvalid' };
  }
  const d = data as { seats?: unknown; zones?: unknown } | null;
  if (!d || !Array.isArray(d.seats) || !Array.isArray(d.zones)) return { ok: false, error: 'layoutInvalid' };
  if (d.seats.length > LIMITS.seats || d.zones.length > LIMITS.zones) return { ok: false, error: 'tooMany' };

  const labels = new Set<string>();
  const pcs = new Set<string>();
  const employees = new Set<number>();
  const seats: LayoutSeat[] = [];
  for (const s of d.seats as Record<string, unknown>[]) {
    const label = typeof s?.label === 'string' ? s.label.trim() : '';
    const pc = typeof s?.pc === 'string' ? s.pc.trim() : '';
    if (!label || label.length > LIMITS.label) return { ok: false, error: 'seatLabelRequired' };
    if (labels.has(label.toLowerCase())) return { ok: false, error: 'seatLabelDuplicate' };
    labels.add(label.toLowerCase());
    if (pc && (pc.length > LIMITS.pc || !PC_RE.test(pc))) return { ok: false, error: 'pcInvalid' };
    if (pc && pcs.has(pc.toLowerCase())) return { ok: false, error: 'pcDuplicate' };
    if (pc) pcs.add(pc.toLowerCase());
    if (!inRange(s.x, 0, 100) || !inRange(s.y, 0, 100)) return { ok: false, error: 'layoutInvalid' };
    const employeeId = s.employeeId == null ? null : Number(s.employeeId);
    if (employeeId !== null) {
      if (!Number.isInteger(employeeId) || employeeId <= 0) return { ok: false, error: 'layoutInvalid' };
      if (employees.has(employeeId)) return { ok: false, error: 'employeeDuplicate' };
      employees.add(employeeId);
    }
    seats.push({ label, pc, x: round2(s.x), y: round2(s.y), employeeId });
  }

  const zones: LayoutZone[] = [];
  for (const z of d.zones as Record<string, unknown>[]) {
    const name = typeof z?.name === 'string' ? z.name.trim() : '';
    if (!ZONE_KINDS.includes(z?.kind as ZoneKind) || name.length > LIMITS.zoneName) return { ok: false, error: 'zoneInvalid' };
    if (!inRange(z.x, 0, 100) || !inRange(z.y, 0, 100) || !inRange(z.w, LIMITS.minZone, 100) || !inRange(z.h, LIMITS.minZone, 100)) {
      return { ok: false, error: 'zoneInvalid' };
    }
    if (z.x + z.w > 100.01 || z.y + z.h > 100.01) return { ok: false, error: 'zoneInvalid' };
    zones.push({ kind: z.kind as ZoneKind, name, x: round2(z.x), y: round2(z.y), w: round2(z.w), h: round2(z.h) });
  }
  return { ok: true, value: { seats, zones } };
}

// ---------- random plan ----------
// A tidy open-plan office: a band of large rooms along the top wall, a band of small rooms along the
// bottom wall, and the desks in even rows in the open space between them. Only the choice and the order
// of rooms, and the shape of the desk rows, are random.

const WEIGHT: Record<ZoneKind, number> = {
  meeting: 1.5,
  reception: 1.1,
  kitchen: 1.1,
  lounge: 1.1,
  director: 1,
  restroom: 0.8,
  server: 0.8,
  print: 0.7,
  storage: 0.8,
  phone: 0.7,
};
const TOP_REQUIRED: ZoneKind[] = ['reception', 'meeting', 'kitchen'];
const TOP_OPTIONAL: ZoneKind[] = ['lounge', 'director'];
const BOTTOM_OPTIONAL: ZoneKind[] = ['server', 'print', 'storage', 'phone'];

export const DOOR_GAP = 12; // width of the entrance passage in the bottom wall, percent
const MARGIN = 2;
const GAP = 1;
const TOP = { y: 2, h: 27 };
const BOTTOM = { y: 78, h: 20 };

export function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Rooms side by side, widths proportional to their weight. With `doorGap` the row is split in two halves
// around an open passage in the middle (the entrance), so the door in the wall is never walled in.
function band(kinds: ZoneKind[], y: number, h: number, doorGap = 0): LayoutZone[] {
  const place = (group: ZoneKind[], from: number, to: number): LayoutZone[] => {
    const usable = to - from - GAP * (group.length - 1);
    const total = group.reduce((sum, k) => sum + WEIGHT[k], 0);
    let x = from;
    return group.map((kind) => {
      const w = (usable * WEIGHT[kind]) / total;
      const zone = { kind, name: '', x: round2(x), y, w: round2(w), h };
      x += w + GAP;
      return zone;
    });
  };
  if (!doorGap) return place(kinds, MARGIN, 100 - MARGIN);
  const left = kinds.slice(0, Math.ceil(kinds.length / 2));
  const right = kinds.slice(left.length);
  return [...place(left, MARGIN, 50 - doorGap / 2), ...place(right, 50 + doorGap / 2, 100 - MARGIN)];
}

// Desks in even rows, each row centred. Rows run left to right, top to bottom.
function deskRows(counts: number[]): { x: number; y: number }[] {
  const cols = Math.max(...counts);
  const cell = (100 - 8) / cols;
  const rowY = counts.length === 1 ? [53] : counts.length === 2 ? [42, 64] : [38, 53, 68];
  return counts.flatMap((n, r) =>
    Array.from({ length: n }, (_, i) => ({ x: 4 + cell * ((cols - n) / 2 + i + 0.5), y: rowY[r] })),
  );
}

const ROW_SHAPES: Record<number, number[][]> = {
  11: [[6, 5], [5, 6]],
};

export function generateRandomPlan(rng: () => number = Math.random, seatCount = 11): Layout {
  const top = shuffle([...TOP_REQUIRED, ...shuffle(TOP_OPTIONAL, rng).slice(0, Math.floor(rng() * 2))], rng);
  const bottomExtra = 2 + Math.floor(rng() * 2); // restroom + 2..3 small rooms
  const bottom = shuffle(['restroom' as ZoneKind, ...shuffle(BOTTOM_OPTIONAL, rng).slice(0, bottomExtra)], rng);
  const zones = [...band(top, TOP.y, TOP.h), ...band(bottom, BOTTOM.y, BOTTOM.h, DOOR_GAP)];

  const shapes = ROW_SHAPES[seatCount];
  let rows: number[];
  if (shapes) rows = shapes[Math.floor(rng() * shapes.length)];
  else {
    const perRow = Math.ceil(seatCount / 2);
    rows = [perRow, seatCount - perRow];
  }
  const seats = deskRows(rows).map((p, i) => ({
    label: String(i + 1),
    pc: `ПК-${pad2(i + 1)}`,
    x: round2(p.x),
    y: p.y,
    employeeId: null,
  }));
  return { seats, zones };
}
