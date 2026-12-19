import { db } from './db';
import { byLabel } from './seat-order';
import { closeForgottenDays } from './forgotten-days';
import { ensurePlan } from './office-plan';

export type Role = 'admin' | 'employee';
export type Status = 'off' | 'out' | 'in';
export type Lang = 'ru' | 'uz';
export type Gender = 'm' | 'f';

export type Employee = {
  id: number;
  fullName: string;
  position: string;
  login: string;
  role: Role;
  language: Lang;
  gender: Gender;
  seatId: number | null;
  seatLabel: string | null;
  status: Status;
  phoneTracking: boolean; // the manager follows this person by the phone's GPS
};

const SELECT = `SELECT e.id, e.full_name, e.position, e.login, e.role, e.language, e.gender, e.seat_id, e.status, e.phone_tracking, s.label || COALESCE(', ' || s.pc, '') AS seat_label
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
    gender: r.gender === 'f' ? 'f' : 'm',
    seatId: r.seat_id == null ? null : Number(r.seat_id),
    seatLabel: r.seat_label == null ? null : String(r.seat_label),
    status: r.status as Status,
    phoneTracking: Number(r.phone_tracking) === 1,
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

export type Seat = { id: number; label: string; pc: string; takenBy: number | null };

export async function listSeats(): Promise<Seat[]> {
  await ensurePlan();
  const res = await (await db()).execute(
    `SELECT s.id, s.label, s.pc, e.id AS taken_by FROM seats s LEFT JOIN employees e ON e.seat_id = s.id
`,
  );
  return res.rows.sort(byLabel).map((r) => {
    const x = r as unknown as Row;
    return { id: Number(x.id), label: String(x.label), pc: x.pc == null ? '' : String(x.pc), takenBy: x.taken_by == null ? null : Number(x.taken_by) };
  });
}

export type EmployeeInput = {
  fullName: string;
  position: string;
  login: string;
  role: Role;
  language: Lang;
  gender: Gender;
  seatId: number | null;
};

export async function createEmployee(input: EmployeeInput, passwordHash: string): Promise<number> {
  const res = await (await db()).execute({
    sql: `INSERT INTO employees (full_name, position, login, password_hash, role, language, gender, seat_id)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
    args: [input.fullName, input.position, input.login, passwordHash, input.role, input.language, input.gender, input.seatId],
  });
  return Number(res.rows[0].id);
}

export async function updateEmployee(id: number, input: EmployeeInput, passwordHash: string | null) {
  const client = await db();
  await client.execute({
    sql: `UPDATE employees SET full_name = ?, position = ?, login = ?, role = ?, language = ?, gender = ?, seat_id = ?
          WHERE id = ?`,
    args: [input.fullName, input.position, input.login, input.role, input.language, input.gender, input.seatId, id],
  });
  if (passwordHash) {
    await client.execute({ sql: 'UPDATE employees SET password_hash = ? WHERE id = ?', args: [passwordHash, id] });
  }
}

export async function countAdmins(): Promise<number> {
  const res = await (await db()).execute("SELECT COUNT(*) AS c FROM employees WHERE role = 'admin'");
  return Number((res.rows[0] as unknown as Row).c);
}
