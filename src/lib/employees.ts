import { db } from './db';
import { closeForgottenDays } from './forgotten-days';

export type Role = 'admin' | 'employee';
export type Status = 'off' | 'out' | 'in';
export type Lang = 'ru' | 'uz';

export type Employee = {
  id: number;
  fullName: string;
  position: string;
  login: string;
  role: Role;
  language: Lang;
  seatId: number | null;
  seatLabel: string | null;
  status: Status;
};

const SELECT = `SELECT e.id, e.full_name, e.position, e.login, e.role, e.language, e.seat_id, e.status, s.label AS seat_label
  FROM employees e LEFT JOIN seats s ON s.id = e.seat_id`;

type Row = Record<string, unknown>;

function toEmployee(r: Row): Employee {
  return {
    id: Number(r.id),
    fullName: String(r.full_name),
    position: String(r.position),
    login: String(r.login),
    role: r.role as Role,
    language: r.language as Lang,
    seatId: r.seat_id == null ? null : Number(r.seat_id),
    seatLabel: r.seat_label == null ? null : String(r.seat_label),
    status: r.status as Status,
  };
}

export async function listEmployees(): Promise<Employee[]> {
  await closeForgottenDays();
  const res = await (await db()).execute(`${SELECT} ORDER BY e.role, e.full_name`);
  return res.rows.map((r) => toEmployee(r as unknown as Row));
}

export async function getEmployee(id: number): Promise<Employee | null> {
  await closeForgottenDays();
  const res = await (await db()).execute({ sql: `${SELECT} WHERE e.id = ?`, args: [id] });
  return res.rows[0] ? toEmployee(res.rows[0] as unknown as Row) : null;
}

export async function getAuthByLogin(login: string): Promise<{ id: number; passwordHash: string } | null> {
  const res = await (await db()).execute({
    sql: 'SELECT id, password_hash FROM employees WHERE login = ?',
    args: [login],
  });
  const r = res.rows[0] as unknown as Row | undefined;
  return r ? { id: Number(r.id), passwordHash: String(r.password_hash) } : null;
}

export async function getPasswordHash(id: number): Promise<string | null> {
  const res = await (await db()).execute({ sql: 'SELECT password_hash FROM employees WHERE id = ?', args: [id] });
  return res.rows[0] ? String((res.rows[0] as unknown as Row).password_hash) : null;
}

export type Seat = { id: number; label: string; takenBy: number | null };

export async function listSeats(): Promise<Seat[]> {
  const res = await (await db()).execute(
    `SELECT s.id, s.label, e.id AS taken_by FROM seats s LEFT JOIN employees e ON e.seat_id = s.id ORDER BY s.label`,
  );
  return res.rows.map((r) => {
    const x = r as unknown as Row;
    return { id: Number(x.id), label: String(x.label), takenBy: x.taken_by == null ? null : Number(x.taken_by) };
  });
}

export type EmployeeInput = {
  fullName: string;
  position: string;
  login: string;
  role: Role;
  language: Lang;
  seatId: number | null;
};

export async function createEmployee(input: EmployeeInput, passwordHash: string): Promise<number> {
  const res = await (await db()).execute({
    sql: `INSERT INTO employees (full_name, position, login, password_hash, role, language, seat_id)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: [input.fullName, input.position, input.login, passwordHash, input.role, input.language, input.seatId],
  });
  return Number(res.lastInsertRowid);
}

export async function updateEmployee(id: number, input: EmployeeInput, passwordHash: string | null) {
  const client = await db();
  await client.execute({
    sql: `UPDATE employees SET full_name = ?, position = ?, login = ?, role = ?, language = ?, seat_id = ?
          WHERE id = ?`,
    args: [input.fullName, input.position, input.login, input.role, input.language, input.seatId, id],
  });
  if (passwordHash) {
    await client.execute({ sql: 'UPDATE employees SET password_hash = ? WHERE id = ?', args: [passwordHash, id] });
  }
}

export async function countAdmins(): Promise<number> {
  const res = await (await db()).execute("SELECT COUNT(*) AS c FROM employees WHERE role = 'admin'");
  return Number((res.rows[0] as unknown as Row).c);
}

export type PlanSeat = {
  id: number;
  label: string;
  x: number;
  y: number;
  occupant: { id: number; fullName: string; position: string; status: Status } | null;
};

// Seats with their owner's current status only (no history), safe to show to everyone.
export async function listOfficePlan(): Promise<PlanSeat[]> {
  await closeForgottenDays();
  const res = await (await db()).execute(
    `SELECT s.id, s.label, s.x, s.y, e.id AS emp_id, e.full_name, e.position, e.status
     FROM seats s LEFT JOIN employees e ON e.seat_id = s.id ORDER BY s.label`,
  );
  return res.rows.map((r) => {
    const x = r as unknown as Row;
    return {
      id: Number(x.id),
      label: String(x.label),
      x: Number(x.x),
      y: Number(x.y),
      occupant:
        x.emp_id == null
          ? null
          : { id: Number(x.emp_id), fullName: String(x.full_name), position: String(x.position), status: x.status as Status },
    };
  });
}
