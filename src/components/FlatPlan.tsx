'use client';

import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import type { Plan } from '@/lib/office-plan';
import DeskTile from './DeskTile';
import PlanCanvas, { ZoneBox } from './PlanCanvas';
import PersonFigure from './PersonFigure';
import type { LiveMove } from './useLivePositions';
import { isSeated } from '@/lib/seated';

// The plan on an uploaded picture: flat, because the picture can have any shape.
export default function FlatPlan({ plan, meId, people }: { plan: Plan; meId: number; people: LiveMove[] }) {
  const t = useTranslations('office');
  const ts = useTranslations('status');
  const walkers = people;

  return (
    <PlanCanvas imageUrl={plan.imageUrl} label={t('title')}>
      {plan.zones.map((z) => (
        <ZoneBox key={z.id} zone={z} />
      ))}
      {plan.seats.map((s, i) => {
        const o = s.occupant;
        return (
          <motion.div
            key={s.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04, type: 'spring', stiffness: 200, damping: 18 }}
            style={{ left: `${s.x}%`, top: `${s.y}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            title={o ? `${o.fullName}, ${o.position}, ${ts(o.status)}` : `${s.label}${s.pc ? `, ${s.pc}` : ''}, ${t('free')}`}
          >
            <DeskTile label={s.label} pc={s.pc} person={o} freeText={t('free')} mine={o?.id === meId} away={!!o && walkers.some((w) => w.employeeId === o.id && !isSeated(w, plan))} />
          </motion.div>
        );
      })}
      {walkers.filter((p) => !isSeated(p, plan)).map((p) => (
        <span
          key={p.employeeId}
          title={`${p.name}, ${ts(p.status)}`}
          style={{ left: `${p.x}%`, top: `${p.y}%` }}
          className="absolute z-20 h-[3.1rem] w-[1.8rem] -translate-x-1/2 -translate-y-[85%] transition-[left,top] duration-[3000ms] ease-linear motion-reduce:transition-none"
        >
          <PersonFigure id={p.employeeId} female={p.female} walking={p.moving} faceLeft={p.faceLeft} className="fig-body size-full" />
          <span className={`fig-tag ${p.employeeId === meId ? 'ring-1 ring-ok' : ''}`}>{p.name.split(' ')[0]}</span>
        </span>
      ))}
      {walkers.length > 0 && (
        <span className="absolute right-2 top-2 z-20 flex items-center gap-1.5 rounded-full bg-surface/90 px-2.5 py-1 text-[0.7rem] font-medium shadow">
          <span aria-hidden className="size-2 animate-pulse rounded-full bg-ok" />
          {t('live', { count: walkers.length })}
        </span>
      )}
    </PlanCanvas>
  );
}
