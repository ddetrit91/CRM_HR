import { describe, expect, it } from 'vitest';
import { parseClientForm, parseRequestForm } from '@/lib/crm-validation';
import { isOverdue, resolveStatus, statusAfterAssign } from '@/lib/request-rules';

function form(data: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(data)) fd.set(k, v);
  return fd;
}

const client = { name: 'Кафе «Чинар»', phone: '+998 90 000 00 01', address: 'Ташкент, Чиланзар', lat: '41.275', lon: '69.204' };
const request = { clientId: '1', title: 'Обновить меню', description: '', executorId: '', status: 'new', dueDate: '' };

describe('request status rules', () => {
  it('assigning an executor moves new to assigned', () => {
    expect(resolveStatus('new', 5)).toEqual({ status: 'assigned' });
    expect(resolveStatus('in_progress', 5)).toEqual({ status: 'in_progress' });
  });
  it('assigned and in progress need an executor', () => {
    expect(resolveStatus('assigned', null)).toEqual({ error: 'executorRequired' });
    expect(resolveStatus('in_progress', null)).toEqual({ error: 'executorRequired' });
    expect(resolveStatus('done', null)).toEqual({ status: 'done' });
  });
  it('changing only the executor keeps the status consistent', () => {
    expect(statusAfterAssign('new', 3)).toBe('assigned');
    expect(statusAfterAssign('assigned', null)).toBe('new');
    expect(statusAfterAssign('in_progress', null)).toBe('new');
    expect(statusAfterAssign('in_progress', 4)).toBe('in_progress');
    expect(statusAfterAssign('done', null)).toBe('done');
  });
  it('overdue only when open and past the due date', () => {
    expect(isOverdue('2026-03-01', 'assigned', '2026-03-02')).toBe(true);
    expect(isOverdue('2026-03-02', 'assigned', '2026-03-02')).toBe(false);
    expect(isOverdue('2026-03-01', 'done', '2026-03-02')).toBe(false);
    expect(isOverdue(null, 'new', '2026-03-02')).toBe(false);
  });
});

describe('client form', () => {
  it('accepts valid data', () => expect(parseClientForm(form(client)).ok).toBe(true));
  it('requires a point on the map', () => {
    const r = parseClientForm(form({ ...client, lat: '', lon: '' }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.point).toBe('pickPoint');
  });
  it('rejects bad phone and out-of-range coordinates', () => {
    const r = parseClientForm(form({ ...client, phone: 'abc', lat: '95' }));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.phone).toBe('phoneFormat');
      expect(r.errors.point).toBe('pickPoint');
    }
  });
});

describe('request form', () => {
  it('accepts a new request without executor', () => expect(parseRequestForm(form(request)).ok).toBe(true));
  it('turns new + executor into assigned', () => {
    const r = parseRequestForm(form({ ...request, executorId: '2' }));
    expect(r.ok && r.value.status).toBe('assigned');
  });
  it('rejects in_progress without executor and a made-up date', () => {
    const r = parseRequestForm(form({ ...request, status: 'in_progress', dueDate: '2026-02-31' }));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.executor).toBe('executorRequired');
      expect(r.errors.due).toBe('dueInvalid');
    }
  });
  it('rejects unknown status', () => expect(parseRequestForm(form({ ...request, status: 'zzz' })).ok).toBe(false));
});
