// Demo data: 1 admin + 5 fictional employees. Passwords are random and written
// only to .credentials.local.txt (git-ignored). Run: npm run seed  (add --reset to start over)
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import { db } from '../src/lib/db';
import { hashPassword } from '../src/lib/password';

const SEATS = ['A-01', 'A-02', 'A-03', 'A-04', 'B-01', 'B-02', 'B-03', 'B-04'];

const PEOPLE = [
  { fullName: 'Рустам Каримов', position: 'Руководитель студии', login: 'admin', role: 'admin', language: 'ru', seat: 'A-01' },
  { fullName: 'Алишер Юсупов', position: 'Frontend-разработчик', login: 'alisher', role: 'employee', language: 'uz', seat: 'A-02' },
  { fullName: 'Дилноза Рахимова', position: 'UI/UX-дизайнер', login: 'dilnoza', role: 'employee', language: 'uz', seat: 'A-03' },
  { fullName: 'Бобур Хамидов', position: 'Backend-разработчик', login: 'bobur', role: 'employee', language: 'ru', seat: 'B-01' },
  { fullName: 'Малика Саидова', position: 'Проект-менеджер', login: 'malika', role: 'employee', language: 'ru', seat: 'B-02' },
  { fullName: 'Жасур Орипов', position: 'QA-инженер', login: 'jasur', role: 'employee', language: 'uz', seat: 'B-03' },
] as const;

const newPassword = () => randomBytes(9).toString('base64url');

// Fictional clients and visit requests (coordinates are points in Tashkent).
const CLIENTS = [
  { name: 'Кафе «Чинар»', contact: 'Отабек', phone: '+998 00 000-00-01', address: 'Ташкент, ул. Вымышленная, 1' },
  { name: 'Клиника «Шифо Демо»', contact: 'Нигора', phone: '+998 00 000-00-02', address: 'Ташкент, ул. Примерная, 12' },
  { name: 'Магазин «Бахор»', contact: 'Сардор', phone: '+998 00 000-00-03', address: 'Ташкент, ул. Тестовая, 7' },
];

const REQUESTS = [
  { client: 0, login: 'alisher', title: 'Обновить меню на сайте', lat: 41.311, lon: 69.279 },
  { client: 1, login: 'alisher', title: 'Настроить форму записи', lat: 41.327, lon: 69.248 },
  { client: 2, login: 'dilnoza', title: 'Согласовать макет витрины', lat: 41.285, lon: 69.204 },
  { client: 1, login: 'malika', title: 'Встреча по договору', lat: 41.327, lon: 69.248 },
  { client: 0, login: 'bobur', title: 'Подключить онлайн-заказ', lat: 41.311, lon: 69.279 },
  { client: 2, login: 'jasur', title: 'Проверить кассу на месте', lat: 41.285, lon: 69.204 },
];

async function seedRequests() {
  const client = await db();
  const count = await client.execute('SELECT COUNT(*) AS c FROM requests');
  if (Number(count.rows[0].c) > 0) return;
  const clientIds: number[] = [];
  for (const c of CLIENTS) {
    const res = await client.execute({
      sql: 'INSERT INTO clients (name, contact, phone, address) VALUES (?, ?, ?, ?)',
      args: [c.name, c.contact, c.phone, c.address],
    });
    clientIds.push(Number(res.lastInsertRowid));
  }
  for (const r of REQUESTS) {
    await client.execute({
      sql: `INSERT INTO requests (client_id, executor_id, title, address, lat, lon)
            SELECT ?, id, ?, ?, ?, ? FROM employees WHERE login = ?`,
      args: [clientIds[r.client], r.title, CLIENTS[r.client].address, r.lat, r.lon, r.login],
    });
  }
  console.log('Added demo clients and requests.');
}

async function main() {
  const client = await db();
  if (process.argv.includes('--reset')) {
    await client.execute('DELETE FROM requests');
    await client.execute('DELETE FROM clients');
    await client.execute('DELETE FROM employees');
    await client.execute('DELETE FROM seats');
  }
  const existing = await client.execute('SELECT COUNT(*) AS c FROM employees');
  if (Number((existing.rows[0] as unknown as { c: number }).c) > 0) {
    console.log('Users already exist, passwords unchanged. Use --reset to recreate.');
    await seedRequests();
    return;
  }

  for (const [i, label] of SEATS.entries()) {
    await client.execute({
      sql: 'INSERT INTO seats (label, x, y) VALUES (?, ?, ?)',
      args: [label, (i % 4) * 25 + 10, i < 4 ? 30 : 70],
    });
  }

  const lines: string[] = ['# Demo logins (fictional). Do not commit.', ''];
  for (const p of PEOPLE) {
    const password = newPassword();
    const seat = await client.execute({ sql: 'SELECT id FROM seats WHERE label = ?', args: [p.seat] });
    await client.execute({
      sql: `INSERT INTO employees (full_name, position, login, password_hash, role, language, seat_id)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [p.fullName, p.position, p.login, await hashPassword(password), p.role, p.language, Number(seat.rows[0].id)],
    });
    lines.push(`${p.role.padEnd(9)} ${p.login.padEnd(9)} ${password}`);
  }
  fs.writeFileSync('.credentials.local.txt', lines.join('\n') + '\n', { mode: 0o600 });
  await seedRequests();
  console.log(`Created ${PEOPLE.length} users and ${SEATS.length} seats. Logins and passwords: .credentials.local.txt`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
