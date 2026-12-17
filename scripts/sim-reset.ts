// Undo the demo: everybody "not at work", today's attendance and all recorded positions removed. Run: npm run sim:reset
import { db } from '../src/lib/db';
import { localDate } from '../src/lib/time';

(async () => {
  const client = await db();
  await client.batch(
    [
      { sql: 'DELETE FROM workdays WHERE date = ?', args: [localDate(new Date())] }, // absences go with them
      "UPDATE employees SET status = 'off'",
      'DELETE FROM positions',
    ],
    'write',
  );
  console.log('Демо сброшено: все «не на работе», отметки за сегодня и позиции удалены.');
})();
