import { db, serialized } from './db';
import { checkAction, type Action, type Reason, type RuleError } from './attendance-rules';
import { closeForgottenDays } from './forgotten-days';
import { lateMinutes, localDate } from './time';
import type { Status } from './employees';

type Row = Record<string, unknown>;
const str = (v: unknown) => (v == null ? null : String(v));

type ActionError = RuleError | 'badRequest' | null;

export async function performAction(employeeId: number, action: Action, now = new Date()): Promise<ActionError> {
  await closeForgottenDays(now);
  return serialized(() => applyAction(employeeId, action, now));
}

async function applyAction(employeeId: number, action: Action, now: Date): Promise<ActionError> {
  const at = now.toISOString();
  const tx = await (await db()).transaction('write');
  try {
    const emp = (await tx.execute({ sql: 'SELECT status FROM employees WHERE id = ?', args: [employeeId] })).rows[0];
    if (!emp) return 'badRequest';
    const day = (
      await tx.execute({
        sql: 'SELECT id, closed FROM workdays WHERE employee_id = ? AND date = ?',
        args: [employeeId, localDate(now)],
      })
    ).rows[0];

    const error = checkAction(emp.status as Status, day ? { closed: day.closed != null } : null, action);
    if (error) return error;

    let status: Status = 'in';
    if (action.type === 'arrive') {
      await tx.execute({
        sql: 'INSERT INTO workdays (employee_id, date, came_at, late_minutes) VALUES (?, ?, ?, ?)',
        args: [employeeId, localDate(now), at, lateMinutes(now)],
      });
    } else {
      const workdayId = Number(day!.id);
      // Any open absence ends now (return, or end of day while outside).
      await tx.execute({
        sql: 'UPDATE absences SET to_at = ? WHERE workday_id = ? AND to_at IS NULL',
        args: [at, workdayId],
      });
      if (action.type === 'leave') {
        const requestId = action.reason === 'request' ? action.requestId! : null;
        if (requestId !== null) {
          const own = await tx.execute({
            sql: "SELECT 1 FROM requests WHERE id = ? AND executor_id = ? AND status <> 'done'",
            args: [requestId, employeeId],
          });
          if (!own.rows.length) return 'badRequest';
        }
        await tx.execute({
          sql: 'INSERT INTO absences (workday_id, reason, request_id, from_at) VALUES (?, ?, ?, ?)',
          args: [workdayId, action.reason, requestId, at],
        });
        if (action.reason === 'end_of_day') {
          status = 'off';
          await tx.execute({
            sql: "UPDATE workdays SET left_at = ?, closed = 'end_of_day' WHERE id = ?",
            args: [at, workdayId],
          });
        } else {
          status = 'out';
        }
      }
    }
    await tx.execute({ sql: 'UPDATE employees SET status = ? WHERE id = ?', args: [status, employeeId] });
    await tx.commit();
    return null;
  } finally {
    tx.close();
  }
}

// Manager's action: open today's finished day again.
export function reopenDay(employeeId: number, now = new Date()): Promise<boolean> {
  return serialized(() => applyReopen(employeeId, now));
}

async function applyReopen(employeeId: number, now: Date): Promise<boolean> {
  const tx = await (await db()).transaction('write');
  try {
    const day = (
      await tx.execute({
        sql: "SELECT id FROM workdays WHERE employee_id = ? AND date = ? AND closed = 'end_of_day'",
        args: [employeeId, localDate(now)],
      })
    ).rows[0];
    if (!day) return false;
    await tx.execute({
      sql: "UPDATE absences SET to_at = ? WHERE workday_id = ? AND reason = 'end_of_day' AND to_at IS NULL",
      args: [now.toISOString(), Number(day.id)],
    });
    await tx.execute({ sql: 'UPDATE workdays SET left_at = NULL, closed = NULL WHERE id = ?', args: [Number(day.id)] });
    await tx.execute({ sql: "UPDATE employees SET status = 'in' WHERE id = ?", args: [employeeId] });
    await tx.commit();
    return true;
  } finally {
    tx.close();
  }
}

export type Absence = { reason: Reason; from: string; to: string | null; requestTitle: string | null };
export type Workday = {
  id: number;
  date: string;
  cameAt: string;
  leftAt: string | null;
  lateMinutes: number;
  closed: 'end_of_day' | 'forgotten' | null;
  absences: Absence[];
};

// Personal history: callers must pass the signed-in user's own id (or be an admin).
export async function getWorkdays(employeeId: number, limit = 7): Promise<Workday[]> {
  const client = await db();
  const days = await client.execute({
    sql: 'SELECT * FROM workdays WHERE employee_id = ? ORDER BY date DESC LIMIT ?',
    args: [employeeId, limit],
  });
  return Promise.all(
    days.rows.map(async (r) => {
      const d = r as unknown as Row;
      const abs = await client.execute({
        sql: `SELECT a.reason, a.from_at, a.to_at, r.title FROM absences a
              LEFT JOIN requests r ON r.id = a.request_id WHERE a.workday_id = ? ORDER BY a.from_at, a.id`,
        args: [Number(d.id)],
      });
      return {
        id: Number(d.id),
        date: String(d.date),
        cameAt: String(d.came_at),
        leftAt: str(d.left_at),
        lateMinutes: Number(d.late_minutes),
        closed: str(d.closed) as Workday['closed'],
        absences: abs.rows.map((a) => ({
          reason: a.reason as Reason,
          from: String(a.from_at),
          to: str(a.to_at),
          requestTitle: str(a.title),
        })),
      };
    }),
  );
}

export async function hasWorkdayToday(employeeId: number, now = new Date()): Promise<boolean> {
  const res = await (await db()).execute({
    sql: 'SELECT 1 FROM workdays WHERE employee_id = ? AND date = ?',
    args: [employeeId, localDate(now)],
  });
  return res.rows.length > 0;
}

export type TodayInfo = { cameAt: string; lateMinutes: number; closed: boolean; outReason: Reason | null; outSince: string | null; returnedAt: string | null };

// Today's facts for everyone, for the manager's view only.
export async function getTodayByEmployee(now = new Date()): Promise<Map<number, TodayInfo>> {
  const res = await (await db()).execute({
    sql: `SELECT w.employee_id, w.came_at, w.late_minutes, w.closed,
            (SELECT reason FROM absences a WHERE a.workday_id = w.id AND a.to_at IS NULL ORDER BY a.id DESC LIMIT 1) AS out_reason,
            (SELECT from_at FROM absences a WHERE a.workday_id = w.id AND a.to_at IS NULL ORDER BY a.id DESC LIMIT 1) AS out_since,
            (SELECT MAX(to_at) FROM absences a WHERE a.workday_id = w.id) AS returned_at
          FROM workdays w WHERE w.date = ?`,
    args: [localDate(now)],
  });
  return new Map(
    res.rows.map((r) => [
      Number(r.employee_id),
      {
        cameAt: String(r.came_at),
        lateMinutes: Number(r.late_minutes),
        closed: r.closed != null,
        outReason: str(r.out_reason) as Reason | null,
        outSince: str(r.out_since),
        returnedAt: str(r.returned_at),
      },
    ]),
  );
}

export async function listOpenRequests(employeeId: number): Promise<{ id: number; title: string; client: string }[]> {
  const res = await (await db()).execute({
    sql: `SELECT r.id, r.title, c.name FROM requests r JOIN clients c ON c.id = r.client_id
          WHERE r.executor_id = ? AND r.status <> 'done' ORDER BY r.due_date IS NOT NULL, r.due_date, r.id`,
    args: [employeeId],
  });
  return res.rows.map((r) => ({ id: Number(r.id), title: String(r.title), client: String(r.name) }));
}
