import { describe, expect, it } from 'vitest';
import { DRAWING, type Shape } from '@/components/ZoneFurniture';
import { ZONE_KINDS } from '@/lib/plan-layout';

const box = (s: Shape) => (s.t === 'r' ? { x0: s.x, y0: s.y, x1: s.x + s.w, y1: s.y + s.h } : { x0: s.x - s.r, y0: s.y - s.r, x1: s.x + s.r, y1: s.y + s.r });

describe('room furniture drawings', () => {
  for (const kind of ZONE_KINDS) {
    it(`${kind}: every piece is inside the drawing and none touches another`, () => {
      const boxes = DRAWING[kind].map(box);
      for (const b of boxes) {
        expect(b.x0).toBeGreaterThanOrEqual(0);
        expect(b.y0).toBeGreaterThanOrEqual(0);
        expect(b.x1).toBeLessThanOrEqual(120);
        expect(b.y1).toBeLessThanOrEqual(60);
      }
      for (const [i, a] of boxes.entries()) {
        for (const b of boxes.slice(i + 1)) {
          const apart = a.x1 + 0.5 <= b.x0 || b.x1 + 0.5 <= a.x0 || a.y1 + 0.5 <= b.y0 || b.y1 + 0.5 <= a.y0;
          expect(apart).toBe(true);
        }
      }
    });
  }
});
