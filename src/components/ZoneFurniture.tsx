import type { ZoneKind } from '@/lib/plan-layout';

// Furniture drawn inside rooms, top-down, purely decorative.
// Each room is one small SVG drawing (viewBox 120 x 60) that keeps its proportions in any room size.
// Rule for every drawing: pieces are separate shapes with a gap between them, none inside another.

export type Shape =
  | { t: 'r'; x: number; y: number; w: number; h: number; rx?: number }
  | { t: 'c'; x: number; y: number; r: number };

const r = (x: number, y: number, w: number, h: number, rx = 2): Shape => ({ t: 'r', x, y, w, h, rx });
const c = (x: number, y: number, rad: number): Shape => ({ t: 'c', x, y, r: rad });

// chairs along a table: circles every `step` starting at x0
const chairs = (xs: number[], y: number, rad = 4.5): Shape[] => xs.map((x) => c(x, y, rad));

export const DRAWING: Record<ZoneKind, Shape[]> = {
  // long table, chairs on both long sides and at both ends
  meeting: [
    r(25, 20, 70, 20, 10),
    ...chairs([38, 52, 68, 82], 10),
    ...chairs([38, 52, 68, 82], 50),
    c(14, 30, 4.5),
    c(106, 30, 4.5),
  ],
  // worktop in three parts, fridge, round table with four chairs
  kitchen: [
    r(4, 4, 26, 12),
    r(34, 4, 24, 12),
    r(62, 4, 54, 12),
    r(6, 26, 18, 24),
    c(88, 38, 9),
    c(88, 24, 3.5),
    c(88, 52, 3.5),
    c(74, 38, 3.5),
    c(102, 38, 3.5),
  ],
  // reception desk with the administrator's chair, two sofas for visitors, plants
  reception: [r(30, 8, 60, 16, 6), c(60, 35, 5), r(14, 46, 34, 10, 4), r(72, 46, 34, 10, 4), c(8, 12, 4), c(112, 12, 4)],
  // three cabins and three washbasins
  restroom: [r(8, 6, 30, 34), r(46, 6, 28, 34), r(82, 6, 30, 34), c(23, 50, 4), c(60, 50, 4), c(97, 50, 4)],
  // four server racks
  server: [r(8, 8, 20, 44), r(36, 8, 20, 44), r(64, 8, 20, 44), r(92, 8, 20, 44)],
  // sofa, coffee table, two armchairs, two plants
  lounge: [r(20, 6, 80, 16, 6), r(46, 32, 28, 14, 7), r(6, 30, 18, 16, 5), r(96, 30, 18, 16, 5), c(10, 10, 4), c(110, 10, 4)],
  // bookshelf, desk, chair, two guest chairs
  director: [r(10, 4, 100, 8), r(35, 22, 50, 16, 3), c(60, 49, 5), c(22, 30, 4), c(98, 30, 4)],
  // two printers
  print: [r(20, 14, 40, 24, 3), r(68, 20, 32, 18, 3)],
  // three shelving units
  storage: [r(6, 6, 108, 10), r(6, 25, 108, 10), r(6, 44, 108, 10)],
  // phone booth: chair and a small table, two plants
  phone: [c(60, 14, 6), r(38, 30, 44, 14, 3), c(22, 40, 4), c(98, 40, 4)],
};

export default function ZoneFurniture({ kind, ink }: { kind: ZoneKind; ink: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 120 60"
      preserveAspectRatio="xMidYMid meet"
      className={`pointer-events-none absolute inset-x-[6%] bottom-[6%] top-[46%] h-[48%] w-[88%] ${ink}`}
      fill="currentColor"
      fillOpacity={0.18}
      stroke="currentColor"
      strokeOpacity={0.6}
      strokeWidth={1.2}
    >
      {DRAWING[kind].map((s, i) =>
        s.t === 'r' ? (
          <rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.rx} vectorEffect="non-scaling-stroke" />
        ) : (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} vectorEffect="non-scaling-stroke" />
        ),
      )}
    </svg>
  );
}
