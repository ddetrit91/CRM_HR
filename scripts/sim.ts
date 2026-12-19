// The movement simulator (runs until stopped). Start / stop it with: npm run sim
// Every 3 seconds: people "in the office" walk between rooms, people "out" drive to their request address or wander the city.
// Positions are POSTed to /api/positions with the device key, exactly as real sensors will do.
import { roomWalls } from '../src/lib/rooms';
import { db } from '../src/lib/db';
import { performAction, listOpenRequests } from '../src/lib/attendance';
import { localDate } from '../src/lib/time';
import {
  enterOffice, geoTick, OFFICE_GEO, planTick, sitDown,
  type Geo, type GeoState, type PlanState, type PlanWorld, type Pt,
} from '../src/lib/sim-movement';

process.loadEnvFile?.('.env.local');

const TICK_MS = 3000;
const URL_BASE = process.env.SIM_URL || 'http://localhost:3100';
const KEY = process.env.POSITIONS_API_KEY;
if (!KEY) {
  console.error('POSITIONS_API_KEY is not set in .env.local');
  process.exit(1);
}

type Row = Record<string, unknown>;
type Person = { id: number; name: string; status: 'in' | 'out'; seat: Pt | null; destination: Geo | null };

const log = (msg: string) => console.log(`${new Date().toLocaleTimeString('ru-RU', { timeZone: 'Asia/Tashkent' })} ${msg}`);
const toPt = (r: Row, x: string, y: string): Pt | null => (r[x] == null ? null : { x: Number(r[x]), y: Number(r[y]) });

async function loadPeople(): Promise<Person[]> {
  const res = await (await db()).execute({
    sql: `SELECT e.id, e.full_name, e.status, s.x AS sx, s.y AS sy, r.lat AS rlat, r.lon AS rlon
          FROM employees e
          LEFT JOIN seats s ON s.id = e.seat_id
          LEFT JOIN workdays w ON w.employee_id = e.id AND w.date = ?
          LEFT JOIN absences a ON a.workday_id = w.id AND a.to_at IS NULL
          LEFT JOIN requests r ON r.id = a.request_id
          WHERE e.status IN ('in', 'out')`,
    args: [localDate(new Date())],
  });
  return res.rows.map((r: Row) => ({
    id: Number(r.id),
    name: String(r.full_name),
    status: r.status as 'in' | 'out',
    seat: toPt(r, 'sx', 'sy'),
    destination: r.rlat == null || r.rlon == null ? null : { lat: Number(r.rlat), lon: Number(r.rlon) },
  }));
}

async function loadRooms() {
  const client = await db();
  const zones = (await client.execute('SELECT x, y, w, h FROM zones')).rows.map((r: Row) => ({ x: Number(r.x), y: Number(r.y), w: Number(r.w), h: Number(r.h) }));
  const seats = (await client.execute('SELECT x, y FROM seats')).rows.map((r: Row) => ({ x: Number(r.x), y: Number(r.y) }));
  return { zones, seats, walls: roomWalls(zones) };
}

// --demo: make the fictional staff "arrive" so there is someone to move. One of them who has an open request
// goes out to it, another goes to lunch. (npm run sim:reset undoes this.)
async function demoStart() {
  const off = (await (await db()).execute("SELECT id, full_name FROM employees WHERE status = 'off' ORDER BY id")).rows;
  const arrived: number[] = [];
  for (const r of off) {
    const id = Number(r.id);
    if ((await performAction(id, { type: 'arrive' })) !== null) continue; // e.g. the day is already finished
    arrived.push(id);
    log(`demo: ${String(r.full_name)} marked as arrived`);
  }
  let onRequest = false;
  for (const id of arrived.slice(1)) {
    const request = (await listOpenRequests(id))[0];
    if (request && !onRequest) {
      onRequest = true;
      await performAction(id, { type: 'leave', reason: 'request', requestId: request.id });
      log(`demo: employee ${id} goes to request «${request.title}»`);
    } else if (onRequest) {
      await performAction(id, { type: 'leave', reason: 'lunch' });
      log(`demo: employee ${id} goes to lunch`);
      break;
    }
  }
}

async function send(points: unknown[]) {
  if (!points.length) return;
  try {
    const res = await fetch(`${URL_BASE}/api/positions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${KEY}` },
      body: JSON.stringify({ points }),
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) log(`server answered ${res.status}`);
  } catch {
    log(`server ${URL_BASE} does not answer, will try again`);
  }
}

async function main() {
  if (process.argv.includes('--demo')) await demoStart();
  const plans = new Map<number, PlanState>();
  const geos = new Map<number, GeoState>();
  log(`simulation started, sending to ${URL_BASE} every ${TICK_MS / 1000} s`);

  const tick = async () => {
    const [people, rooms] = await Promise.all([loadPeople(), loadRooms()]);
    const points: unknown[] = [];
    for (const p of people) {
      if (p.status === 'in') {
        const world: PlanWorld = { seat: p.seat, zones: rooms.zones, seats: rooms.seats, walls: rooms.walls };
        let state = plans.get(p.id);
        if (!state) state = geos.has(p.id) ? enterOffice(world) : sitDown(world);
        else state = planTick(state, world, Math.random);
        geos.delete(p.id);
        plans.set(p.id, state);
        points.push({ employeeId: p.id, kind: 'plan', x: state.pos.x, y: state.pos.y, source: 'sim' });
      } else {
        const state = geoTick(geos.get(p.id) ?? { pos: OFFICE_GEO, target: null }, p.destination, Math.random);
        plans.delete(p.id);
        geos.set(p.id, state);
        points.push({ employeeId: p.id, kind: 'geo', lat: state.pos.lat, lon: state.pos.lon, source: 'sim' });
      }
    }
    for (const id of [...plans.keys(), ...geos.keys()]) if (!people.some((p) => p.id === id)) { plans.delete(id); geos.delete(id); }
    await send(points);
  };

  let busy = false;
  const run = () => {
    if (busy) return;
    busy = true;
    tick().catch((e) => log(`error: ${e instanceof Error ? e.message : e}`)).finally(() => { busy = false; });
  };
  run();
  setInterval(run, TICK_MS);
}

main();
