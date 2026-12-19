// Demo data: 1 admin + 5 fictional employees. Passwords are random and written
// only to .credentials.local.txt (git-ignored). Run: npm run seed  (--reset: start over, --reset-crm: only clients and requests)
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import { db } from '../src/lib/db';
import { hashPassword } from '../src/lib/password';
import { localDate } from '../src/lib/time';
import { ensurePlan } from '../src/lib/office-plan';


// The same database as the site: DATABASE_URL from .env.local.
if (fs.existsSync('.env.local')) process.loadEnvFile('.env.local');

const PEOPLE = [
  { fullName: 'Рустам Каримов', position: 'Руководитель студии', login: 'admin', role: 'admin', language: 'ru', gender: 'm' },
  { fullName: 'Алишер Юсупов', position: 'Frontend-разработчик', login: 'alisher', role: 'employee', language: 'uz', gender: 'm' },
  { fullName: 'Дилноза Рахимова', position: 'UI/UX-дизайнер', login: 'dilnoza', role: 'employee', language: 'uz', gender: 'f' },
  { fullName: 'Бобур Хамидов', position: 'Backend-разработчик', login: 'bobur', role: 'employee', language: 'ru', gender: 'm' },
  { fullName: 'Малика Саидова', position: 'Проект-менеджер', login: 'malika', role: 'employee', language: 'ru', gender: 'f' },
  { fullName: 'Жасур Орипов', position: 'QA-инженер', login: 'jasur', role: 'employee', language: 'uz', gender: 'm' },
] as const;

const newPassword = () => randomBytes(9).toString('base64url');

// Fictional clients and requests in Tashkent (made-up businesses and addresses).
const CLIENTS = [
  { name: 'Кафе «Чинар»', phone: '+998 90 000 00 01', address: 'Ташкент, Чиланзарский р-н, ул. Бунёдкор, 12', lat: 41.2755, lon: 69.2035 },
  { name: 'Клиника «Шифо Демо»', phone: '+998 90 000 00 02', address: 'Ташкент, Юнусабадский р-н, ул. Амира Темура, 45', lat: 41.364, lon: 69.287 },
  { name: 'Магазин «Бахор»', phone: '+998 90 000 00 03', address: 'Ташкент, Мирабадский р-н, ул. Шахрисабз, 8', lat: 41.296, lon: 69.275 },
  { name: 'Школа английского «Лингва Демо»', phone: '+998 90 000 00 04', address: 'Ташкент, Сергелийский р-н, ул. Янги Сергели, 21', lat: 41.229, lon: 69.219 },
  { name: 'Автосервис «Мотор Плюс»', phone: '+998 90 000 00 05', address: 'Ташкент, Мирзо-Улугбекский р-н, ул. Мирзо Улугбека, 30', lat: 41.338, lon: 69.334 },
];

const REQUESTS = [
  { client: 0, login: 'alisher', status: 'in_progress', days: 2, title: 'Обновить меню на сайте', description: 'Добавить новые блюда и цены, поправить фото.' },
  { client: 1, login: 'alisher', status: 'assigned', days: 5, title: 'Настроить онлайн-запись', description: 'Форма записи к врачу с выбором времени.' },
  { client: 2, login: 'dilnoza', status: 'assigned', days: -1, title: 'Макет новой витрины', description: 'Согласовать макет главной страницы магазина.' },
  { client: 3, login: null, status: 'new', days: 10, title: 'Новый раздел на сайте школы', description: 'Раздел «Курсы» с расписанием и ценами.' },
  { client: 4, login: 'bobur', status: 'done', days: -2, title: 'Подключить оплату на сайте', description: 'Подключена онлайн-оплата, проверена на тестовых платежах.' },
] as const;

const dayFromNow = (n: number) => localDate(new Date(Date.now() + n * 86_400_000));

async function seedRequests() {
  const client = await db();
  // Never touch data that is already there (use --reset-crm to start over).
  const count = await client.execute('SELECT (SELECT COUNT(*) FROM requests) + (SELECT COUNT(*) FROM clients) AS c');
  if (Number(count.rows[0].c) > 0) return;
  const clientIds: number[] = [];
  for (const c of CLIENTS) {
    const res = await client.execute({
      sql: 'INSERT INTO clients (name, phone, address, lat, lon) VALUES (?, ?, ?, ?, ?) RETURNING id',
      args: [c.name, c.phone, c.address, c.lat, c.lon],
    });
    clientIds.push(Number(res.rows[0].id));
  }
  for (const r of REQUESTS) {
    const c = CLIENTS[r.client];
    await client.execute({
      sql: `INSERT INTO requests (client_id, executor_id, title, description, status, address, lat, lon, due_date)
            VALUES (?, (SELECT id FROM employees WHERE login = ?), ?, ?, ?, ?, ?, ?, ?)`,
      args: [clientIds[r.client], r.login, r.title, r.description, r.status, c.address, c.lat, c.lon, dayFromNow(r.days)],
    });
  }
  console.log(`Added ${CLIENTS.length} demo clients and ${REQUESTS.length} requests.`);
}

async function main() {
  const client = await db();
  if (process.argv.includes('--reset')) {
    await client.execute('DELETE FROM requests');
    await client.execute('DELETE FROM clients');
    await client.execute('DELETE FROM employees');
    await client.execute('DELETE FROM seats');
    await client.execute('DELETE FROM zones');
    await client.execute('DELETE FROM office_plan');
  }
  if (process.argv.includes('--reset-crm')) {
    await client.execute('DELETE FROM requests');
    await client.execute('DELETE FROM clients');
  }
  const existing = await client.execute('SELECT COUNT(*) AS c FROM employees');
  if (Number((existing.rows[0] as unknown as { c: number }).c) > 0) {
    console.log('Users already exist, passwords unchanged. Use --reset to recreate.');
    await seedRequests();
    return;
  }

  const lines: string[] = ['# Demo logins (fictional). Do not commit.', ''];
  for (const p of PEOPLE) {
    const password = newPassword();
    await client.execute({
      sql: `INSERT INTO employees (full_name, position, login, password_hash, role, language, gender)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [p.fullName, p.position, p.login, await hashPassword(password), p.role, p.language, p.gender],
    });
    lines.push(`${p.role.padEnd(9)} ${p.login.padEnd(9)} ${password}`);
  }
  fs.writeFileSync('.credentials.local.txt', lines.join('\n') + '\n', { mode: 0o600 });
  await ensurePlan(); // random office with 11 desks, employees sit at the first ones
  await seedRequests();
  console.log(`Created ${PEOPLE.length} users and a random office plan. Logins and passwords: .credentials.local.txt`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
