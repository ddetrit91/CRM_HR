import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { requireWorking } from '@/lib/auth';
import { listEmployees } from '@/lib/employees';
import { getPlan } from '@/lib/office-plan';
import AutoRefresh from '@/components/AutoRefresh';
import OfficePlan from '@/components/OfficePlan';
import { Layer, Stage } from '@/components/Parallax';
import { PickProvider, PickRow } from '@/components/Pick';
import StatusBadge from '@/components/StatusBadge';

export default async function OfficePage() {
  const user = await requireWorking();
  const t = await getTranslations('office');
  const [plan, people] = await Promise.all([getPlan(), listEmployees()]);
  const taken = plan.seats.filter((s) => s.occupant);
  const free = plan.seats.filter((s) => !s.occupant);

  return (
    <PickProvider>
    <section className="space-y-8">
      <AutoRefresh seconds={5} />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="title">{t('title')}</h1>
          <p className="lead">{t('summary', { inOffice: people.filter((p) => p.status === 'in').length, total: people.length, free: free.length })}</p>
        </div>
        {user.role === 'admin' && <Link href="/office/edit" className="btn btn-primary">{t('edit')}</Link>}
      </div>

      <Stage className="sink mx-auto max-w-[84rem]">
        <Layer depth={-60}><OfficePlan plan={plan} meId={user.id} /></Layer>
      </Stage>

      <div className="mx-auto max-w-6xl">
        <h2 className="heading mb-3">{t('roster')}</h2>
        <ul className="grid gap-x-10 sm:grid-cols-2">
          {taken.map((s) => (
            <li key={s.id} className="border-t border-border py-1.5">
              <PickRow id={s.occupant!.id} className="flex items-center gap-4 px-2 py-1.5">
              <span className="num w-8 font-show text-xl font-light">{s.label}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">
                  {s.occupant!.fullName}
                  {s.occupant!.id === user.id && <span className="ml-2 text-sm font-normal text-lamp">{t('mine')}</span>}
                </span>
                <span className="block text-sm text-muted">{s.occupant!.position}{s.pc && `, ${s.pc}`}</span>
              </span>
              <StatusBadge status={s.occupant!.status} />
              </PickRow>
            </li>
          ))}
        </ul>
        {free.length > 0 && (
          <p className="mt-4 text-muted">{t('freeSeats')}: <span className="num text-text">{free.map((s) => s.label).join(', ')}</span></p>
        )}
      </div>
    </section>
    </PickProvider>
  );
}
