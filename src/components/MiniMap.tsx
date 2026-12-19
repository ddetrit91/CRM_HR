'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { spread, type OfficeDot } from '@/lib/office-spread';
import type { Plan } from '@/lib/office-plan';
import { PLAN_ASPECT } from '@/lib/plan-layout';
import { roomsOf, roomWalls } from '@/lib/rooms';
import { usePick } from './Pick';
import { usePolling } from './usePolling';

// One colour per person, the same in both themes; the white rim keeps a dot visible on any picture,
// and every colour is dark enough for the white letter on it.
const COLORS = ['#2f6fd0', '#c4385c', '#1b7a54', '#b35900', '#7a4fc0', '#0b7687', '#a8487f', '#8a6a00'];

// The manager's small live plan: a dot for everybody who is in the office right now, and nobody else.
export default function MiniMap({ plan, initial }: { plan: Plan; initial: OfficeDot[] }) {
  const t = useTranslations('miniMap');
  const tz = useTranslations('zoneKind');
  const { id: pickedId, pick } = usePick();
  const [dots, setDots] = useState(initial);
  const offline = usePolling<{ dots: OfficeDot[] }>('/api/office-dots', (data) => setDots(data?.dots ?? []));

  const onPlan = spread(dots.flatMap((d) => (d.x === null || d.y === null ? [] : [{ ...d, x: d.x, y: d.y }])));
  const unplaced = dots.filter((d) => d.x === null);
  const place = (d: OfficeDot) => (d.seat ? t('seat', { seat: d.seat }) : d.zone ? d.zone.name || tz(d.zone.kind) : t('openArea'));

  return (
    <section data-testid="mini-map">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 className="heading">{t('title')}</h2>
        <span className={`num text-sm ${offline ? 'text-danger' : 'text-muted'}`}>{offline ? t('stale') : t('count', { count: dots.length })}</span>
      </div>
      <div className={`relative mx-auto ${plan.imageUrl ? 'w-fit' : 'w-full'}`}>
        {plan.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={plan.imageUrl} alt="" draggable={false} className="mini-frame block max-h-80 max-w-full" />
        ) : (
          <DrawnPlan plan={plan} busy={dots.flatMap((d) => d.seat ?? [])} />
        )}
        {onPlan.map((d) => (
          <button
            key={d.id}
            type="button"
            aria-label={[d.name, place(d), d.markedAt && t('marked', { time: d.markedAt })].filter(Boolean).join(', ')}
            aria-pressed={pickedId === d.id}
            onClick={() => pick(d.id)}
            style={{ left: `${d.x}%`, top: `${d.y}%` }}
            className="group absolute z-10 grid size-8 -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center rounded-full transition-[left,top] duration-[3000ms] ease-linear hover:z-30 focus:z-20 motion-reduce:transition-none"
          >
            <span
              aria-hidden
              style={{ background: COLORS[d.id % COLORS.length] }}
              className={`mini-dot ${d.live ? '' : 'border-dashed'} ${pickedId === d.id ? 'mini-dot-picked' : ''}`}
            >
              {d.name.charAt(0)}
            </span>
            <span
              aria-hidden
              className={`pointer-events-none invisible absolute w-max max-w-56 rounded-[.9rem] bg-surface px-4 py-3 text-left text-sm shadow-xl group-hover:visible group-focus:visible ${
                d.y < 40 ? 'top-full' : 'bottom-full'
              } ${d.x < 35 ? 'left-0' : d.x > 65 ? 'right-0' : 'left-1/2 -translate-x-1/2'}`}
            >
              <span className="block text-base font-medium">{d.name}</span>
              <span className="block text-muted">{place(d)}</span>
              {d.markedAt && <span className="num block text-muted">{t('marked', { time: d.markedAt })}</span>}
              {!d.live && <span className="block text-muted">{t('noSignal')}</span>}
            </span>
          </button>
        ))}
      </div>
      {unplaced.length > 0 && <p className="mt-2 text-sm text-muted">{t('unplaced', { names: unplaced.map((d) => d.name).join(', ') })}</p>}
    </section>
  );
}

const W = PLAN_ASPECT * 100; // the drawing is W by 100 units, so a desk keeps its shape

// No picture uploaded: the rooms, walls and floor colours of the big model, seen from above. A desk in use is lit.
function DrawnPlan({ plan, busy }: { plan: Plan; busy: string[] }) {
  const tz = useTranslations('zoneKind');
  const rooms = roomsOf(plan.zones);
  const sx = (x: number) => x * PLAN_ASPECT;
  return (
    <div aria-hidden style={{ aspectRatio: PLAN_ASPECT }} className="mini-frame relative w-full overflow-hidden">
      <svg viewBox={`0 0 ${W} 100`} className="absolute inset-0 size-full">
        <defs>
          <radialGradient id="mini-glow">
            <stop offset="0" stopColor="var(--glow)" stopOpacity=".85" />
            <stop offset="1" stopColor="var(--glow)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect className="floor" width={W} height={100} />
        {rooms.map((r) => (
          <rect key={r.zone.id} className={`room room-${r.zone.kind}`} x={sx(r.x0)} y={r.y0} width={sx(r.x1 - r.x0)} height={r.y1 - r.y0} />
        ))}
        {roomWalls(plan.zones).map((w, i) => (
          <rect key={i} className="mini-wall" x={sx(w.x)} y={w.y} width={Math.max(sx(w.w), 0.7)} height={Math.max(w.h, 0.7)} />
        ))}
        {plan.seats.map((s) => (
          <g key={s.id} transform={`translate(${sx(s.x)} ${s.y})`}>
            <circle r={13} fill="url(#mini-glow)" className={`glow ${busy.includes(s.label) ? '' : 'glow-off'}`} />
            <circle cy={4.6} r={2.2} className="mini-chair" />
            <rect x={-6.5} y={-3.5} width={13} height={6.5} rx={1} className="mini-desk" />
            <rect x={-2.4} y={-2.4} width={4.8} height={1.2} rx={0.5} className="mini-screen" />
          </g>
        ))}
      </svg>
      {rooms.map((r) => (
        <span
          key={r.zone.id}
          style={{ left: `${r.x0}%`, top: `${r.y0}%`, width: `${r.x1 - r.x0}%`, height: `${r.y1 - r.y0}%` }}
          className="absolute overflow-hidden py-1.5 pl-1.5 text-[0.65rem] font-medium leading-tight tracking-[-0.02em] text-text sm:max-lg:text-sm"
        >
          {r.zone.name || tz(r.zone.kind)}
        </span>
      ))}
    </div>
  );
}
