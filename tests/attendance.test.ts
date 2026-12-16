import { beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// A throw-away database; the real data/office.db is never touched.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'office-crm-'));
process.env.DATABASE_URL = `file:${path.join(dir, 'test.db').replaceAll('\\', '/')}`;

const at = (date: string, time: string) => new Date(`${date}T${time}:00+05:00`);

describe('attendance flow', async () => {
  const { db } = await import('@/lib/db');
  const a = await import('@/lib/attendance');
  const { getEmployee } = await import('@/lib/employees');
  const { closeForgottenDays } = await import('@/lib/forgotten-days');
  let me = 0;
  let other = 0;
  let requestId = 0;
  const status = async (id: number) =>
    String((await (await db()).execute({ sql: 'SELECT status FROM employees WHERE id = ?', args: [id] })).rows[0].status);

  beforeAll(async () => {
    const c = await db();
    const add = async (login: string) =>
      Number(
        (
          await c.execute({
            sql: "INSERT INTO employees (full_name, position, login, password_hash, role) VALUES ('T', 'T', ?, 'x', 'employee')",
            args: [login],
          })
        ).lastInsertRowid,
      );
    me = await add('me');
    other = await add('other');
    await c.execute("INSERT INTO clients (name, contact, phone, address) VALUES ('c', 'c', '0', 'a')");
    requestId = Number(
      (await c.execute({ sql: "INSERT INTO requests (client_id, executor_id, title, address) VALUES (1, ?, 'visit', 'a')", args: [me] }))
        .lastInsertRowid,
    );
  });

  it('goes through a whole day', async () => {
    const d = '2026-03-10';
    expect(await a.performAction(me, { type: 'leave', reason: 'lunch' }, at(d, '08:00'))).toBe('notAtWork');
    expect(await a.performAction(me, { type: 'arrive' }, at(d, '09:12'))).toBeNull();
    expect(await a.performAction(me, { type: 'arrive' }, at(d, '09:13'))).toBe('alreadyArrived');
    expect(await a.performAction(me, { type: 'return' }, at(d, '10:00'))).toBe('notOut');
    expect(await a.performAction(me, { type: 'leave', reason: 'request' }, at(d, '10:00'))).toBe('requestRequired');
    expect(await a.performAction(me, { type: 'leave', reason: 'request', requestId }, at(d, '10:00'))).toBeNull();
    expect(await status(me)).toBe('out');
    expect(await a.performAction(me, { type: 'leave', reason: 'lunch' }, at(d, '10:30'))).toBe('notInOffice');
    expect(await a.performAction(me, { type: 'return' }, at(d, '11:00'))).toBeNull();
    expect(await a.performAction(me, { type: 'leave', reason: 'lunch' }, at(d, '13:00'))).toBeNull();
    // End of day straight from outside closes the lunch too.
    expect(await a.performAction(me, { type: 'leave', reason: 'end_of_day' }, at(d, '14:00'))).toBeNull();
    expect(await status(me)).toBe('off');
    expect(await a.performAction(me, { type: 'arrive' }, at(d, '15:00'))).toBe('dayClosed');

    const [day] = await a.getWorkdays(me);
    expect(day.lateMinutes).toBe(12);
    expect(day.leftAt).toBe(at(d, '14:00').toISOString());
    expect(day.absences.map((x) => x.reason)).toEqual(['request', 'lunch', 'end_of_day']);
    expect(day.absences[1].to).toBe(at(d, '14:00').toISOString());
  });

  it('lets the manager reopen a finished day', async () => {
    expect(await a.reopenDay(me, at('2026-03-10', '16:00'))).toBe(true);
    expect(await status(me)).toBe('in');
    expect(await a.reopenDay(me, at('2026-03-10', '16:01'))).toBe(false);
  });

  it("refuses someone else's request", async () => {
    await a.performAction(other, { type: 'arrive' }, at('2026-03-10', '09:00'));
    expect(await a.performAction(other, { type: 'leave', reason: 'request', requestId }, at('2026-03-10', '10:00'))).toBe('badRequest');
    expect(await status(other)).toBe('in');
  });

  it('handles simultaneous actions without database errors', async () => {
    const d = '2026-03-10';
    const results = await Promise.all([
      a.performAction(other, { type: 'leave', reason: 'lunch' }, at(d, '12:00')),
      a.performAction(other, { type: 'leave', reason: 'lunch' }, at(d, '12:00')),
    ]);
    expect(results).toEqual([null, 'notInOffice']);
    await a.performAction(other, { type: 'return' }, at(d, '12:30'));
  });

  it('closes a day forgotten overnight without inventing a leave time', async () => {
    await closeForgottenDays(at('2026-03-11', '08:00'));
    expect((await getEmployee(other))?.status).toBe('off');
    const [day] = await a.getWorkdays(other);
    expect(day.closed).toBe('forgotten');
    expect(day.leftAt).toBeNull();
  });
});
