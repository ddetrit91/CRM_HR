import { getTranslations } from 'next-intl/server';
import { requireUser } from '@/lib/auth';
import { listEmployees, listOfficePlan } from '@/lib/employees';
import OfficePlan from '@/components/OfficePlan';

export default async function OfficePage() {
  const user = await requireUser();
  const t = await getTranslations('office');
  const ts = await getTranslations('status');
  const [seats, people] = await Promise.all([listOfficePlan(), listEmployees()]);
  const free = seats.filter((s) => !s.occupant).length;
  const inOffice = people.filter((p) => p.status === 'in').length;

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
        <p className="mt-1 text-muted">{t('summary', { inOffice, total: people.length, free })}</p>
      </div>
      <OfficePlan seats={seats} meId={user.id} />
      <ul className="flex flex-wrap gap-4 text-sm text-muted" aria-label={t('legend')}>
        <li className="flex items-center gap-2"><span className="size-3 rounded border-2 border-ok bg-ok/10" />{ts('in')}</li>
        <li className="flex items-center gap-2"><span className="size-3 rounded border-2 border-warn bg-warn/10" />{ts('out')}</li>
        <li className="flex items-center gap-2"><span className="size-3 rounded border-2 border-off bg-off/10" />{ts('off')}</li>
        <li className="flex items-center gap-2"><span className="size-3 rounded border-2 border-dashed border-border" />{t('free')}</li>
        <li className="flex items-center gap-2"><span className="size-3 rounded ring-2 ring-accent" />{t('mine')}</li>
      </ul>
    </section>
  );
}
