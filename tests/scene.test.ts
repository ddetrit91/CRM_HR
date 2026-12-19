import { describe, expect, it } from 'vitest';
import { generateRandomPlan } from '@/lib/plan-layout';
import { deskRect, findPath, seededRng } from '@/lib/sim-movement';
import { roomAt, roomsOf, roomWalls } from '@/lib/rooms';
import { slotFor } from '@/lib/iso';
import { dayLine } from '@/lib/timeline';

describe('rooms', () => {
  const left = { kind: 'meeting' as const, x: 2, y: 2, w: 30, h: 27 };
  const right = { kind: 'kitchen' as const, x: 33, y: 2, w: 30, h: 27 };

  it('touch the outer walls and share one wall with a close neighbour', () => {
    const [a, b] = roomsOf([left, right]);
    expect([a.x0, a.y0]).toEqual([0, 0]);
    expect(a.x1).toBe(b.x0);
  });

  it('knows which room a point is in', () => {
    expect(roomAt([left, right], { x: 40, y: 10 })?.kind).toBe('kitchen');
    expect(roomAt([left, right], { x: 40, y: 60 })).toBeNull();
  });

  for (const seed of [1, 2, 3, 4, 5, 6]) {
    it(`seed ${seed}: every room can be entered through its doorway`, () => {
      const plan = generateRandomPlan(seededRng(seed));
      const walls = roomWalls(plan.zones);
      const solid = [...plan.seats.slice(1).map(deskRect), ...walls];
      const hit = (x: number, y: number) => walls.some((r) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h);
      for (const z of plan.zones) {
        const target = { x: z.x + z.w / 2, y: z.y + z.h * (z.y > 50 ? 0.25 : 0.75) };
        const path = findPath(plan.seats[0], target, solid);
        let from = { x: plan.seats[0].x, y: plan.seats[0].y };
        for (const to of path) {
          for (let k = 0; k <= 40; k++) expect(hit(from.x + ((to.x - from.x) * k) / 40, from.y + ((to.y - from.y) * k) / 40)).toBe(false);
          from = to;
        }
        expect(from).toEqual(target);
      }
    });
  }
});

describe('drawing order', () => {
  it('puts a person after everything behind them', () => {
    expect(slotFor([1, 2, 3, 4], 2.5)).toBe(2);
    expect(slotFor([1, 2, 3, 4], 0)).toBe(0);
    expect(slotFor([1, 2, 3, 4], 9)).toBe(4);
  });
});

describe('the day as a line (Tashkent time)', () => {
  const at = (hhmm: string) => new Date(`2026-12-15T${hhmm}:00+05:00`).toISOString();
  const absence = (reason: 'lunch' | 'personal', from: string, to: string | null) =>
    ({ reason, from: at(from), to: to && at(to), requestTitle: null });
  const day = { date: '2026-12-15', cameAt: at('08:55'), leftAt: null, closed: null, absences: [] as never[] };

  it('open day ends now', () => {
    const line = dayLine(day, new Date(at('11:00')));
    expect(line.now).toBe(660);
    expect(line.segments).toEqual([{ kind: 'in', from: 535, to: 660, reason: null }]);
    expect([line.from, line.to]).toEqual([480, 1080]);
  });

  it('lunch splits the day, the evening stretches the scale', () => {
    const line = dayLine(
      { ...day, leftAt: at('19:20'), closed: 'end_of_day', absences: [absence('lunch', '13:00', '14:00')] as never[] },
      new Date(at('20:00')),
    );
    expect(line.segments.map((s) => [s.kind, s.from, s.to])).toEqual([['in', 535, 780], ['out', 780, 840], ['in', 840, 1160]]);
    expect([line.end, line.now, line.to]).toEqual([1160, null, 1200]);
  });

  it('a day nobody closed shows only what is known', () => {
    const line = dayLine(
      { ...day, closed: 'forgotten', absences: [absence('personal', '15:00', null)] as never[] },
      new Date('2026-12-16T09:00:00+05:00'),
    );
    expect(line.end).toBeNull();
    expect(line.segments).toEqual([{ kind: 'in', from: 535, to: 900, reason: null }]);
  });
});
