// Postgres (Neon) behind the same interface as the SQLite client. Queries keep their "?" placeholders.
import { Client, Pool, types, type PoolClient } from 'pg';
import type { Db, Stmt, Tx } from './db-types';

types.setTypeParser(20, Number); // COUNT(*) is int8, which pg returns as a string by default

// One lock for all our write transactions: like SQLite, only one runs at a time (also across processes).
const WRITE_LOCK = 4711;
const BEGIN = `BEGIN; SELECT pg_advisory_xact_lock(${WRITE_LOCK})`;

// "require" is already treated as full verification by pg; saying so keeps it that way and silences its warning.
const strictSsl = (url: string) => url.replace('sslmode=require', 'sslmode=verify-full');

async function run(on: Pool | PoolClient, stmt: Stmt) {
  const { sql, args } = typeof stmt === 'string' ? { sql: stmt, args: [] } : stmt;
  let n = 0;
  try {
    const res = await on.query(sql.replace(/\?/g, () => `$${++n}`), args);
    return { rows: res.rows as Record<string, unknown>[] };
  } catch (e) {
    const err = e as { code?: string; constraint?: string };
    // The same words SQLite uses, so callers check one message.
    if (err.code === '23505') throw new Error(`UNIQUE constraint failed: ${err.constraint}`);
    throw e;
  }
}

export function createPgClient(url: string): Db {
  const pool = new Pool({ connectionString: strictSsl(url), max: 5, connectionTimeoutMillis: 15_000, allowExitOnIdle: true });
  // An idle connection dropped by the server is replaced on the next query; without a listener it would stop the process.
  pool.on('error', (e) => console.error('postgres idle connection:', e.message));

  async function transaction(): Promise<Tx> {
    const conn = await pool.connect();
    let open = true;
    await conn.query(BEGIN);
    return {
      execute: (stmt) => run(conn, stmt),
      async commit() {
        await conn.query('COMMIT');
        open = false;
      },
      close() {
        if (!open) return conn.release();
        conn.query('ROLLBACK').then(() => conn.release(), (e: Error) => conn.release(e));
      },
    };
  }

  return {
    execute: (stmt) => run(pool, stmt),
    transaction,
    async batch(stmts) {
      const tx = await transaction();
      try {
        for (const stmt of stmts) await tx.execute(stmt);
        await tx.commit();
      } finally {
        tx.close();
      }
    },
  };
}

// Creates the tables. A direct (not pooled) connection, as Neon advises for schema changes.
export async function applySchema(url: string, statements: string[]) {
  const client = new Client({ connectionString: strictSsl(url), connectionTimeoutMillis: 15_000 });
  await client.connect();
  try {
    // One round trip; Postgres runs the whole string as one transaction, the lock keeps two starting processes apart.
    await client.query([`SELECT pg_advisory_xact_lock(${WRITE_LOCK})`, ...statements].join(';\n'));
  } finally {
    await client.end();
  }
}
