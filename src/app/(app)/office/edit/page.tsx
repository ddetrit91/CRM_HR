import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { requireAdmin } from '@/lib/auth';
import { getPlan } from '@/lib/office-plan';
import { employeeOptions } from '@/lib/requests';
import PlanEditor from '@/components/PlanEditor';

export default async function EditOfficePage() {
  await requireAdmin();
  const t = await getTranslations('office');
  const [plan, employees] = await Promise.all([getPlan(), employeeOptions()]);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">{t('editTitle')}</h1>
        <Link href="/office" className="btn btn-ghost">{t('back')}</Link>
      </div>
      <PlanEditor
        key={`${plan.generation}-${plan.imageUrl ?? ''}`}
        imageUrl={plan.imageUrl}
        employees={employees}
        initial={{
          seats: plan.seats.map((s) => ({ label: s.label, pc: s.pc, x: s.x, y: s.y, employeeId: s.occupant?.id ?? null })),
          zones: plan.zones.map((z) => ({ kind: z.kind, name: z.name, x: z.x, y: z.y, w: z.w, h: z.h })),
        }}
      />
    </section>
  );
}
