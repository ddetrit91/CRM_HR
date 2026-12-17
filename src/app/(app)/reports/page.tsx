import { getTranslations } from 'next-intl/server';
import { requireAdmin } from '@/lib/auth';
import { localDate } from '@/lib/time';

export default async function ReportsPage() {
  await requireAdmin();
  const t = await getTranslations('reports');
  const today = localDate(new Date());

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
        <p className="mt-1 text-muted">{t('subtitle')}</p>
      </div>
      <form action="/api/reports/export" method="get" className="card flex flex-wrap items-end gap-4 p-5">
        <label className="space-y-1 text-sm font-medium">
          {t('from')}
          <input type="date" name="from" required defaultValue={`${today.slice(0, 8)}01`} max={today} className="input block" />
        </label>
        <label className="space-y-1 text-sm font-medium">
          {t('to')}
          <input type="date" name="to" required defaultValue={today} max={today} className="input block" />
        </label>
        <button type="submit" className="btn btn-primary">{t('download')}</button>
      </form>
      <div className="card p-5 text-sm">
        <h2 className="font-semibold">{t('rulesTitle')}</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
          <li>{t('ruleOffice')}</li>
          <li>{t('ruleOut')}</li>
          <li>{t('ruleLate')}</li>
          <li>{t('ruleOpen')}</li>
        </ul>
      </div>
    </section>
  );
}
