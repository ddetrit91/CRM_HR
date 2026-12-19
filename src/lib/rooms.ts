// Rooms as the 3D scene and the simulation see them: zones pulled to the outer walls and to each other,
// and the partitions between them. Everything is in percent of the plan, like zones and seats.
import type { ZoneKind } from './plan-layout';

export type Rect = { x: number; y: number; w: number; h: number };
export type Room<T = unknown> = { x0: number; y0: number; x1: number; y1: number; zone: T };

const EDGE = 3; // a room this close to the outer wall touches it
const JOIN = 1.6; // rooms this close share one wall
const THICK = 0.5;
const STUB = 0.2; // the open side of a room keeps a short wall on each end, this part of its width

const overlaps = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0) > 1;

export function roomsOf<T extends Rect>(zones: T[]): Room<T>[] {
  const snap = (v: number) => (v <= EDGE ? 0 : v >= 100 - EDGE ? 100 : v);
  const rooms = zones.map((zone) => ({ x0: snap(zone.x), y0: snap(zone.y), x1: snap(zone.x + zone.w), y1: snap(zone.y + zone.h), zone }));
  for (const a of rooms) {
    for (const b of rooms) {
      if (a === b) continue;
      if (Math.abs(a.x1 - b.x0) <= JOIN && overlaps(a.y0, a.y1, b.y0, b.y1)) a.x1 = b.x0 = (a.x1 + b.x0) / 2;
      if (Math.abs(a.y1 - b.y0) <= JOIN && overlaps(a.x0, a.x1, b.x0, b.x1)) a.y1 = b.y0 = (a.y1 + b.y0) / 2;
    }
  }
  return rooms;
}

// Thin rectangles: side walls in full, and the side facing the open office with a wide doorway in the middle.
export function roomWalls(zones: Rect[]): Rect[] {
  const rooms = roomsOf(zones);
  const walls = new Map<string, Rect>();
  const add = (x: number, y: number, w: number, h: number) =>
    walls.set([x, y, w, h].map((n) => n.toFixed(1)).join('|'), { x, y, w, h });
  for (const r of rooms) {
    for (const x of [r.x0, r.x1]) if (x > 0 && x < 100) add(x - THICK / 2, r.y0, THICK, r.y1 - r.y0);
    for (const y of [r.y0, r.y1]) {
      if (y <= 0 || y >= 100) continue;
      const stub = (r.x1 - r.x0) * STUB;
      add(r.x0, y - THICK / 2, stub, THICK);
      add(r.x1 - stub, y - THICK / 2, stub, THICK);
    }
  }
  return [...walls.values()];
}

export function roomAt<T extends Rect & { kind: ZoneKind }>(zones: T[], p: { x: number; y: number }): T | null {
  return zones.find((z) => p.x >= z.x && p.x <= z.x + z.w && p.y >= z.y && p.y <= z.y + z.h) ?? null;
}
