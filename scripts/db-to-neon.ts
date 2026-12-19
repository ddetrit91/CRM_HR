// Copies the local demo database (data/office.db) into the Postgres one from .env.local. Run once: npm run db:to-neon
// Positions and sessions are not copied: they are short-lived (and positions may hold a real phone's GPS).
// The local file is only read. Refuses to run if the target already has employees.
import { createClient } from '@libsql/client';
import fs from 'node:fs';
import { db } from '../src/lib/db';
import type { Arg, Stmt } from '../src/lib/db-types';

if (fs.existsSync('.env.local')) process.loadEnvFile('.env.local');

// Parents before children.
const TABLES = ['seats', 'employees', 'zones', 'office_plan', 'clients', 'requests', 'workdays', 'absences'];
const NO_ID_SEQUENCE = 'office_plan';

async function main() {
  if (!/^postgres(ql)?:/.test(process.env.DATABASE_URL ?? '')) throw new Error('DATABASE_URL in .env.local is not a Postgres address');
  const from = createClient({ url: 'file:data/office.db' });
  const to = await db();
  if (Number((await to.execute('SELECT COUNT(*) AS c FROM employees')).rows[0].c) > 0) {
    console.log('The target already has employees. Nothing changed.');
    return;
  }

  const stmts: Stmt[] = [];
  const counts: string[] = [];
  for (const table of TABLES) {
    const res = await from.execute(`SELECT * FROM ${table}`);
    const columns = res.columns.join(', ');
    const marks = res.columns.map(() => '?').join(', ');
    for (const row of res.rows) {
      stmts.push({ sql: `INSERT INTO ${table} (${columns}) VALUES (${marks})`, args: res.columns.map((c) => row[c] as Arg) });
    }
    // New rows must continue after the copied ids.
    if (table !== NO_ID_SEQUENCE) stmts.push(`SELECT setval(pg_get_serial_sequence('${table}', 'id'), GREATEST((SELECT MAX(id) FROM ${table}), 1))`);
    counts.push(`${table}: ${res.rows.length}`);
  }
  await to.batch(stmts, 'write'); // all or nothing
  console.log(`Copied. ${counts.join(', ')}`);

  const image = (await from.execute('SELECT image_file FROM office_plan WHERE id = 1')).rows[0]?.image_file;
  if (image) console.log(`The office plan picture stays on disk (data/uploads/${image}): upload it again on the plan page.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
