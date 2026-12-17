import { NextResponse } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { getCurrentUser } from '@/lib/auth';
import { parseRange } from '@/lib/report-rules';
import { buildWorkbook, loadReport } from '@/lib/report';

export const dynamic = 'force-dynamic';

// Admin only: ?from=YYYY-MM-DD&to=YYYY-MM-DD, answers with an .xlsx file of two sheets.
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== 'admin') return new NextResponse(null, { status: user ? 403 : 401 });
  const url = new URL(request.url);
  const range = parseRange(url.searchParams.get('from'), url.searchParams.get('to'));
  if (!range) return NextResponse.json({ error: 'badRange' }, { status: 400 });

  const t = await getTranslations('reports');
  const { rows, summary } = await loadReport(range.from, range.to);
  const file = await buildWorkbook(rows, summary, {
    summarySheet: t('summarySheet'), daysSheet: t('daysSheet'),
    employee: t('employee'), daysWorked: t('daysWorked'), lateCount: t('lateCount'), hoursOffice: t('hoursOffice'), hoursOut: t('hoursOut'),
    date: t('date'), came: t('came'), left: t('left'), lateMinutes: t('lateMinutes'), onShift: t('onShift'), unknown: t('unknown'),
    h: t('unitH'), m: t('unitM'),
  });
  return new NextResponse(new Uint8Array(file), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="otchet_${range.from}_${range.to}.xlsx"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
