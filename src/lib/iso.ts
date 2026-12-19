// Isometric projection of the office. Plan percents become metres on a 14.5 x 10 m floor,
// metres become SVG units. x runs along the back wall, y towards the viewer, z up.
export const FLOOR_W = 14.5;
export const FLOOR_D = 10;
export const WALL_H = 2.3;
export const UNIT = 58;
const C30 = Math.cos(Math.PI / 6);

export type P3 = [number, number, number];

export const toMetres = (p: { x: number; y: number }) => ({ x: (p.x * FLOOR_W) / 100, y: (p.y * FLOOR_D) / 100 });

export function iso(x: number, y: number, z = 0): [number, number] {
  return [(x - y) * C30 * UNIT, ((x + y) / 2 - z) * UNIT];
}

export const points = (list: P3[]) => list.map((p) => iso(...p).map((n) => n.toFixed(1)).join(',')).join(' ');

// What is further from the viewer is drawn first.
export const depthOf = (x: number, y: number) => x + y;

// How many of the sorted depths lie behind `depth`.
export function slotFor(depths: number[], depth: number): number {
  let lo = 0, hi = depths.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (depths[mid] < depth) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function viewBox(): { x: number; y: number; w: number; h: number } {
  const x = iso(0, FLOOR_D)[0] - 24;
  const y = -WALL_H * UNIT - 34;
  return { x, y, w: iso(FLOOR_W, 0)[0] + 34 - x, h: iso(FLOOR_W, FLOOR_D)[1] + 52 - y };
}
