import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { requireWorking } from '@/lib/auth';
import { listEmployees } from '@/lib/employees';
import { getPlan } from '@/lib/office-plan';
import { ZONE_ICON } from '@/lib/plan-layout';
import OfficePlan from '@/components/OfficePlan';

const DOT = { in: 'bg-ok', out: 'bg-warn', off: 'bg-off' } as const;

export default async function OfficePage() {
  const user = await requireWorking();
  const t = await getTranslations('office');
  const ts = await getTranslations('status');
  const tz = await getTranslations('zoneKind');
  const [plan, people] = await Promise.all([getPlan(), listEmployees()]);
  const count = (s: 'in' | 'out' | 'off') => people.filter((p) => p.status === s).length;
  const free = plan.seats.filter((s) => !s.occupant).length;
  const stats = [
    { label: ts('in'), value: count('in'), dot: DOT.in },
    { label: ts('out'), value: count('out'), dot: DOT.out },
    { label: ts('off'), value: count('off'), dot: DOT.off },
    { label: t('free'), value: free, dot: 'border border-dashed border-muted' },
  ];

  return (
    <section className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
          <p className="mt-1 text-muted">{t('subtitle')}</p>
        </div>
        {user.role === 'admin' && <Link href="/office/edit" className="btn btn-primary">{t('edit')}</Link>}
      </div>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label={t('summaryLabel')}>
        {stats.map((s) => (
          <li key={s.label} className="card flex items-center gap-3 p-4">
            <span aria-hidden className={`size-3 shrink-0 rounded-full ${s.dot}`} />
            <span className="text-2xl font-bold tabular-nums">{s.value}</span>
            <span className="text-sm text-muted">{s.label}</span>
          </li>
        ))}
      </ul>

      <OfficePlan plan={plan} meId={user.id} />

      <div className="grid gap-8 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-3">
          <h2 className="text-lg font-semibold">{t('roster')}</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {plan.seats.map((s) => (
              <li
                key={s.id}
                className={`card flex items-center gap-3 p-3 ${s.occupant?.id === user.id ? 'ring-2 ring-accent' : ''}`}
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-sm font-bold text-accent-fg">{s.label}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{s.occupant ? s.occupant.fullName : t('free')}</div>
                  <div className="text-xs leading-snug text-muted">
                    {s.pc || '—'}
                    {s.occupant && ` · ${s.occupant.position}`}
                  </div>
                </div>
                {s.occupant && (
                  <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted">
                    <span aria-hidden className={`size-2 rounded-full ${DOT[s.occupant.status]}`} />
                    {ts(s.occupant.status)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-3">
          <h2 className="text-lg font-semibold">{t('zonesTitle')}</h2>
          <ul className="card divide-y divide-border">
            {plan.zones.map((z) => (
              <li key={z.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <span aria-hidden>{ZONE_ICON[z.kind]}</span>
                <span className="font-medium">{z.name || tz(z.kind)}</span>
                {z.name && <span className="ml-auto text-xs text-muted">{tz(z.kind)}</span>}
              </li>
            ))}
          </ul>
          <p className="flex items-center gap-2 pt-1 text-xs text-muted">
            <span aria-hidden className="size-3 rounded-full ring-2 ring-accent" />
            {t('mine')}
          </p>
        </div>
      </div>
    </section>
  );
}
