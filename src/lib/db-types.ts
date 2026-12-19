// The part of the database client the app uses. SQLite (libsql) and Postgres (pg-client.ts) both provide it.
export type Arg = string | number | null;
export type Stmt = string | { sql: string; args: Arg[] };
export type Result = { rows: Record<string, unknown>[]; lastInsertRowid?: number | bigint };

export type Tx = {
  execute(stmt: Stmt): Promise<Result>;
  commit(): Promise<void>;
  // Rolls back if the transaction was not committed.
  close(): void;
};

export type Db = {
  execute(stmt: Stmt): Promise<Result>;
  batch(stmts: Stmt[], mode: 'write'): Promise<unknown>;
  transaction(mode: 'write'): Promise<Tx>;
};
