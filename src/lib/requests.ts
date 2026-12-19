import { db, serialized } from './db';
import { closeForgottenDays } from './forgotten-days';
import { REQUEST_STATUSES, statusAfterAssign, type RequestStatus } from './request-rules';

export type CrmRequest = {
  id: number;
  clientId: number;
  clientName: string;
  clientPhone: string;
  title: string;
  description: string;
  status: RequestStatus;
  executorId: number | null;
  executorName: string | null;
  address: string;
  lat: number | null;
  lon: number | null;
  dueDate: string | null;
};

export type RequestFilter = { status?: RequestStatus; executorId?: number | 'none'; onlyExecutor?: number; clientId?: number };

export type RequestInput = {
  clientId: number;
  title: string;
  description: string;
  executorId: number | null;
  status: RequestStatus;
  dueDate: string | null;
};

type Row = Record<string, unknown>;

const SELECT = `SELECT r.id, r.client_id, c.name AS client_name, c.phone AS client_phone, r.title, r.description, r.status,
  r.executor_id, e.full_name AS executor_name, c.address, c.lat, c.lon, r.due_date
  FROM requests r JOIN clients c ON c.id = r.client_id LEFT JOIN employees e ON e.id = r.executor_id`;

function toRequest(r: Row): CrmRequest {
  return {
    id: Number(r.id),
    clientId: Number(r.client_id),
    clientName: String(r.client_name),
    clientPhone: String(r.client_phone),
    title: String(r.title),
    description: String(r.description),
    status: r.status as RequestStatus,
    executorId: r.executor_id == null ? null : Number(r.executor_id),
    executorName: r.executor_name == null ? null : String(r.executor_name),
    address: String(r.address),
    lat: r.lat == null ? null : Number(r.lat),
    lon: r.lon == null ? null : Number(r.lon),
    dueDate: r.due_date == null ? null : String(r.due_date),
  };
}

function where(f: RequestFilter) {
  const parts: string[] = [];
  const args: (string | number)[] = [];
  if (f.onlyExecutor !== undefined) {
    parts.push('r.executor_id = ?');
    args.push(f.onlyExecutor);
  }
  if (f.status) {
    parts.push('r.status = ?');
    args.push(f.status);
  }
  if (f.clientId !== undefined) {
    parts.push('r.client_id = ?');
    args.push(f.clientId);
  }
  if (f.executorId === 'none') parts.push('r.executor_id IS NULL');
  else if (f.executorId !== undefined) {
    parts.push('r.executor_id = ?');
    args.push(f.executorId);
  }
  return { sql: parts.length ? ` WHERE ${parts.join(' AND ')}` : '', args };
}

export async function listRequests(filter: RequestFilter = {}): Promise<CrmRequest[]> {
  const w = where(filter);
  const res = await (await db()).execute({
    sql: `${SELECT}${w.sql} ORDER BY (r.status = 'done'), r.due_date IS NULL, r.due_date, r.id DESC`,
    args: w.args,
  });
  return res.rows.map((r) => toRequest(r as unknown as Row));
}

// Counts per status for the filter chips; the status itself is not part of the filter.
export async function countByStatus(filter: Omit<RequestFilter, 'status'> = {}): Promise<Record<RequestStatus, number>> {
  const w = where(filter);
  const res = await (await db()).execute({ sql: `SELECT r.status, COUNT(*) AS c FROM requests r${w.sql} GROUP BY r.status`, args: w.args });
  const counts = Object.fromEntries(REQUEST_STATUSES.map((s) => [s, 0])) as Record<RequestStatus, number>;
  for (const r of res.rows) counts[r.status as RequestStatus] = Number(r.c);
  return counts;
}

export async function getRequest(id: number): Promise<CrmRequest | null> {
  const res = await (await db()).execute({ sql: `${SELECT} WHERE r.id = ?`, args: [id] });
  return res.rows[0] ? toRequest(res.rows[0] as unknown as Row) : null;
}

// Visit address and point come from the client.
export function insertRequest(input: RequestInput): Promise<number> {
  return serialized(async () => {
    const res = await (await db()).execute({
      sql: `INSERT INTO requests (client_id, executor_id, title, description, status, address, lat, lon, due_date)
            SELECT id, ?, ?, ?, ?, address, lat, lon, ? FROM clients WHERE id = ? RETURNING id`,
      args: [input.executorId, input.title, input.description, input.status, input.dueDate, input.clientId],
    });
    return Number(res.rows[0]?.id);
  });
}

export function updateRequestRow(id: number, input: RequestInput): Promise<void> {
  return serialized(async () => {
    await (await db()).execute({
      sql: `UPDATE requests SET client_id = ?, executor_id = ?, title = ?, description = ?, status = ?, due_date = ?,
              address = (SELECT address FROM clients WHERE id = ?),
              lat = (SELECT lat FROM clients WHERE id = ?),
              lon = (SELECT lon FROM clients WHERE id = ?)
            WHERE id = ?`,
      args: [input.clientId, input.executorId, input.title, input.description, input.status, input.dueDate, input.clientId, input.clientId, input.clientId, id],
    });
  });
}

export async function assignExecutor(id: number, executorId: number | null): Promise<boolean> {
  const current = await getRequest(id);
  if (!current) return false;
  const status = statusAfterAssign(current.status, executorId);
  return serialized(async () => {
    await (await db()).execute({ sql: 'UPDATE requests SET executor_id = ?, status = ? WHERE id = ?', args: [executorId, status, id] });
    return true;
  });
}

export function setStatus(id: number, status: RequestStatus): Promise<void> {
  return serialized(async () => {
    await (await db()).execute({ sql: 'UPDATE requests SET status = ? WHERE id = ?', args: [status, id] });
  });
}

export async function employeeOptions(): Promise<{ id: number; fullName: string }[]> {
  await closeForgottenDays();
  const res = await (await db()).execute('SELECT id, full_name FROM employees ORDER BY full_name');
  return res.rows.map((r) => ({ id: Number(r.id), fullName: String(r.full_name) }));
}
