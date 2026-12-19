// Adds the one fictional employee whose way is followed by phone. Nothing else in the database changes.
// The password is random and goes only to .credentials.local.txt (git-ignored). Run: npx tsx scripts/add-tracked.ts
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import { db } from '../src/lib/db';
import { createEmployee, listEmployees } from '../src/lib/employees';
import { hashPassword } from '../src/lib/password';

// The same database as the site: DATABASE_URL from .env.local.
if (fs.existsSync('.env.local')) process.loadEnvFile('.env.local');

async function main() {
  const people = await listEmployees();
  const tracked = people.find((p) => p.phoneTracking);
  if (tracked) return console.log(`Already there: ${tracked.fullName}. Nothing changed.`);
  const password = randomBytes(9).toString('base64url');
  const id = await createEmployee(
    { fullName: 'Тимур Азимов', position: 'Выездной специалист', login: 'timur', role: 'employee', language: 'ru', gender: 'm', seatId: null },
    await hashPassword(password),
  );
  await (await db()).execute({ sql: 'UPDATE employees SET phone_tracking = 1 WHERE id = ?', args: [id] });
  const file = process.env.CREDENTIALS_FILE || '.credentials.local.txt';
  fs.appendFileSync(file, `employee  timur     ${password}\n`, { mode: 0o600 });
  console.log(`Added Тимур Азимов (login timur). The password is in ${file}`);
}

main();
