import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { buildWorkbook } from '@/lib/report';
import { dayRow, formatMinutes, parseRange, summarize, type DayIn } from '@/lib/report-rules';
import { lateMinutes } from '@/lib/time';

const at = (time: string) => `2026-12-16T${time}:00+05:00`; // Wednesday
const iso = (time: string) => new Date(at(time)).toISOString();

// the example from the task: came 09:12, lunch 13:00-14:00, left 18:00
const example: DayIn = {
  date: '2026-12-16', employeeId: 1, name: 'Тест',
  cameAt: iso('09:12'), leftAt: iso('18:00'), closed: 'end_of_day', lateMinutes: lateMinutes(new Date(at('09:12'))),
  absences: [
    { reason: 'lunch', from: iso('13:00'), to: iso('14:00') },
    { reason: 'end_of_day', from: iso('18:00'), to: null },
  ],
};

describe('report numbers', () => {
  it('example: late 12 min, in the office 7 h 48 min, outside 1 h', () => {
    const row = dayRow(example, new Date(at('20:00')));
    expect(row.lateMinutes).toBe(12);
    expect(row.officeMin).toBe(468);
    expect(row.outMin).toBe(60);
    expect(formatMinutes(row.officeMin!, 'ч', 'мин')).toBe('7 ч 48 мин');
    expect(formatMinutes(row.outMin!, 'ч', 'мин')).toBe('1 ч');
  });

  it('formats minutes', () => {
    expect(formatMinutes(12, 'ч', 'мин')).toBe('12 мин');
    expect(formatMinutes(0, 'ч', 'мин')).toBe('0 мин');
    expect(formatMinutes(125, 'ч', 'мин')).toBe('2 ч 5 мин');
  });

  it('a day still open counts until now, and an open absence until now too', () => {
    const open: DayIn = { ...example, leftAt: null, closed: null, absences: [{ reason: 'personal', from: iso('11:00'), to: null }] };
    const row = dayRow(open, new Date(at('12:00')));
    expect(row.onShift).toBe(true);
    expect(row.outMin).toBe(60);
    expect(row.officeMin).toBe(168 - 60); // 09:12 -> 12:00 is 168 min
  });

  it('a forgotten day has no hours', () => {
    const row = dayRow({ ...example, leftAt: null, closed: 'forgotten', absences: [] }, new Date(at('23:00')));
    expect(row.officeMin).toBeNull();
    expect(row.outMin).toBeNull();
    expect(row.onShift).toBe(false);
  });

  it('summary: days, late count, hours; people without days are listed with zeros', () => {
    const rows = [
      dayRow(example, new Date()),
      dayRow({ ...example, date: '2026-12-17', lateMinutes: 0, cameAt: iso('09:00') }, new Date()),
    ];
    const s = summarize(rows, [{ id: 1, name: 'Тест' }, { id: 2, name: 'Без дней' }]);
    expect(s.find((x) => x.employeeId === 1)).toMatchObject({ days: 2, lateCount: 1, officeMin: 468 + 480, outMin: 120 });
    expect(s.find((x) => x.employeeId === 2)).toMatchObject({ days: 0, lateCount: 0, officeMin: 0, outMin: 0 });
  });

  it('period: valid dates, start before end, at most a year', () => {
    expect(parseRange('2026-12-01', '2026-12-16')).toEqual({ from: '2026-12-01', to: '2026-12-16' });
    expect(parseRange('2026-12-16', '2026-12-01')).toBeNull();
    expect(parseRange('2026-02-30', '2026-03-01')).toBeNull();
    expect(parseRange('abc', '2026-03-01')).toBeNull();
    expect(parseRange(null, null)).toBeNull();
    expect(parseRange('2025-01-01', '2026-12-31')).toBeNull();
  });
});

describe('the Excel file', () => {
  it('has the two sheets with the example numbers', async () => {
    const rows = [dayRow(example, new Date())];
    const labels = {
      summarySheet: 'Сводка', daysSheet: 'По дням', employee: 'Сотрудник', daysWorked: 'Дней', lateCount: 'Опозданий', hoursOffice: 'В офисе', hoursOut: 'Вне офиса',
      date: 'Дата', came: 'Приход', left: 'Уход', lateMinutes: 'Опоздание (мин)', onShift: 'на работе', unknown: '—', h: 'ч', m: 'мин',
    };
    const buf = await buildWorkbook(rows, summarize(rows, [{ id: 1, name: 'Тест' }]), labels);
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(buf as unknown as ArrayBuffer);
    expect(book.worksheets.map((w) => w.name)).toEqual(['Сводка', 'По дням']);
    const sum = book.getWorksheet('Сводка')!.getRow(2).values as unknown[];
    expect(sum.slice(1)).toEqual(['Тест', 1, 1, '7 ч 48 мин', '1 ч']);
    const day = book.getWorksheet('По дням')!.getRow(2).values as unknown[];
    expect(day.slice(1)).toEqual(['2026-12-16', 'Тест', '09:12', '18:00', 12, '7 ч 48 мин', '1 ч']);
  });
});
