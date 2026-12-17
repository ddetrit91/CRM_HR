import { describe, expect, it } from 'vitest';
import { generateRandomPlan } from '@/lib/plan-layout';
import {
  deskRect, enterOffice, findPath, geoDistance, geoTick, GEO_STEP, moveAlong, OFFICE_GEO, planTick, seededRng, sitDown, stepToward,
  type Pt, type PlanWorld, type Rect,
} from '@/lib/sim-movement';

const inside = (p: Pt, r: Rect) => p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h;

function world(seed: number, who = 0): PlanWorld {
  const plan = generateRandomPlan(seededRng(seed));
  const seats = plan.seats.map((s) => ({ x: s.x, y: s.y }));
  return { seat: seats[who], seats, zones: plan.zones.map((z) => ({ x: z.x, y: z.y, w: z.w, h: z.h })) };
}

describe('walking around the office', () => {
  it('moveAlong never goes past a corner and never more than the step', () => {
    const path = [{ x: 10, y: 0 }, { x: 10, y: 30 }];
    const a = moveAlong({ x: 0, y: 0 }, path, 25);
    expect(a.pos).toEqual({ x: 10, y: 0 });
    const b = moveAlong(a.pos, a.path, 25);
    expect(b.pos).toEqual({ x: 10, y: 25 });
    expect(moveAlong(b.pos, b.path, 25).pos).toEqual({ x: 10, y: 30 });
  });

  for (const seed of [1, 2, 3, 4, 5, 6]) {
    it(`seed ${seed}: paths from every desk to every room go around other desks`, () => {
      const w = world(seed);
      for (const [i, seat] of w.seats.entries()) {
        const mine = { ...w, seat };
        const others = w.seats.filter((_, j) => j !== i).map(deskRect);
        for (const z of w.zones) {
          const target = { x: z.x + z.w / 2, y: z.y + z.h * 0.7 };
          const path = findPath(seat, target, others);
          expect(path.at(-1)).toEqual(target);
          let from: Pt = seat;
          for (const corner of path) {
            for (let k = 0; k <= 20; k++) {
              const p = { x: from.x + ((corner.x - from.x) * k) / 20, y: from.y + ((corner.y - from.y) * k) / 20 };
              expect(others.some((r) => inside(p, r))).toBe(false);
            }
            from = corner;
          }
        }
        expect(mine.seat).toBe(seat);
      }
    });
  }

  it('over a long time a person stays on the plan, never inside a colleague\'s desk, and visits several rooms', () => {
    const w = world(7, 3);
    const rng = seededRng(99);
    const others = w.seats.filter((s) => s !== w.seat).map(deskRect);
    let state = sitDown(w);
    const stops = new Set<string>();
    for (let i = 0; i < 600; i++) {
      state = planTick(state, w, rng);
      expect(state.pos.x).toBeGreaterThanOrEqual(0);
      expect(state.pos.x).toBeLessThanOrEqual(100);
      expect(state.pos.y).toBeGreaterThanOrEqual(0);
      expect(state.pos.y).toBeLessThanOrEqual(100);
      expect(others.some((r) => inside(state.pos, r))).toBe(false);
      w.zones.forEach((z, k) => inside(state.pos, z) && stops.add(String(k)));
    }
    expect(stops.size).toBeGreaterThanOrEqual(3);
  });

  it('a person who comes in walks from the door to their desk', () => {
    const w = world(2, 1);
    let state = enterOffice(w);
    for (let i = 0; i < 40 && state.path.length; i++) state = planTick(state, w, seededRng(1));
    expect(state.pos).toEqual(w.seat);
  });
});

describe('driving around the city', () => {
  it('goes to the request address and stays there', () => {
    const goal = { lat: 41.2755, lon: 69.2035 };
    let state = { pos: OFFICE_GEO, target: null as typeof goal | null };
    for (let i = 0; i < 60; i++) state = geoTick(state, goal, seededRng(1));
    expect(state.pos).toEqual(goal);
  });

  it('each tick is at most one step', () => {
    const next = stepToward(OFFICE_GEO, { lat: 41.36, lon: 69.3 }, GEO_STEP);
    expect(geoDistance(OFFICE_GEO, next)).toBeLessThanOrEqual(GEO_STEP + 1e-9);
  });

  it('without an address it keeps wandering inside the city', () => {
    const rng = seededRng(5);
    let state = { pos: OFFICE_GEO, target: null as typeof OFFICE_GEO | null };
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) {
      state = geoTick(state, null, rng);
      expect(state.pos.lat).toBeGreaterThan(41.2);
      expect(state.pos.lat).toBeLessThan(41.4);
      expect(state.pos.lon).toBeGreaterThan(69.1);
      expect(state.pos.lon).toBeLessThan(69.4);
      seen.add(`${state.target!.lat.toFixed(3)},${state.target!.lon.toFixed(3)}`);
    }
    expect(seen.size).toBeGreaterThan(3);
  });
});
