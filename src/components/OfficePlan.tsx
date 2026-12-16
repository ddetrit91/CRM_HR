'use client';

import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import type { PlanSeat, Status } from '@/lib/employees';

const RING: Record<Status, string> = {
  in: 'border-ok bg-ok/10',
  out: 'border-warn bg-warn/10',
  off: 'border-off bg-off/10',
};

function initials(name: string) {
  return name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
}

export default function OfficePlan({ seats, meId }: { seats: PlanSeat[]; meId: number }) {
  const t = useTranslations('office');
  const ts = useTranslations('status');

  return (
    <div className="card relative h-[26rem] overflow-hidden sm:aspect-[16/9] sm:h-auto" role="group" aria-label={t('title')}>
      {/* floor grid and a door, purely decorative */}
      <div
        aria-hidden
        className="absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            'linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)',
          backgroundSize: '2.5rem 2.5rem',
        }}
      />
      <div aria-hidden className="absolute bottom-0 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-t-xl border border-b-0 border-border bg-surface-2 px-4 py-1 text-xs font-medium text-muted">
        ⇧ {t('door')}
      </div>

      {/* inner area keeps edge seats fully inside the frame on narrow screens */}
      <div className="absolute inset-x-3 inset-y-3">
      {seats.map((s, i) => {
        const o = s.occupant;
        const mine = o?.id === meId;
        return (
          <motion.div
            key={s.id}
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.05, type: 'spring', stiffness: 200, damping: 18 }}
            style={{ left: `${s.x}%`, top: `${s.y}%` }}
            className={`absolute w-[22%] min-w-[4.6rem] max-w-[9rem] -translate-x-1/2 -translate-y-1/2 rounded-xl border-2 p-2 text-center text-xs shadow-sm ${
              o ? RING[o.status] : 'border-dashed border-border bg-surface/70'
            } ${mine ? 'ring-2 ring-accent ring-offset-2 ring-offset-bg' : ''}`}
            title={o ? `${o.fullName} · ${o.position} · ${ts(o.status)}` : `${s.label} · ${t('free')}`}
          >
            <div className="font-mono text-[0.65rem] text-muted">{s.label}</div>
            {o ? (
              <>
                <div className="mx-auto my-1 grid size-8 place-items-center rounded-full bg-surface font-bold">{initials(o.fullName)}</div>
                <div className="truncate font-semibold">{o.fullName.split(' ')[0]}</div>
                <div className="truncate text-[0.65rem] text-muted">{ts(o.status)}</div>
              </>
            ) : (
              <div className="py-3 text-muted">{t('free')}</div>
            )}
          </motion.div>
        );
      })}
      </div>
    </div>
  );
}
