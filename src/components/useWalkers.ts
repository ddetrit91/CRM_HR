'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { depthOf, iso, slotFor, toMetres } from '@/lib/iso';

export type Walker = { employeeId: number; name: string; female: boolean; x: number; y: number };
type Pt = { x: number; y: number };
type Leg = { from: Pt; to: Pt; since: number };

const TRAVEL_MS = 3100; // a little longer than the time between reports, so people do not stop and start

// Moves people smoothly between reports. Their places on the screen are set directly on the SVG nodes;
// React draws again only when someone passes a piece of furniture and the drawing order changes.
export function useWalkers(walkers: Walker[], depths: number[]) {
  const legs = useRef(new Map<number, Leg>());
  const bodies = useRef(new Map<number, SVGGElement>());
  const tags = useRef(new Map<number, SVGGElement>());
  const [slots, setSlots] = useState<Record<number, number>>({});
  const frame = useRef(0);

  const place = useCallback(
    (now: number): boolean => {
      let moving = false;
      const next: Record<number, number> = {};
      for (const [id, leg] of legs.current) {
        const t = Math.min(1, (now - leg.since) / TRAVEL_MS);
        if (t < 1) moving = true;
        const p = { x: leg.from.x + (leg.to.x - leg.from.x) * t, y: leg.from.y + (leg.to.y - leg.from.y) * t };
        const [sx, sy] = iso(p.x, p.y);
        const left = leg.to.x - leg.from.x - (leg.to.y - leg.from.y) < 0;
        bodies.current.get(id)?.setAttribute('transform', `translate(${sx.toFixed(1)} ${sy.toFixed(1)})${left ? ' scale(-1 1)' : ''}`);
        tags.current.get(id)?.setAttribute('transform', `translate(${sx.toFixed(1)} ${(sy - 68).toFixed(1)})`);
        next[id] = slotFor(depths, depthOf(p.x, p.y) + 0.1);
      }
      setSlots((old) => {
        const keys = Object.keys(next);
        return keys.length === Object.keys(old).length && keys.every((k) => old[+k] === next[+k]) ? old : next;
      });
      return moving;
    },
    [depths],
  );

  useEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const now = performance.now();
    const seen = new Set<number>();
    for (const w of walkers) {
      const to = toMetres(w);
      const leg = legs.current.get(w.employeeId);
      seen.add(w.employeeId);
      if (!leg || calm) legs.current.set(w.employeeId, { from: to, to, since: now - TRAVEL_MS });
      else if (Math.abs(leg.to.x - to.x) + Math.abs(leg.to.y - to.y) > 0.01) {
        const t = Math.min(1, (now - leg.since) / TRAVEL_MS);
        const from = { x: leg.from.x + (leg.to.x - leg.from.x) * t, y: leg.from.y + (leg.to.y - leg.from.y) * t };
        legs.current.set(w.employeeId, { from, to, since: now });
      }
    }
    for (const id of legs.current.keys()) if (!seen.has(id)) legs.current.delete(id);

    cancelAnimationFrame(frame.current);
    const step = (at: number) => {
      if (place(at)) frame.current = requestAnimationFrame(step);
    };
    step(now);
    return () => cancelAnimationFrame(frame.current);
  }, [walkers, place]);

  const keep = (map: typeof bodies) => (id: number) => (node: SVGGElement | null) => {
    if (node) map.current.set(id, node);
    else map.current.delete(id);
  };
  return { slots, bodyRef: keep(bodies), tagRef: keep(tags) };
}
