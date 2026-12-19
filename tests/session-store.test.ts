import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';

process.env.DATABASE_URL = `file:${path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'crm-')), 'test.db').replaceAll('\\', '/')}`;

it('a closed or finished session is no longer accepted', async () => {
  const { createEmployee } = await import('@/lib/employees');
  const { closeSession, isSessionOpen, openSession } = await import('@/lib/session-store');
  const id = await createEmployee({ fullName: 'Тест', position: 'QA', login: 'test', role: 'employee', language: 'ru', gender: 'm', seatId: null }, 'x');
  await openSession('one', id, 3600);
  await openSession('two', id, 3600);
  expect(await isSessionOpen('one', id)).toBe(true);
  expect(await isSessionOpen('one', id + 1)).toBe(false);
  await closeSession('one');
  expect(await isSessionOpen('one', id)).toBe(false);
  expect(await isSessionOpen('two', id)).toBe(true);
  expect(await isSessionOpen('two', id, new Date(Date.now() + 3601_000))).toBe(false);
});
