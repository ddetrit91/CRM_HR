'use client';

import type { ReactNode, Ref } from 'react';
import { useTranslations } from 'next-intl';
import ZoneFurniture from './ZoneFurniture';
import { DOOR_GAP, PLAN_ASPECT, ZONE_ICON, type ZoneKind } from '@/lib/plan-layout';

// Each kind of room gets its own tint, so the plan reads at a glance.
// Classes are written out in full so Tailwind can see them.
const TONE: Record<ZoneKind, { box: string; chip: string; ink: string }> = {
  kitchen: { box: 'border-warn/60 bg-warn/10', chip: 'bg-warn/20 text-warn', ink: 'text-warn' },
  meeting: { box: 'border-accent/60 bg-accent/10', chip: 'bg-accent/20 text-accent', ink: 'text-accent' },
  restroom: { box: 'border-off/70 bg-off/15', chip: 'bg-off/25 text-muted', ink: 'text-muted' },
  reception: { box: 'border-ok/60 bg-ok/10', chip: 'bg-ok/20 text-ok', ink: 'text-ok' },
  server: { box: 'border-danger/50 bg-danger/10', chip: 'bg-danger/20 text-danger', ink: 'text-danger' },
  lounge: { box: 'border-ok/50 bg-ok/10', chip: 'bg-ok/20 text-ok', ink: 'text-ok' },
  director: { box: 'border-accent/60 bg-accent/10', chip: 'bg-accent/20 text-accent', ink: 'text-accent' },
  print: { box: 'border-off/70 bg-off/15', chip: 'bg-off/25 text-muted', ink: 'text-muted' },
  storage: { box: 'border-off/70 bg-off/15', chip: 'bg-off/25 text-muted', ink: 'text-muted' },
  phone: { box: 'border-accent/50 bg-accent/10', chip: 'bg-accent/20 text-accent', ink: 'text-accent' },
};

// The plan area. Seats and zones inside use percentages of this box, so they
// stay in place at any size. With a picture the box takes the picture's shape;
// without one it is a drawn floor: walls, windows, a door and a dotted floor.
export default function PlanCanvas({
  imageUrl,
  overlayRef,
  children,
  label,
}: {
  imageUrl: string | null;
  overlayRef?: Ref<HTMLDivElement>;
  children: ReactNode;
  label: string;
}) {
  const t = useTranslations('office');
  return (
    <div className="card overflow-x-auto p-3" role="group" aria-label={label}>
      <div className={`relative min-w-[46rem] select-none ${imageUrl ? '' : 'rounded-lg border-[5px] border-muted/60'}`}>
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="" draggable={false} className="block h-auto w-full rounded-lg" />
        ) : (
          <>
            <div
              aria-hidden
              className="rounded-[0.25rem] bg-surface-2/50"
              style={{
                aspectRatio: PLAN_ASPECT,
                // parquet: planks with a faint seam, plus a soft light from the windows
                backgroundImage:
                  'linear-gradient(180deg, color-mix(in srgb, var(--accent) 7%, transparent), transparent 40%), repeating-linear-gradient(90deg, transparent 0 2.4rem, var(--border) 2.4rem calc(2.4rem + 1px))',
                boxShadow: 'inset 0 0 2.5rem color-mix(in srgb, var(--bg) 70%, transparent)',
              }}
            />
            {/* windows on the top wall */}
            {[18, 50, 82].map((left) => (
              <span
                key={left}
                aria-hidden
                style={{ left: `${left}%` }}
                className="absolute -top-[5px] h-[5px] w-[12%] -translate-x-1/2 rounded-full bg-accent/50"
              />
            ))}
            {/* door in the bottom wall */}
            <span aria-hidden style={{ width: `${DOOR_GAP - 2}%` }} className="absolute -bottom-[5px] left-1/2 h-[5px] -translate-x-1/2 bg-surface" />
            <span
              aria-hidden
              className="absolute -bottom-[1.55rem] left-1/2 -translate-x-1/2 text-[0.65rem] font-semibold uppercase tracking-wider text-muted"
            >
              ⇧ {t('door')}
            </span>
          </>
        )}
        <div ref={overlayRef} className="absolute inset-0 touch-none">
          {children}
        </div>
      </div>
      {!imageUrl && <div aria-hidden className="h-5" />}
    </div>
  );
}

export function ZoneBox({
  zone,
  selected = false,
  interactive = false,
}: {
  zone: { kind: ZoneKind; name: string; x: number; y: number; w: number; h: number };
  selected?: boolean;
  interactive?: boolean;
}) {
  const t = useTranslations('zoneKind');
  const tone = TONE[zone.kind];
  return (
    <div
      style={{ left: `${zone.x}%`, top: `${zone.y}%`, width: `${zone.w}%`, height: `${zone.h}%` }}
      className={`absolute flex flex-col items-center justify-start gap-1 overflow-hidden rounded-md border-2 px-1 pb-1 pt-2 text-center backdrop-blur-[1px] ${tone.box} ${
        selected ? 'ring-2 ring-accent ring-offset-1 ring-offset-bg' : ''
      } ${interactive ? 'cursor-move' : 'pointer-events-none'}`}
    >
      <ZoneFurniture kind={zone.kind} ink={tone.ink} />
      <span aria-hidden className={`relative hidden size-7 sm:grid place-items-center rounded-full text-sm leading-none ${tone.chip}`}>
        {ZONE_ICON[zone.kind]}
      </span>
      <span className="relative max-w-full break-words text-[0.65rem] font-semibold leading-tight text-text sm:text-xs">
        {zone.name || t(zone.kind)}
      </span>
    </div>
  );
}
