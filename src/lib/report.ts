import ExcelJS from 'exceljs';
import { db } from './db';
import { dayRow, formatMinutes, summarize, type AbsenceIn, type DayIn, type DayRow, type Summary } from './report-rules';
import { localTime } from './time';

type Row = Record<string, unknown>;

export async function loadReport(from: string, to: string, now = new Date()): Promise<{ rows: DayRow[]; summary: Summary[] }> {
  const client = await db();
  const days = (
    await client.execute({
      sql: `SELECT w.id, w.employee_id, w.date, w.came_at, w.left_at, w.closed, w.late_minutes, e.full_name
            FROM workdays w JOIN employees e ON e.id = w.employee_id
            WHERE w.date >= ? AND w.date <= ? ORDER BY w.date, e.full_name`,
      args: [from, to],
    })
  ).rows;
  const absences = (
    await client.execute({
      sql: `SELECT a.workday_id, a.reason, a.from_at, a.to_at FROM absences a JOIN workdays w ON w.id = a.workday_id
            WHERE w.date >= ? AND w.date <= ? ORDER BY a.from_at`,
      args: [from, to],
    })
  ).rows;
  const byDay = new Map<number, AbsenceIn[]>();
  for (const a of absences as Row[]) {
    const list = byDay.get(Number(a.workday_id)) ?? [];
    list.push({ reason: a.reason as AbsenceIn['reason'], from: String(a.from_at), to: a.to_at == null ? null : String(a.to_at) });
    byDay.set(Number(a.workday_id), list);
  }
  const rows = (days as Row[]).map((r) => {
    const input: DayIn = {
      date: String(r.date),
      employeeId: Number(r.employee_id),
      name: String(r.full_name),
      cameAt: String(r.came_at),
      leftAt: r.left_at == null ? null : String(r.left_at),
      closed: (r.closed as DayIn['closed']) ?? null,
      lateMinutes: Number(r.late_minutes),
      absences: byDay.get(Number(r.id)) ?? [],
    };
    return dayRow(input, now);
  });
  const people = (await client.execute("SELECT id, full_name FROM employees WHERE role = 'employee'")).rows.map((r: Row) => ({ id: Number(r.id), name: String(r.full_name) }));
  return { rows, summary: summarize(rows, people) };
}

export type ReportLabels = {
  summarySheet: string; daysSheet: string;
  employee: string; daysWorked: string; lateCount: string; hoursOffice: string; hoursOut: string;
  date: string; came: string; left: string; lateMinutes: string; onShift: string; unknown: string;
  h: string; m: string;
};

export async function buildWorkbook(rows: DayRow[], summary: Summary[], l: ReportLabels): Promise<Buffer> {
  const book = new ExcelJS.Workbook();
  const fmt = (min: number | null) => (min === null ? l.unknown : formatMinutes(min, l.h, l.m));
  const style = (sheet: ExcelJS.Worksheet, widths: number[]) => {
    sheet.columns.forEach((c, i) => (c.width = widths[i]));
    const head = sheet.getRow(1);
    head.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    head.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F46E5' } };
    head.alignment = { vertical: 'middle', wrapText: true };
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
  };

  const s1 = book.addWorksheet(l.summarySheet);
  s1.addRow([l.employee, l.daysWorked, l.lateCount, l.hoursOffice, l.hoursOut]);
  for (const s of summary) s1.addRow([s.name, s.days, s.lateCount, fmt(s.officeMin), fmt(s.outMin)]);
  style(s1, [28, 16, 16, 20, 20]);

  const s2 = book.addWorksheet(l.daysSheet);
  s2.addRow([l.date, l.employee, l.came, l.left, l.lateMinutes, l.hoursOffice, l.hoursOut]);
  for (const r of rows) {
    s2.addRow([
      r.date, r.name, localTime(new Date(r.cameAt)),
      r.leftAt ? localTime(new Date(r.leftAt)) : r.onShift ? l.onShift : l.unknown,
      r.lateMinutes, fmt(r.officeMin), fmt(r.outMin),
    ]);
  }
  style(s2, [12, 28, 12, 12, 16, 20, 20]);
  return Buffer.from(await book.xlsx.writeBuffer());
}
