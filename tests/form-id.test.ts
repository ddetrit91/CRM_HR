import { describe, expect, it } from 'vitest';
import { formId } from '../src/lib/form-id';

const form = (id?: string) => {
  const data = new FormData();
  if (id !== undefined) data.set('id', id);
  return data;
};

describe('formId', () => {
  it('is null for a new row', () => expect(formId(form())).toBeNull());
  it('reads the row number', () => expect(formId(form('7'))).toBe(7));
  it('never turns a bad value into a new row', () => {
    for (const bad of ['', 'abc', '-1', '1.5']) expect(formId(form(bad))).toBe(0);
  });
});
