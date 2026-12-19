import { db, serialized } from './db';
import type { Tx } from './db-types';
import { byLabel } from './seat-order';
import { generateRandomPlan, type Layout, type ZoneKind } from './plan-layout';
import type { Status } from './employees';

export type PlanSeat = {
  id: number;
  label: string;
  pc: string;
  x: number;
  y: number;
  occupant: { id: number; fullName: string; position: string; status: Status; female: boolean } | null;
};
export type PlanZone = { id: number; kind: ZoneKind; name: string; x: number; y: number; w: number; h: number };
export type Plan = { imageUrl: string | null; generation: number; seats: PlanSeat[]; zones: PlanZone[] };

type Row = Record<string, unknown>;

// Replaces all seats and zones. Employees are re-attached from the layout; ids are not kept.
async function writeLayout(tx: Tx, layout: Layout, newGeneration: boolean) {
  await tx.execute('UPDATE employees SET seat_id = NULL');
  await tx.execute('DELETE FROM seats');
  await tx.execute('DELETE FROM zones');
  for (const s of layout.seats) {
    const res = await tx.execute({
      sql: 'INSERT INTO seats (label, pc, x, y) VALUES (?, ?, ?, ?) RETURNING id',
      args: [s.label, s.pc || null, s.x, s.y],
    });
    if (s.employeeId !== null) {
      await tx.execute({ sql: 'UPDATE employees SET seat_id = ? WHERE id = ?', args: [Number(res.rows[0].id), s.employeeId] });
    }
  }
  for (const z of layout.zones) {
    await tx.execute({
      sql: 'INSERT INTO zones (kind, name, x, y, w, h) VALUES (?, ?, ?, ?, ?, ?)',
      args: [z.kind, z.name, z.x, z.y, z.w, z.h],
    });
  }
  await tx.execute({
    sql: `INSERT INTO office_plan (id, generation) VALUES (1, 1)
          ON CONFLICT(id) DO UPDATE SET generation = office_plan.generation + ?`,
    args: [newGeneration ? 1 : 0],
  });
}

async function inTransaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
  const tx = await (await db()).transaction('write');
  try {
    const result = await work(tx);
    await tx.commit();
    return result;
  } finally {
    tx.close();
  }
}

async function randomLayoutForEmployees(tx: Tx): Promise<Layout> {
  const layout = generateRandomPlan();
  const people = await tx.execute({ sql: 'SELECT id FROM employees ORDER BY id LIMIT ?', args: [layout.seats.length] });
  people.rows.forEach((p, i) => (layout.seats[i].employeeId = Number(p.id)));
  return layout;
}

// First visit without a plan: draw a random one (11 desks) and sit the first employees at it.
export async function ensurePlan(): Promise<void> {
  const client = await db();
  if ((await client.execute('SELECT 1 FROM office_plan WHERE id = 1')).rows.length) return;
  await serialized(async () => {
    await inTransaction(async (tx) => {
      if ((await tx.execute('SELECT 1 FROM office_plan WHERE id = 1')).rows.length) return;
      await writeLayout(tx, await randomLayoutForEmployees(tx), false);
    });
  });
}

// Admin pressed "generate": the current layout is replaced. The picture is removed too.
export function regeneratePlan(): Promise<string | null> {
  return serialized(() =>
    inTransaction(async (tx) => {
      const old = (await tx.execute('SELECT image_file FROM office_plan WHERE id = 1')).rows[0];
      await writeLayout(tx, await randomLayoutForEmployees(tx), true);
      await tx.execute({ sql: 'UPDATE office_plan SET image_file = NULL, image_ver = ? WHERE id = 1', args: [Date.now()] });
      return old?.image_file == null ? null : String(old.image_file);
    }),
  );
}

export function saveLayout(layout: Layout): Promise<'employeeMissing' | null> {
  return serialized(async () => {
    const ids = layout.seats.flatMap((s) => (s.employeeId === null ? [] : [s.employeeId]));
    if (ids.length) {
      const found = await (await db()).execute({
        sql: `SELECT COUNT(*) AS c FROM employees WHERE id IN (${ids.map(() => '?').join(',')})`,
        args: ids,
      });
      if (Number(found.rows[0].c) !== ids.length) return 'employeeMissing';
    }
    await inTransaction((tx) => writeLayout(tx, layout, false));
    return null;
  });
}

// Returns the previous file name so the caller can delete it.
export function setPlanImage(file: string | null): Promise<string | null> {
  return serialized(() =>
    inTransaction(async (tx) => {
      await tx.execute('INSERT INTO office_plan (id) VALUES (1) ON CONFLICT DO NOTHING');
      const old = (await tx.execute('SELECT image_file FROM office_plan WHERE id = 1')).rows[0];
      await tx.execute({ sql: 'UPDATE office_plan SET image_file = ?, image_ver = ? WHERE id = 1', args: [file, Date.now()] });
      return old?.image_file == null ? null : String(old.image_file);
    }),
  );
}

export async function getPlanImageFile(): Promise<string | null> {
  const r = (await (await db()).execute('SELECT image_file FROM office_plan WHERE id = 1')).rows[0];
  return r?.image_file == null ? null : String(r.image_file);
}

export async function getPlan(): Promise<Plan> {
  await ensurePlan();
  const client = await db();
  const [seats, zones, meta] = await Promise.all([
    client.execute(`SELECT s.id, s.label, s.pc, s.x, s.y, e.id AS emp_id, e.full_name, e.position, e.status, e.gender
      FROM seats s LEFT JOIN employees e ON e.seat_id = s.id`),
    client.execute('SELECT id, kind, name, x, y, w, h FROM zones ORDER BY id'),
    client.execute('SELECT image_file, image_ver, generation FROM office_plan WHERE id = 1'),
  ]);
  const m = meta.rows[0] as unknown as Row;
  return {
    imageUrl: m.image_file == null ? null : `/api/office-plan/image?v=${Number(m.image_ver)}`,
    generation: Number(m.generation),
    seats: seats.rows.sort(byLabel).map((r) => {
      const x = r as unknown as Row;
      return {
        id: Number(x.id),
        label: String(x.label),
        pc: x.pc == null ? '' : String(x.pc),
        x: Number(x.x),
        y: Number(x.y),
        occupant:
          x.emp_id == null
            ? null
            : { id: Number(x.emp_id), fullName: String(x.full_name), position: String(x.position), status: x.status as Status, female: x.gender === 'f' },
      };
    }),
    zones: zones.rows.map((r) => {
      const z = r as unknown as Row;
      return { id: Number(z.id), kind: z.kind as ZoneKind, name: String(z.name), x: Number(z.x), y: Number(z.y), w: Number(z.w), h: Number(z.h) };
    }),
  };
}
