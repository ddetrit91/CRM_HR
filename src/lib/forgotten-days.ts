import { db, serialized } from './db';
import { localDate } from './time';

// A day left open overnight ("end of day" not pressed) is closed with no leave time,
// so nothing keeps being recorded or shown for that person.
export async function closeForgottenDays(now = new Date()) {
  const client = await db();
  const today = localDate(now);
  const stale = await client.execute({
    sql: 'SELECT 1 FROM workdays WHERE closed IS NULL AND date < ? LIMIT 1',
    args: [today],
  });
  if (!stale.rows.length) return;
  await serialized(() => client.batch(
    [
      {
        sql: `UPDATE employees SET status = 'off' WHERE id IN
              (SELECT employee_id FROM workdays WHERE closed IS NULL AND date < ?)`,
        args: [today],
      },
      { sql: "UPDATE workdays SET closed = 'forgotten' WHERE closed IS NULL AND date < ?", args: [today] },
    ],
    'write',
  ));
}
