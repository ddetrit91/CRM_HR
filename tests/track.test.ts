import { beforeAll, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'office-track-'));
process.env.DATABASE_URL = `file:${path.join(dir, 'test.db').replaceAll('\\', '/')}`;
const viewer = vi.hoisted(() => ({ user: null as unknown }));
vi.mock('@/lib/auth', () => ({ getCurrentUser: async () => viewer.user }));
vi.mock('@/lib/session', () => ({ prolongSession: async () => undefined }));

const { buildPath } = await import('@/lib/track');
const t0 = Date.parse('2026-03-02T04:00:00.000Z');
const at = (sec: number) => new Date(t0 + sec * 1000).toISOString();
const p = (sec: number, lat: number, accuracy: number | null = 10) => ({ lat, lon: 69.2, accuracy, at: at(sec) });

describe('the way on the map', () => {
  it('starts at arrival, skips rough points and the trembling of a phone that lies still', () => {
    const points = [p(-10, 41), p(0, 41.3), p(5, 41.30002), p(10, 41.5, 900), p(15, 41.301), p(20, 41.302)];
    expect(buildPath(points, at(0))).toEqual([[[41.3, 69.2], [41.301, 69.2], [41.302, 69.2]]]);
  });
  it('does not draw a straight line through a long silence', () => {
    expect(buildPath([p(0, 41.3), p(5, 41.301), p(600, 41.35)], at(0))).toEqual([[[41.3, 69.2], [41.301, 69.2]], [[41.35, 69.2]]]);
  });
  it('is empty without points', () => expect(buildPath([], at(0))).toEqual([]));
});

describe('following one person', async () => {
  const { db } = await import('@/lib/db');
  const { performAction } = await import('@/lib/attendance');
  const { recordPositions } = await import('@/lib/positions');
  const { loadTrack } = await import('@/lib/track');
  const phone = { employeeId: 1, kind: 'geo' as const, lat: 41.3, lon: 69.2, accuracy: 12, source: 'phone' as const };

  beforeAll(async () => {
    const c = await db();
    for (const [login, tracked] of [['a', 1], ['b', 0]]) {
      await c.execute({ sql: "INSERT INTO employees (full_name, position, login, password_hash, role, phone_tracking) VALUES (?, 'T', ?, 'x', 'employee', ?)", args: [login, login, tracked] });
    }
  });

  it('before arrival nothing is kept and nothing is shown', async () => {
    expect(await recordPositions([phone])).toEqual({ saved: 0, skipped: 1 });
    expect(await loadTrack()).toMatchObject({ status: 'off', cameAt: null, last: null, path: [] });
  });
  it('from arrival only the phone counts, not the simulator; other phones are not listened to', async () => {
    await performAction(1, { type: 'arrive' });
    await performAction(2, { type: 'arrive' });
    expect(await recordPositions([{ ...phone, source: 'sim', lat: 50 }, phone, { ...phone, employeeId: 2 }])).toEqual({ saved: 1, skipped: 2 });
    expect(await loadTrack()).toMatchObject({ id: 1, status: 'in', last: { lat: 41.3, accuracy: 12, live: true } });
  });
  it('says when the signal is lost', async () => {
    expect((await loadTrack(new Date(Date.now() + 40_000)))!.last).toMatchObject({ live: false });
  });
  it('a phone can only report for its owner, a device key cannot pretend to be a phone', async () => {
    const { POST } = await import('@/app/api/positions/route');
    process.env.POSITIONS_API_KEY = 'test-key-test-key-test-key';
    const send = (headers: Record<string, string> = {}) =>
      POST(new Request('http://x/api/positions', { method: 'POST', headers, body: JSON.stringify(phone) })).then((r) => r.json());
    viewer.user = { id: 2, role: 'employee' };
    expect(await send()).toEqual({ saved: 0, skipped: 1 });
    expect(await send({ authorization: 'Bearer test-key-test-key-test-key' })).toEqual({ saved: 0, skipped: 1 });
    viewer.user = { id: 1, role: 'employee' };
    expect(await send()).toEqual({ saved: 1, skipped: 0 });
  });
  it('only the manager gets the page data', async () => {
    const { GET } = await import('@/app/api/track/route');
    viewer.user = null;
    expect((await GET()).status).toBe(401);
    viewer.user = { id: 1, role: 'employee' };
    expect((await GET()).status).toBe(403);
    viewer.user = { id: 9, role: 'admin' };
    expect((await GET()).status).toBe(200);
  });
  it('after the end of the day the place and the way are gone', async () => {
    await performAction(1, { type: 'leave', reason: 'end_of_day' });
    expect(await recordPositions([phone])).toEqual({ saved: 0, skipped: 1 });
    expect(await loadTrack()).toMatchObject({ status: 'off', last: null, path: [] });
  });
});
