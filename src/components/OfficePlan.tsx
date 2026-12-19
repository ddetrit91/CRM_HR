'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import type { Plan } from '@/lib/office-plan';
import FlatPlan from './FlatPlan';
import OfficeScene from './OfficeScene';
import { usePick } from './Pick';
import { isSeated } from '@/lib/seated';
import { useLivePositions } from './useLivePositions';

// The live office: a lit model, or the uploaded picture with desks on it when the manager has set one.
export default function OfficePlan({ plan, meId }: { plan: Plan; meId: number }) {
  const t = useTranslations('office');
  const { id: pickedId, pick } = usePick();
  const live = useLivePositions();
  const people = useMemo(() => live.filter((p) => p.kind === 'plan' && p.status === 'in' && p.x !== null && p.y !== null), [live]);
  const walkers = useMemo(
    () => people.filter((p) => !isSeated(p, plan)).map((p) => ({ employeeId: p.employeeId, name: p.name, female: p.female, x: p.x!, y: p.y! })),
    [people, plan],
  );
  if (plan.imageUrl) return <FlatPlan plan={plan} meId={meId} people={people} />;
  return <OfficeScene seats={plan.seats} zones={plan.zones} walkers={walkers} meId={meId} pickedId={pickedId} onPick={pick} label={t('sceneLabel')} />;
}
