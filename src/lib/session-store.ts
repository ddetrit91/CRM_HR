// Open sessions. The cookie carries a signed id; the row here can be removed, which ends the session at once.
import { db, serialized } from './db';

export function openSession(id: string, employeeId: number, seconds: number, now = new Date()): Promise<void> {
  return serialized(async () => {
    await (await db()).batch(
      [
        { sql: 'DELETE FROM sessions WHERE ends_at <= ?', args: [now.toISOString()] },
        { sql: 'INSERT INTO sessions (id, employee_id, ends_at) VALUES (?, ?, ?)', args: [id, employeeId, new Date(now.getTime() + seconds * 1000).toISOString()] },
      ],
      'write',
    );
  });
}

export async function isSessionOpen(id: string, employeeId: number, now = new Date()): Promise<boolean> {
  const res = await (await db()).execute({
    sql: 'SELECT 1 FROM sessions WHERE id = ? AND employee_id = ? AND ends_at > ?',
    args: [id, employeeId, now.toISOString()],
  });
  return res.rows.length > 0;
}

export function closeSession(id: string): Promise<void> {
  return serialized(async () => {
    await (await db()).execute({ sql: 'DELETE FROM sessions WHERE id = ?', args: [id] });
  });
}
