import { beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { mayRecord, maySee, parseBatch, parsePosition } from '@/lib/position-rules';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'office-crm-pos-'));
process.env.DATABASE_URL = `file:${path.join(dir, 'test.db').replaceAll('\\', '/')}`;

describe('position reports', () => {
  it('accepts valid plan and geo points and rejects nonsense', () => {
    expect(parsePosition({ employeeId: 2, kind: 'plan', x: 10, y: 99.5, source: 'sim' })).toMatchObject({ kind: 'plan', x: 10 });
    expect(parsePosition({ kind: 'geo', lat: 41.3, lon: 69.2 })).toMatchObject({ source: 'sensor', employeeId: null });
    expect(parsePosition({ kind: 'plan', x: 101, y: 5 })).toBeNull();
    expect(parsePosition({ kind: 'geo', lat: 'a', lon: 2 })).toBeNull();
    expect(parsePosition({ kind: 'plan', x: NaN, y: 5 })).toBeNull();
    expect(parsePosition('x')).toBeNull();
  });

  it('batches: one object, a list or { points }, at most 100, all valid', () => {
    const p = { kind: 'geo', lat: 1, lon: 1 };
    expect(parseBatch(p)).toHaveLength(1);
    expect(parseBatch([p, p])).toHaveLength(2);
    expect(parseBatch({ points: [p] })).toHaveLength(1);
    expect(parseBatch([p, { kind: 'bad' }])).toBeNull();
    expect(parseBatch(Array.from({ length: 101 }, () => p))).toBeNull();
    expect(parseBatch([])).toBeNull();
  });

  it('privacy: nothing is recorded outside an open day', () => {
    expect(mayRecord('off', 'geo')).toBe(false);
    expect(mayRecord('off', 'plan')).toBe(false);
    expect(mayRecord('in', 'plan')).toBe(true);
    expect(mayRecord('out', 'geo')).toBe(true);
    expect(mayRecord('out', 'plan')).toBe(false);
  });
});

describe('who may see a position', () => {
  it('an employee sees colleagues in the office, but outside only themselves; the manager sees everybody', () => {
    const employee = { id: 2, role: 'employee' as const };
    expect(maySee(employee, { employeeId: 3, kind: 'plan' })).toBe(true);
    expect(maySee(employee, { employeeId: 3, kind: 'geo' })).toBe(false);
    expect(maySee(employee, { employeeId: 2, kind: 'geo' })).toBe(true);
    expect(maySee({ id: 1, role: 'admin' }, { employeeId: 3, kind: 'geo' })).toBe(true);
  });
});

describe('the shared positions table', async () => {
  const { db } = await import('@/lib/db');
  const { recordPositions, livePositions } = await import('@/lib/positions');
  let id = 0;
  const setStatus = async (s: string) => void (await (await db()).execute({ sql: 'UPDATE employees SET status = ? WHERE id = ?', args: [s, id] }));
  const plan = { employeeId: 0, kind: 'plan' as const, x: 20, y: 30, source: 'sim' as const };

  beforeAll(async () => {
    id = Number((await (await db()).execute("INSERT INTO employees (full_name, position, login, password_hash, role) VALUES ('Т Т', 'T', 'p', 'x', 'employee')")).lastInsertRowid);
    plan.employeeId = id;
  });

  it('drops reports before arrival, keeps them during the day, hides them after end of day', async () => {
    const now = new Date();
    await setStatus('off');
    expect(await recordPositions([plan], now)).toEqual({ saved: 0, skipped: 1 });
    await setStatus('in');
    expect(await recordPositions([plan], now)).toEqual({ saved: 1, skipped: 0 });
    expect((await livePositions(now)).map((p) => [p.employeeId, p.x, p.y])).toEqual([[id, 20, 30]]);
    await setStatus('off');
    expect(await livePositions(now)).toEqual([]);
  });

  it('shows only the newest report, and nothing that is older than 30 seconds', async () => {
    const t0 = new Date();
    await setStatus('in');
    await recordPositions([{ ...plan, x: 1 }], t0);
    await recordPositions([{ ...plan, x: 2 }], new Date(t0.getTime() + 1000));
    expect((await livePositions(new Date(t0.getTime() + 2000)))[0].x).toBe(2);
    expect(await livePositions(new Date(t0.getTime() + 60_000))).toEqual([]);
  });

  it('a plan point for someone who is out is dropped, a GPS point is kept', async () => {
    await setStatus('out');
    const now = new Date();
    expect(await recordPositions([plan, { employeeId: id, kind: 'geo', lat: 41.3, lon: 69.2, source: 'sensor' }], now)).toEqual({ saved: 1, skipped: 1 });
  });
});
