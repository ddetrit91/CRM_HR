// Pure movement logic for the simulation: walking around the office plan and driving around the city.
// No database, no network: everything takes a random function so it can be tested with a fixed seed.
import { SEAT_H, SEAT_W } from './plan-layout';

export type Pt = { x: number; y: number }; // percent of the plan width / height
export type Rect = { x: number; y: number; w: number; h: number }; // top-left corner, percent
export type Geo = { lat: number; lon: number };
export type Rng = () => number;

// ---------- path finding on the office plan ----------

const N = 100; // grid of 1% cells
const DESK_MARGIN = 1; // people keep this far from desks (percent)

const clampCell = (v: number) => Math.min(N - 1, Math.max(0, Math.floor(v)));
const cellOf = (p: Pt) => clampCell(p.y) * N + clampCell(p.x);

export function deskRect(seat: Pt): Rect {
  return { x: seat.x - SEAT_W / 2, y: seat.y - SEAT_H / 2, w: SEAT_W, h: SEAT_H };
}

function blockedGrid(rects: Rect[]): Uint8Array {
  const grid = new Uint8Array(N * N);
  for (const r of rects) {
    const x0 = clampCell(r.x - DESK_MARGIN), x1 = clampCell(r.x + r.w + DESK_MARGIN);
    const y0 = clampCell(r.y - DESK_MARGIN), y1 = clampCell(r.y + r.h + DESK_MARGIN);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const cx = x + 0.5, cy = y + 0.5;
        if (cx > r.x - DESK_MARGIN && cx < r.x + r.w + DESK_MARGIN && cy > r.y - DESK_MARGIN && cy < r.y + r.h + DESK_MARGIN) grid[y * N + x] = 1;
      }
    }
  }
  return grid;
}

// Straight line between two points crosses no blocked cell.
function visible(grid: Uint8Array, a: Pt, b: Pt): boolean {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.5);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (grid[cellOf({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })]) return false;
  }
  return true;
}

// Shortest walk from `from` to `to` that goes around the desks, as a short list of corner points.
export function findPath(from: Pt, to: Pt, desks: Rect[]): Pt[] {
  const grid = blockedGrid(desks);
  const start = cellOf(from), goal = cellOf(to);
  grid[start] = 0;
  grid[goal] = 0;

  const prev = new Int32Array(N * N).fill(-1);
  prev[start] = start;
  const queue = [start];
  for (let head = 0; head < queue.length && prev[goal] < 0; head++) {
    const cur = queue[head];
    const x = cur % N, y = (cur - x) / N;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const next = ny * N + nx;
      if (prev[next] >= 0 || grid[next]) continue;
      prev[next] = cur;
      queue.push(next);
    }
  }
  if (prev[goal] < 0) return [to];

  const cells: Pt[] = [];
  for (let c = goal; c !== start; c = prev[c]) cells.push({ x: (c % N) + 0.5, y: Math.floor(c / N) + 0.5 });
  cells.reverse();

  // keep only the corners: from each point jump to the farthest point that is still in sight
  const points = [from, ...cells.slice(0, -1), to];
  const path: Pt[] = [];
  let at = 0;
  while (at < points.length - 1) {
    let far = points.length - 1;
    while (far > at + 1 && !visible(grid, points[at], points[far])) far--;
    path.push(points[far]);
    at = far;
  }
  return path;
}

// Moves along the path by at most `step`, and never past the next corner, so one tick is always a straight line.
export function moveAlong(pos: Pt, path: Pt[], step: number): { pos: Pt; path: Pt[] } {
  if (!path.length) return { pos, path };
  const [next, ...rest] = path;
  const dist = Math.hypot(next.x - pos.x, next.y - pos.y);
  if (dist <= step) return { pos: next, path: rest };
  const k = step / dist;
  return { pos: { x: pos.x + (next.x - pos.x) * k, y: pos.y + (next.y - pos.y) * k }, path };
}

// ---------- a person walking around the office ----------

export type PlanState = { pos: Pt; path: Pt[]; dwell: number };
export type PlanWorld = { seat: Pt | null; zones: Rect[]; seats: Pt[]; walls?: Rect[] };

export const DOOR: Pt = { x: 50, y: 97 };
export const PLAN_STEP = 9; // percent per tick (3 seconds)

const sameDesk = (a: Pt, b: Pt) => a.x === b.x && a.y === b.y;
// People walk around other desks and through doorways, never through room walls.
const obstacles = (world: PlanWorld): Rect[] => [
  ...world.seats.filter((s) => !world.seat || !sameDesk(s, world.seat)).map(deskRect),
  ...(world.walls ?? []),
  // the tabletop in front of one's own chair, so the chair is reached from behind or from the side
  ...(world.seat ? [{ x: world.seat.x - 5.5, y: world.seat.y + 1.5, w: 11, h: 6 }] : []),
];

// A spot inside a room on the side of the open office; the furniture stands along the outer wall.
export function roomSpot(zone: Rect, rng: Rng): Pt {
  return { x: zone.x + zone.w * (0.2 + 0.6 * rng()), y: zone.y + zone.h * (zone.y > 50 ? 0.15 + 0.2 * rng() : 0.65 + 0.2 * rng()) };
}

// A person who has just come in through the door and walks to their desk.
export function enterOffice(world: PlanWorld): PlanState {
  const goal = world.seat ?? DOOR;
  return { pos: DOOR, path: findPath(DOOR, goal, obstacles(world)), dwell: 0 };
}

export function sitDown(world: PlanWorld): PlanState {
  return { pos: world.seat ?? DOOR, path: [], dwell: 1 };
}

export function planTick(state: PlanState, world: PlanWorld, rng: Rng): PlanState {
  if (state.path.length) {
    const moved = moveAlong(state.pos, state.path, PLAN_STEP);
    return { ...moved, dwell: moved.path.length ? 0 : 2 + Math.floor(rng() * 4) };
  }
  if (state.dwell > 0) return { ...state, dwell: state.dwell - 1 };

  const atSeat = world.seat !== null && sameDesk(state.pos, world.seat);
  const goBack = world.seat !== null && !atSeat && (rng() < 0.35 || world.zones.length === 0);
  let target: Pt;
  if (goBack) target = world.seat!;
  else if (world.zones.length) target = roomSpot(world.zones[Math.floor(rng() * world.zones.length)], rng);
  else return { ...state, dwell: 3 };
  return { pos: state.pos, path: findPath(state.pos, target, obstacles(world)), dwell: 0 };
}

// ---------- a person outside: driving or walking around the city ----------

export const OFFICE_GEO: Geo = { lat: 41.3111, lon: 69.2797 }; // made-up office, centre of Tashkent
export const GEO_STEP = 0.0035; // degrees of latitude per tick, about 390 m
const CITY = { lat: [41.22, 41.38], lon: [69.12, 69.36] } as const;

export type GeoState = { pos: Geo; target: Geo | null };

const metric = (a: Geo, b: Geo) => ({ dy: b.lat - a.lat, dx: (b.lon - a.lon) * Math.cos((a.lat * Math.PI) / 180) });
export const geoDistance = (a: Geo, b: Geo) => {
  const { dx, dy } = metric(a, b);
  return Math.hypot(dx, dy);
};

export function stepToward(from: Geo, to: Geo, step: number): Geo {
  const dist = geoDistance(from, to);
  if (dist <= step) return to;
  const k = step / dist;
  return { lat: from.lat + (to.lat - from.lat) * k, lon: from.lon + (to.lon - from.lon) * k };
}

const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, v));

// Somewhere new to wander to, not too close and not too far from where the person is.
export function wanderTarget(from: Geo, rng: Rng): Geo {
  const angle = rng() * Math.PI * 2;
  const far = 0.015 + rng() * 0.03;
  return {
    lat: clamp(from.lat + Math.sin(angle) * far, CITY.lat),
    lon: clamp(from.lon + (Math.cos(angle) * far) / Math.cos((from.lat * Math.PI) / 180), CITY.lon),
  };
}

// Goes to the request address if there is one and stays there; otherwise wanders along random legs.
export function geoTick(state: GeoState, destination: Geo | null, rng: Rng): GeoState {
  if (destination) {
    if (geoDistance(state.pos, destination) < 1e-6) return { pos: destination, target: destination };
    return { pos: stepToward(state.pos, destination, GEO_STEP), target: destination };
  }
  let target = state.target;
  if (!target || geoDistance(state.pos, target) < 1e-6) target = wanderTarget(state.pos, rng);
  return { pos: stepToward(state.pos, target, GEO_STEP), target };
}

// ---------- reproducible random numbers (tests, demo) ----------

export function seededRng(seed: number): Rng {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
