import { describe, expect, it } from 'vitest';
import { generateRandomPlan, parseLayout, PLAN_ASPECT, SEAT_H, SEAT_W, ZONE_KINDS } from '@/lib/plan-layout';

function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('random plan', () => {
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 42, 99, 123, 777, 2026, 31337]) {
    it(`seed ${seed}: 11 seats in 2 even rows, 6-9 rooms, everything inside and apart`, () => {
      const plan = generateRandomPlan(mulberry32(seed));
      expect(plan.seats).toHaveLength(11);
      expect(plan.zones.length).toBeGreaterThanOrEqual(6);
      expect(plan.zones.length).toBeLessThanOrEqual(9);
      const kinds = plan.zones.map((z) => z.kind);
      for (const k of ['reception', 'kitchen', 'meeting', 'restroom']) expect(kinds).toContain(k);
      expect(new Set(kinds).size).toBe(kinds.length);
      // rooms never overlap each other
      for (const [i, a] of plan.zones.entries()) {
        for (const b of plan.zones.slice(i + 1)) {
          expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h).toBe(false);
        }
      }
      // the entrance passage in the middle of the bottom wall is free of rooms
      for (const z of plan.zones.filter((q) => q.y >= 30)) expect(z.x < 56 && z.x + z.w > 44).toBe(false);
      // desks sit in even rows: only 2 distinct y values, equal spacing inside a row
      const ys = [...new Set(plan.seats.map((s) => s.y))];
      expect(ys).toHaveLength(2);
      for (const y of ys) {
        const xs = plan.seats.filter((s) => s.y === y).map((s) => s.x).sort((p, q) => p - q);
        const steps = xs.slice(1).map((v, i) => Math.round((v - xs[i]) * 10) / 10);
        expect(new Set(steps).size).toBeLessThanOrEqual(2);
      }
      for (const z of plan.zones) {
        expect(z.x).toBeGreaterThanOrEqual(0);
        expect(z.x + z.w).toBeLessThanOrEqual(100);
        expect(z.y + z.h).toBeLessThanOrEqual(100);
        expect(ZONE_KINDS).toContain(z.kind);
      }
      for (const s of plan.seats) {
        expect(plan.zones.some((z) => s.x + SEAT_W / 2 > z.x && s.x - SEAT_W / 2 < z.x + z.w && s.y + SEAT_H / 2 > z.y && s.y - SEAT_H / 2 < z.y + z.h)).toBe(false);
      }
      for (const [i, a] of plan.seats.entries()) {
        for (const b of plan.seats.slice(i + 1)) expect(Math.hypot((a.x - b.x) * PLAN_ASPECT, a.y - b.y)).toBeGreaterThan(4);
      }
      expect(plan.seats.map((s) => s.label)).toEqual(Array.from({ length: 11 }, (_, i) => String(i + 1)));
      expect(plan.seats[0].pc).toBe('ПК-01');
      // the output must pass the same validation as manual edits
      expect(parseLayout(JSON.stringify(plan)).ok).toBe(true);
    });
  }
});

describe('layout validation', () => {
  const seat = { label: '1', pc: 'ПК-01', x: 10, y: 20, employeeId: null };
  const zone = { kind: 'kitchen', name: '', x: 10, y: 10, w: 20, h: 20 };
  const parse = (o: unknown) => parseLayout(JSON.stringify(o));

  it('accepts a valid layout and rounds positions', () => {
    const r = parse({ seats: [{ ...seat, x: 10.123456 }], zones: [zone] });
    expect(r.ok && r.value.seats[0].x).toBe(10.12);
  });
  it('rejects broken input', () => {
    expect(parseLayout('nope')).toEqual({ ok: false, error: 'layoutInvalid' });
    expect(parse({ seats: [] })).toEqual({ ok: false, error: 'layoutInvalid' });
  });
  it('rejects duplicates and bad values', () => {
    expect(parse({ seats: [seat, { ...seat, pc: 'ПК-02' }], zones: [] })).toEqual({ ok: false, error: 'seatLabelDuplicate' });
    expect(parse({ seats: [seat, { ...seat, label: '2' }], zones: [] })).toEqual({ ok: false, error: 'pcDuplicate' });
    expect(parse({ seats: [{ ...seat, employeeId: 3 }, { ...seat, label: '2', pc: '', employeeId: 3 }], zones: [] })).toEqual({ ok: false, error: 'employeeDuplicate' });
    expect(parse({ seats: [{ ...seat, label: ' ' }], zones: [] })).toEqual({ ok: false, error: 'seatLabelRequired' });
    expect(parse({ seats: [{ ...seat, pc: '<b>' }], zones: [] })).toEqual({ ok: false, error: 'pcInvalid' });
    expect(parse({ seats: [{ ...seat, x: 120 }], zones: [] })).toEqual({ ok: false, error: 'layoutInvalid' });
  });
  it('rejects zones that stick out or are unknown', () => {
    expect(parse({ seats: [], zones: [{ ...zone, x: 90 }] })).toEqual({ ok: false, error: 'zoneInvalid' });
    expect(parse({ seats: [], zones: [{ ...zone, kind: 'pool' }] })).toEqual({ ok: false, error: 'zoneInvalid' });
    expect(parse({ seats: [], zones: [{ ...zone, w: 0.5 }] })).toEqual({ ok: false, error: 'zoneInvalid' });
  });
});
