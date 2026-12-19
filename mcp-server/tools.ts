// What the AI agent can do. Every tool reuses the site's own rules from src/lib and answers with short Russian text.
import ru from '../messages/ru.json';
import { lateToday } from '../src/lib/attendance-rules';
import { getTodayByEmployee, type TodayInfo } from '../src/lib/attendance';
import { listEmployees, type Employee } from '../src/lib/employees';
import { closeForgottenDays } from '../src/lib/forgotten-days';
import { getPlan } from '../src/lib/office-plan';
import { livePositions } from '../src/lib/positions';
import { loadReport } from '../src/lib/report';
import { formatMinutes, parseRange } from '../src/lib/report-rules';
import { assignExecutor, listRequests, type CrmRequest } from '../src/lib/requests';
import { roomAt } from '../src/lib/rooms';
import { isWeekend, localDate, localTime } from '../src/lib/time';
import { UserError } from './errors';

type Args = Record<string, unknown>;
export type Tool = {
  name: string;
  description: string;
  inputSchema: { type: 'object'; properties: Record<string, { type: string; description: string }>; required?: string[]; additionalProperties: false };
  annotations: { readOnlyHint: boolean; destructiveHint?: boolean };
  run: (args: Args) => Promise<string>;
};

const MAX_DAY_ROWS = 200;
const clock = (iso: string) => localTime(new Date(iso));
const span = (min: number | null) => (min === null ? 'неизвестно' : formatMinutes(min, 'ч', 'мин'));
const norm = (s: string) => s.toLowerCase().replaceAll('ё', 'е').replace(/\s+/g, ' ').trim();
const names = (people: Employee[]) => people.map((p) => p.fullName).join(', ');

function text(args: Args, key: string): string | null {
  const v = args[key];
  if (v === undefined || v === null || v === '') return null;
  if (typeof v !== 'string') throw new UserError(`Поле «${key}» должно быть строкой.`);
  return v.trim() || null;
}

// --- people ---

function matching(people: Employee[], query: string): Employee[] {
  const words = norm(query).split(' ');
  return people.filter((p) => words.every((w) => norm(p.fullName).includes(w) || norm(p.login) === w));
}

const notFound = (people: Employee[], query: string) => new UserError(`Сотрудник «${query}» не найден. Есть: ${names(people)}.`);

function onePerson(people: Employee[], query: string): Employee {
  const found = matching(people, query);
  const exact = found.filter((p) => norm(p.fullName) === norm(query));
  if (exact.length === 1) return exact[0];
  if (!found.length) throw notFound(people, query);
  if (found.length > 1) throw new UserError(`Под «${query}» подходят несколько сотрудников: ${names(found)}. Уточните имя и фамилию.`);
  return found[0];
}

// Position and reasons exist only while the person's day is open: livePositions and the open absence see to that.
async function describer() {
  const [plan, live, today] = await Promise.all([getPlan(), livePositions(), getTodayByEmployee()]);
  const outside = (info: TodayInfo | undefined) =>
    info?.outReason ? `вне офиса: ${ru.reasons[info.outReason].toLowerCase()}, с ${clock(info.outSince!)}` : 'вне офиса';
  return (p: Employee): string => {
    const info = today.get(p.id);
    const at = live.find((l) => l.employeeId === p.id);
    if (p.status === 'off') return info ? 'не на работе, рабочий день завершён' : 'не на работе, прихода сегодня нет';
    if (p.status === 'out') return outside(info) + (at?.kind === 'geo' ? `, координаты ${at.lat!.toFixed(5)}, ${at.lon!.toFixed(5)}` : '');
    const room = at?.kind === 'plan' ? roomAt(plan.zones, { x: at.x!, y: at.y! }) : null;
    if (room) return `в офисе, ${room.name || ru.zoneKind[room.kind].toLowerCase()}`;
    return p.seatLabel ? `в офисе, закреплено место ${p.seatLabel}` : 'в офисе, место не назначено';
  };
}

async function whoIsWhere(): Promise<string> {
  const people = await listEmployees();
  if (!people.length) return 'В базе нет сотрудников.';
  const describe = await describer();
  const order = { in: 0, out: 1, off: 2 };
  const count = (s: Employee['status']) => people.filter((p) => p.status === s).length;
  const lines = [...people].sort((a, b) => order[a.status] - order[b.status]).map((p) => `- ${p.fullName}: ${describe(p)}`);
  return [`Сейчас ${localTime(new Date())}. В офисе: ${count('in')}, вне офиса: ${count('out')}, не на работе: ${count('off')}.`, ...lines].join('\n');
}

async function findEmployee(args: Args): Promise<string> {
  const query = text(args, 'name');
  if (!query) throw new UserError('Укажите имя или фамилию сотрудника в поле «name».');
  const people = await listEmployees();
  const found = matching(people, query);
  if (!found.length) throw notFound(people, query);
  const describe = await describer();
  return found.map((p) => `${p.fullName} (${p.position}): ${describe(p)}`).join('\n');
}

// --- time ---

async function lateTodayText(): Promise<string> {
  const now = new Date();
  const date = localDate(now);
  if (isWeekend(date)) return `Сегодня ${date}, выходной: опоздания считаются только с понедельника по пятницу.`;
  const people = (await listEmployees()).filter((p) => p.role === 'employee');
  const { came, missing } = lateToday(people, await getTodayByEmployee(now), now);
  const lines = [came.length ? `Опоздали сегодня, ${date}:` : `Сегодня, ${date}, никто из пришедших не опоздал.`];
  for (const c of came) lines.push(`- ${c.employee.fullName}: на ${c.minutes} мин (приход ${clock(c.cameAt)})`);
  if (missing.length) lines.push('Ещё не отметили приход:', ...missing.map((m) => `- ${m.employee.fullName}: от 09:00 прошло ${span(m.minutes)}`));
  return lines.join('\n');
}

async function attendanceSummary(args: Args): Promise<string> {
  const range = parseRange(text(args, 'from'), text(args, 'to'));
  if (!range) throw new UserError('Неверный период. Нужны даты «from» и «to» в виде ГГГГ-ММ-ДД, начало не позже конца, не больше 366 дней.');
  await closeForgottenDays();
  const who = text(args, 'employee');
  const person = who ? onePerson(await listEmployees(), who) : null;
  const report = await loadReport(range.from, range.to);
  const mine = (r: { employeeId: number }) => !person || r.employeeId === person.id;
  const rows = report.rows.filter(mine);
  const head = `Период ${range.from} – ${range.to}${person ? `, ${person.fullName}` : ''}.`;
  if (!rows.length) return `${head} Отметок прихода нет.`;

  const lines = [head, 'Сводка:'];
  for (const s of report.summary.filter(mine)) lines.push(`- ${s.name}: дней ${s.days}, опозданий ${s.lateCount}, в офисе ${span(s.officeMin)}, вне офиса ${span(s.outMin)}`);
  if (rows.length > MAX_DAY_ROWS) return [...lines, `По дням строк слишком много (${rows.length}). Сократите период или укажите сотрудника.`].join('\n');
  lines.push('По дням:');
  for (const r of rows) {
    const left = r.leftAt ? clock(r.leftAt) : r.onShift ? 'ещё на работе' : 'не отмечен';
    lines.push(`- ${r.date}, ${r.name}: приход ${clock(r.cameAt)}, уход ${left}, опоздание ${r.lateMinutes} мин, в офисе ${span(r.officeMin)}, вне офиса ${span(r.outMin)}`);
  }
  return lines.join('\n');
}

// --- requests ---

const title = (r: CrmRequest) => `№${r.id} «${r.title}» (${r.clientName})`;

function pickRequest(all: CrmRequest[], id: unknown): CrmRequest {
  const waiting = all.filter((r) => r.executorId === null && r.status !== 'done');
  const hint = waiting.length ? ` Ждут исполнителя: ${waiting.map(title).join('; ')}.` : ' Заявок без исполнителя сейчас нет.';
  if (typeof id !== 'number' || !Number.isInteger(id)) throw new UserError(`Укажите номер заявки целым числом в поле «request_id».${hint}`);
  const request = all.find((r) => r.id === id);
  if (!request) throw new UserError(`Заявки №${id} нет.${hint}`);
  if (request.status === 'done') throw new UserError(`Заявка ${title(request)} уже выполнена.${hint}`);
  if (request.executorId !== null) throw new UserError(`Заявка ${title(request)} уже назначена: ${request.executorName}. Сменить исполнителя можно на сайте.${hint}`);
  return request;
}

// Free = an employee who is in the office and has no unfinished request.
function pickExecutor(people: Employee[], all: CrmRequest[], who: string | null): Employee {
  const open = (p: Employee) => all.filter((r) => r.executorId === p.id && r.status !== 'done');
  const staff = people.filter((p) => p.role === 'employee');
  const free = staff.filter((p) => p.status === 'in' && !open(p).length);
  const hint = free.length ? ` Свободны в офисе: ${names(free)}.` : ' Свободных сотрудников в офисе сейчас нет.';
  if (!who) {
    if (!free.length) throw new UserError('Назначить некого: в офисе сейчас нет сотрудников без незаконченных заявок.');
    return free[0];
  }
  const person = onePerson(staff, who);
  if (person.status !== 'in') throw new UserError(`${person.fullName} сейчас не в офисе (статус: ${ru.status[person.status].toLowerCase()}).${hint}`);
  const busy = open(person);
  if (busy.length) throw new UserError(`${person.fullName}: есть незаконченная заявка ${busy.map(title).join('; ')}.${hint}`);
  return person;
}

async function assignRequest(args: Args): Promise<string> {
  const who = text(args, 'employee');
  const people = await listEmployees();
  const all = await listRequests();
  const request = pickRequest(all, args.request_id);
  const person = pickExecutor(people, all, who);
  if (!(await assignExecutor(request.id, person.id))) throw new UserError(`Заявки №${request.id} больше нет: её удалили.`);
  return `Готово: заявка ${title(request)} назначена, исполнитель ${person.fullName}. Адрес: ${request.address}.${request.dueDate ? ` Срок: ${request.dueDate}.` : ''}`;
}

// One at a time, or two parallel calls would both pick the same free person.
let queue: Promise<unknown> = Promise.resolve();
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const result = queue.then(work);
  queue = result.catch(() => undefined);
  return result;
}

const str = (description: string) => ({ type: 'string', description });

export const TOOLS: Tool[] = [
  {
    name: 'who_is_where',
    description: 'Где сейчас все сотрудники и в каком они статусе: в офисе (комната или место), вне офиса (причина, с какого времени), не на работе.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
    run: whoIsWhere,
  },
  {
    name: 'find_employee',
    description: 'Найти сотрудника по имени или фамилии (можно часть, кириллицей, в именительном падеже): должность, статус и где находится.',
    inputSchema: { type: 'object', properties: { name: str('Имя, фамилия или их часть') }, required: ['name'], additionalProperties: false },
    annotations: { readOnlyHint: true },
    run: findEmployee,
  },
  {
    name: 'late_today',
    description: 'Кто сегодня опоздал и на сколько минут, и кто ещё не отметил приход.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
    run: lateTodayText,
  },
  {
    name: 'attendance_summary',
    description: 'Сводка прихода и ухода за период: дни, опоздания, время в офисе и вне офиса, и строки по дням.',
    inputSchema: {
      type: 'object',
      properties: { from: str('Первый день, ГГГГ-ММ-ДД'), to: str('Последний день, ГГГГ-ММ-ДД'), employee: str('Необязательно: имя сотрудника, если нужен только он') },
      required: ['from', 'to'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    run: attendanceSummary,
  },
  {
    name: 'assign_request',
    description: 'Назначить заявку без исполнителя свободному сотруднику в офисе (свободен = в офисе и без незаконченных заявок). Меняет данные. Без «employee» сотрудник выбирается сам. Если номер неизвестен, ошибка перечислит заявки без исполнителя.',
    inputSchema: {
      type: 'object',
      properties: { request_id: { type: 'integer', description: 'Номер заявки' }, employee: str('Необязательно: имя сотрудника') },
      required: ['request_id'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false },
    run: (args) => inTurn(() => assignRequest(args)),
  },
];
