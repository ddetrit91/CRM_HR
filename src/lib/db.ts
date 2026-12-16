import { createClient, type Client } from '@libsql/client';
import fs from 'node:fs';

const g = globalThis as unknown as { __officeDb?: Client; __officeDbReady?: Promise<void> };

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
    seat_id INTEGER UNIQUE REFERENCES seats(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'off' CHECK (status IN ('off','out','in')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS clients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    contact TEXT NOT NULL,
    phone TEXT NOT NULL,
    address TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    executor_id INTEGER REFERENCES employees(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','in_progress','done')),
    address TEXT NOT NULL,
    lat REAL,
    lon REAL,
    due_date TEXT
  )`,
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
  `CREATE TABLE IF NOT EXISTS absences (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workday_id INTEGER NOT NULL REFERENCES workdays(id) ON DELETE CASCADE,
    reason TEXT NOT NULL CHECK (reason IN ('lunch','request','personal','end_of_day')),
    request_id INTEGER REFERENCES requests(id) ON DELETE SET NULL,
    from_at TEXT NOT NULL,
    to_at TEXT
  )`,
];

export async function db(): Promise<Client> {
  if (!g.__officeDb) {
    const url = process.env.DATABASE_URL || 'file:data/office.db';
    if (url.startsWith('file:')) fs.mkdirSync('data', { recursive: true });
    g.__officeDb = createClient({ url });
  }
  const client = g.__officeDb;
  g.__officeDbReady ??= (async () => {
    await client.execute('PRAGMA foreign_keys = ON');
    await client.batch(SCHEMA, 'write');
  })();
  await g.__officeDbReady;
  return client;
}

let writeQueue: Promise<unknown> = Promise.resolve();

// SQLite allows one writer; queue our transactions instead of failing with SQLITE_BUSY.
export function serialized<T>(work: () => Promise<T>): Promise<T> {
  const result = writeQueue.then(work);
  writeQueue = result.catch(() => undefined);
  return result;
}
