// The browser's part of the mini-map: what a dot is and how to keep dots apart. No database here.
import type { ZoneKind } from './plan-layout';

export type OfficeDot = {
  id: number;
  name: string;
  // percent of the plan; null when there is neither a report nor a desk to put the person at
  x: number | null;
  y: number | null;
  live: boolean; // false: no fresh report, the dot stands at the person's own desk
  seat: string | null; // set when the person is at their own desk
  zone: { kind: ZoneKind; name: string } | null;
  markedAt: string | null; // HH:MM of the last mark: arrival or return
};

// People standing on one spot would hide each other: move the later ones a little to the side.
export function spread<T extends { x: number; y: number }>(dots: T[], dx = 5, dy = 7): T[] {
  const placed: T[] = [];
  for (const dot of dots) {
    const step = dot.x > 50 ? -dx : dx;
    let x = dot.x;
    while (x + step >= 0 && x + step <= 100 && placed.some((p) => Math.abs(p.x - x) < dx && Math.abs(p.y - dot.y) < dy)) x += step;
    placed.push({ ...dot, x });
  }
  return placed;
}
