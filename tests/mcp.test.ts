import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// A throw-away database; the real data/office.db is never touched.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'office-mcp-'));
process.env.DATABASE_URL = `file:${path.join(dir, 'test.db').replaceAll('\\', '/')}`;

const KEY = 'test-key-test-key-test-key';
let server: Server;
let url = '';

const post = (body: unknown, headers: Record<string, string> = { authorization: `Bearer ${KEY}` }) =>
  fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const rpc = async (method: string, params: unknown = {}) => (await post({ jsonrpc: '2.0', id: 1, method, params })).json();
const call = async (name: string, args: Record<string, unknown> = {}) => {
  const r = (await rpc('tools/call', { name, arguments: args })).result;
  return { text: String(r.content[0].text), isError: Boolean(r.isError) };
};

beforeAll(async () => {
  const { db } = await import('@/lib/db');
  const { performAction } = await import('@/lib/attendance');
  const { createMcpServer } = await import('../mcp-server/server');
  const c = await db();
  const people = [
    ['Рустам Каримов', 'admin', 'admin'], ['Алишер Юсупов', 'alisher', 'employee'], ['Бобур Хамидов', 'bobur', 'employee'],
    ['Дилноза Рахимова', 'dilnoza', 'employee'], ['Жасур Орипов', 'jasur', 'employee'], ['Жасур Каримов', 'jasur2', 'employee'],
  ];
  for (const args of people) await c.execute({ sql: "INSERT INTO employees (full_name, login, role, position, password_hash) VALUES (?, ?, ?, 'Т', 'x')", args });
  await c.execute("INSERT INTO clients (name, phone, address, lat, lon) VALUES ('Кафе', '1', 'Чиланзар', 41.2, 69.2)");
  const requests = [['Меню', null, 'new'], ['Сайт', null, 'new'], ['Логотип', 2, 'assigned'], ['Старая', 3, 'done']];
  for (const args of requests) await c.execute({ sql: "INSERT INTO requests (client_id, title, executor_id, status, description, address, lat, lon) VALUES (1, ?, ?, ?, '', 'Чиланзар', 41.2, 69.2)", args });
  for (const id of [2, 3, 4]) await performAction(id, { type: 'arrive' });
  await performAction(4, { type: 'leave', reason: 'lunch' });
  // a known past day: 09:12, lunch 13:00-14:00, left 18:00
  await c.execute("INSERT INTO workdays (id, employee_id, date, came_at, left_at, late_minutes, closed) VALUES (900, 3, '2026-03-02', '2026-03-02T04:12:00.000Z', '2026-03-02T13:00:00.000Z', 12, 'end_of_day')");
  await c.execute("INSERT INTO absences (workday_id, reason, from_at, to_at) VALUES (900, 'lunch', '2026-03-02T08:00:00.000Z', '2026-03-02T09:00:00.000Z')");
  server = createMcpServer(KEY);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/mcp`;
});
afterAll(() => { server.close(); });

describe('the key', () => {
  it('lets nobody in without the right key, whatever they ask', async () => {
    const wrong: Record<string, string>[] = [{}, { authorization: 'Bearer wrong' }, { authorization: KEY }, { authorization: 'Bearer ' }];
    for (const headers of wrong) {
      const res = await post({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }, headers);
      expect(res.status).toBe(401);
      expect((await res.json()).error).toContain('Доступ закрыт');
    }
    expect((await fetch(url)).status).toBe(401);
  });
  it('does not start with a missing or short key', async () => {
    const { createMcpServer } = await import('../mcp-server/server');
    expect(() => createMcpServer('')).toThrow();
    expect(() => createMcpServer('short')).toThrow();
  });
  it('refuses web pages even with the key', async () => {
    expect((await post({}, { authorization: `Bearer ${KEY}`, origin: 'https://evil.example' })).status).toBe(403);
  });
});

describe('protocol', () => {
  it('introduces itself and lists five tools', async () => {
    expect((await rpc('initialize', { protocolVersion: '2025-06-18' })).result).toMatchObject({ protocolVersion: '2025-06-18', serverInfo: { name: 'office-crm' } });
    const tools = (await rpc('tools/list')).result.tools as { name: string }[];
    expect(tools.map((t) => t.name)).toEqual(['who_is_where', 'find_employee', 'late_today', 'attendance_summary', 'assign_request']);
    expect((await post({ jsonrpc: '2.0', method: 'notifications/initialized' })).status).toBe(202);
  });
  it('explains broken requests', async () => {
    expect((await post('{oops')).status).toBe(400);
    expect((await post('x'.repeat(70_000))).status).toBe(413);
    expect((await rpc('nope')).error.code).toBe(-32601);
    expect((await rpc('tools/call', { name: 'nope' })).error.message).toContain('who_is_where');
    expect((await call('who_is_where', { x: 1 })).text).toContain('Лишние параметры');
  });
});

describe('tools', () => {
  it('who is where', async () => {
    const { text } = await call('who_is_where');
    expect(text).toContain('В офисе: 2, вне офиса: 1, не на работе: 3');
    expect(text).toContain('Дилноза Рахимова: вне офиса: обед, с ');
  });
  it('finds by part of a name, any case', async () => {
    expect((await call('find_employee', { name: 'дилноз' })).text).toContain('Дилноза Рахимова');
    expect((await call('find_employee', { name: 'жасур' })).text.split('\n')).toHaveLength(2);
    const none = await call('find_employee', { name: 'Пётр' });
    expect(none).toMatchObject({ isError: true });
    expect(none.text).toContain('не найден');
    expect((await call('find_employee')).isError).toBe(true);
  });
  it('late today answers on any day of the week', async () => {
    expect((await call('late_today')).isError).toBe(false);
  });
  it('summary for a period', async () => {
    const { text } = await call('attendance_summary', { from: '2026-03-01', to: '2026-03-31', employee: 'Бобур' });
    expect(text).toContain('приход 09:12, уход 18:00, опоздание 12 мин, в офисе 7 ч 48 мин, вне офиса 1 ч');
    expect((await call('attendance_summary', { from: '2026-03-31', to: '2026-03-01' })).text).toContain('Неверный период');
  });
  it('assign: explains every refusal and changes nothing', async () => {
    const no = async (args: Record<string, unknown>, part: string) => {
      const r = await call('assign_request', args);
      expect(r.isError).toBe(true);
      expect(r.text).toContain(part);
    };
    await no({}, 'Укажите номер заявки');
    await no({ request_id: 99 }, 'Заявки №99 нет');
    await no({ request_id: 3 }, 'уже назначена');
    await no({ request_id: 4 }, 'уже выполнена');
    await no({ request_id: 1, employee: 'Дилноза' }, 'не в офисе');
    await no({ request_id: 1, employee: 'Алишер' }, 'незаконченная заявка');
    await no({ request_id: 1, employee: 'Жасур' }, 'несколько сотрудников');
    const { getRequest } = await import('@/lib/requests');
    expect((await getRequest(1))!.executorId).toBeNull();
  });
  it('assign: two calls at once never take the same person', async () => {
    const both = await Promise.all([call('assign_request', { request_id: 1 }), call('assign_request', { request_id: 2 })]);
    const done = both.filter((r) => !r.isError);
    expect(done).toHaveLength(1);
    expect(done[0].text).toContain('Бобур Хамидов');
    expect(both.find((r) => r.isError)!.text).toContain('Назначить некого');
    const { listRequests } = await import('@/lib/requests');
    expect((await listRequests({ executorId: 3 })).filter((r) => r.status === 'assigned')).toHaveLength(1);
  });
});
