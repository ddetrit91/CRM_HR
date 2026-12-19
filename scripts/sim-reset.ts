// Undo the demo: everybody "not at work", today's attendance and all recorded positions removed. Run: npm run sim:reset
import fs from 'node:fs';
import { db } from '../src/lib/db';
import { localDate } from '../src/lib/time';

// The same database as the site: DATABASE_URL from .env.local.
if (fs.existsSync('.env.local')) process.loadEnvFile('.env.local');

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
