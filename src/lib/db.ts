import { createClient, type Client } from '@libsql/client';
import fs from 'node:fs';
import type { Db } from './db-types';
import { applySchema, createPgClient } from './pg-client';

const g = globalThis as unknown as { __officeDb?: Db; __officeDbReady?: Promise<void> };

const CLIENTS_TABLE = (name: string) => `CREATE TABLE ${name} (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    address TEXT NOT NULL,
    lat REAL,
    lon REAL
  )`;

const REQUESTS_TABLE = (name: string) => `CREATE TABLE ${name} (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    executor_id INTEGER REFERENCES employees(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','assigned','in_progress','done')),
    address TEXT NOT NULL,
    lat REAL,
    lon REAL,
    due_date TEXT
  )`;

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS seats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    label TEXT NOT NULL UNIQUE,
    x REAL NOT NULL DEFAULT 0,
    y REAL NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS employees (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    position TEXT NOT NULL,
    login TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin','employee')),
    language TEXT NOT NULL DEFAULT 'ru' CHECK (language IN ('ru','uz')),
    gender TEXT NOT NULL DEFAULT 'm' CHECK (gender IN ('m','f')),
    seat_id INTEGER UNIQUE REFERENCES seats(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'off' CHECK (status IN ('off','out','in')),
    phone_tracking INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS zones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL,
    name TEXT NOT NULL DEFAULT '',
    x REAL NOT NULL,
    y REAL NOT NULL,
    w REAL NOT NULL,
    h REAL NOT NULL
  )`,
  // One row: exists once the plan was set up. generation changes when the plan is regenerated.
  `CREATE TABLE IF NOT EXISTS office_plan (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    image_file TEXT,
    image_ver INTEGER NOT NULL DEFAULT 0,
    generation INTEGER NOT NULL DEFAULT 1
  )`,
  // The one common place for positions: the simulator, real sensors and phones all write here (through /api/positions).
  `CREATE TABLE IF NOT EXISTS positions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('plan','geo')),
    x REAL,
    y REAL,
    lat REAL,
    lon REAL,
    source TEXT NOT NULL CHECK (source IN ('sim','sensor','phone')),
    accuracy REAL,
    at TEXT NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS positions_employee_idx ON positions (employee_id, id)',
  CLIENTS_TABLE('IF NOT EXISTS clients'),
  REQUESTS_TABLE('IF NOT EXISTS requests'),
  `CREATE TABLE IF NOT EXISTS workdays (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    came_at TEXT NOT NULL,
    left_at TEXT,
    late_minutes INTEGER NOT NULL DEFAULT 0,
    closed TEXT CHECK (closed IN ('end_of_day','forgotten')),
    UNIQUE (employee_id, date)
  )`,
  // Who is signed in. Without a row here the cookie is worth nothing, so "sign out" really ends the session.
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    ends_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS absences (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workday_id INTEGER NOT NULL REFERENCES workdays(id) ON DELETE CASCADE,
    reason TEXT NOT NULL CHECK (reason IN ('lunch','request','personal','end_of_day')),
    request_id INTEGER REFERENCES requests(id) ON DELETE SET NULL,
    from_at TEXT NOT NULL,
    to_at TEXT
  )`,
];

async function tableSql(client: Client, name: string): Promise<string> {
  const res = await client.execute({ sql: "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?", args: [name] });
  return String(res.rows[0]?.sql ?? '');
}

// Older databases (demo data only) get the new clients / requests layout.
// Foreign keys are off while the tables are swapped so related rows keep their ids.
async function addSeatPcColumn(client: Client) {
  const cols = await client.execute('PRAGMA table_info(seats)');
  if (!cols.rows.some((r) => r.name === 'pc')) await client.execute('ALTER TABLE seats ADD COLUMN pc TEXT');
}

// The portrait is drawn by gender. Older rows get a guess from the first name (an ending in -a / -ya is feminine); the form corrects it.
async function addGenderColumn(client: Client) {
  const cols = await client.execute('PRAGMA table_info(employees)');
  if (cols.rows.some((r) => r.name === 'gender')) return;
  await client.execute("ALTER TABLE employees ADD COLUMN gender TEXT NOT NULL DEFAULT 'm' CHECK (gender IN ('m','f'))");
  const people = await client.execute('SELECT id, full_name FROM employees');
  for (const r of people.rows) {
    const first = String(r.full_name).trim().split(/\s+/)[0].toLowerCase();
    if (/[ая]$/.test(first) || /a$/.test(first)) await client.execute({ sql: "UPDATE employees SET gender = 'f' WHERE id = ?", args: [Number(r.id)] });
  }
}

// Following one person by phone: who is followed, and how exact each GPS point is (metres).
async function addPhoneColumns(client: Client) {
  const employees = await client.execute('PRAGMA table_info(employees)');
  if (!employees.rows.some((r) => r.name === 'phone_tracking')) await client.execute('ALTER TABLE employees ADD COLUMN phone_tracking INTEGER NOT NULL DEFAULT 0');
  const positions = await client.execute('PRAGMA table_info(positions)');
  if (!positions.rows.some((r) => r.name === 'accuracy')) await client.execute('ALTER TABLE positions ADD COLUMN accuracy REAL');
}

async function upgradeOldTables(client: Client) {
  const clientsOld = (await tableSql(client, 'clients')).includes('contact');
  const requestsOld = !(await tableSql(client, 'requests')).includes("'assigned'");
  if (!clientsOld && !requestsOld) return;
  await client.execute('PRAGMA foreign_keys = OFF');
  try {
    const steps: string[] = [];
    if (clientsOld) {
      steps.push(
        CLIENTS_TABLE('clients_new'),
        'INSERT INTO clients_new (id, name, phone, address) SELECT id, name, phone, address FROM clients',
        'DROP TABLE clients',
        'ALTER TABLE clients_new RENAME TO clients',
      );
    }
    if (requestsOld) {
      steps.push(
        REQUESTS_TABLE('requests_new'),
        `INSERT INTO requests_new (id, client_id, executor_id, title, status, address, lat, lon, due_date)
         SELECT id, client_id, executor_id, title,
                CASE WHEN status = 'new' AND executor_id IS NOT NULL THEN 'assigned' ELSE status END,
                address, lat, lon, due_date FROM requests`,
        'DROP TABLE requests',
        'ALTER TABLE requests_new RENAME TO requests',
      );
    }
    await client.batch(steps, 'write');
  } finally {
    await client.execute('PRAGMA foreign_keys = ON');
  }
}

// The Postgres form of the tables above, so they are described once.
const PG_SCHEMA = [
  'CREATE EXTENSION IF NOT EXISTS citext', // logins ignore letter case, like NOCASE
  ...SCHEMA.map((sql) =>
    sql
      .replace('INTEGER PRIMARY KEY AUTOINCREMENT', 'INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY')
      .replace('TEXT NOT NULL UNIQUE COLLATE NOCASE', 'CITEXT NOT NULL UNIQUE')
      .replace("(datetime('now'))", "to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')")
      .replace('image_ver INTEGER', 'image_ver BIGINT') // holds Date.now()
      .replace(/\bREAL\b/g, 'DOUBLE PRECISION'),
  ),
  'ALTER TABLE seats ADD COLUMN IF NOT EXISTS pc TEXT',
];

async function prepareSqlite(client: Client) {
  await client.execute('PRAGMA foreign_keys = ON');
  await client.batch(SCHEMA, 'write');
  await addSeatPcColumn(client);
  await addGenderColumn(client);
  await addPhoneColumns(client);
  await upgradeOldTables(client);
}

// A postgres:// DATABASE_URL (Neon) is used when set; otherwise a local SQLite file.
function connect(): Db {
  const url = process.env.DATABASE_URL || 'file:data/office.db';
  if (/^postgres(ql)?:/.test(url)) {
    g.__officeDbReady = applySchema(process.env.DATABASE_URL_UNPOOLED || url, PG_SCHEMA);
    return createPgClient(url);
  }
  if (url.startsWith('file:')) fs.mkdirSync('data', { recursive: true });
  const client = createClient({ url });
  g.__officeDbReady = prepareSqlite(client);
  return client;
}

export async function db(): Promise<Db> {
  const client = (g.__officeDb ??= connect());
  try {
    await g.__officeDbReady;
  } catch (e) {
    g.__officeDb = undefined; // the database was unreachable: try again on the next call
    throw e;
  }
  return client;
}

let writeQueue: Promise<unknown> = Promise.resolve();

// SQLite allows one writer; queue our transactions instead of failing with SQLITE_BUSY.
export function serialized<T>(work: () => Promise<T>): Promise<T> {
  const result = writeQueue.then(work);
  writeQueue = result.catch(() => undefined);
  return result;
}
