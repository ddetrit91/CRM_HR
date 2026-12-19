import type { ReactNode } from 'react';
import { depthOf, iso, points, UNIT, type P3 } from '@/lib/iso';
import type { ZoneKind } from '@/lib/plan-layout';

// Solid things of the isometric office. Every piece has a depth, so the scene can draw far ones first
// and put a walking person between them. Colours are materials (classes m-*, see globals.css).
export type Piece = { depth: number; node: ReactNode };
export type Material = 'wood' | 'white' | 'metal' | 'dark' | 'off' | 'green' | 'wall' | 'cloth' | 'lamp' | 'screen';

const face = (cls: string, list: P3[]) => <polygon className={cls} points={points(list)} />;

export function box(x: number, y: number, z: number, w: number, d: number, h: number, m: Material, extra = ''): Piece {
  const t = z + h;
  return {
    depth: depthOf(x + w / 2, y + d / 2) + z * 0.02,
    node: (
      <g className={`m-${m} ${extra}`}>
        {face('iso-l', [[x, y + d, z], [x + w, y + d, z], [x + w, y + d, t], [x, y + d, t]])}
        {face('iso-r', [[x + w, y, z], [x + w, y + d, z], [x + w, y + d, t], [x + w, y, t]])}
        {face('iso-t', [[x, y, t], [x + w, y, t], [x + w, y + d, t], [x, y + d, t]])}
      </g>
    ),
  };
}

export function tube(x: number, y: number, z: number, r: number, h: number, m: Material): Piece {
  const [cx, cy] = iso(x, y, z);
  const rx = r * UNIT * 1.22, ry = rx / 2, H = h * UNIT;
  return {
    depth: depthOf(x, y) + z * 0.02,
    node: (
      <g className={`m-${m}`}>
        <path className="iso-l" d={`M${cx - rx} ${cy - H}v${H}a${rx} ${ry} 0 0 0 ${2 * rx} 0v${-H}z`} />
        <ellipse className="iso-t" cx={cx} cy={cy - H} rx={rx} ry={ry} />
      </g>
    ),
  };
}

// A low glass wall, cut into short pieces so people pass in front of or behind each of them.
export function wall(x: number, y: number, w: number, d: number): Piece[] {
  const n = Math.max(1, Math.round(Math.max(w, d) * 2));
  return Array.from({ length: n }, (_, i) =>
    w > d ? box(x + (w * i) / n, y, 0, w / n, d, 0.9, 'wall', 'iso-glass') : box(x, y + (d * i) / n, 0, w, d / n, 0.9, 'wall', 'iso-glass'),
  );
}

const spread = (n: number, from: number, to: number) => Array.from({ length: n }, (_, i) => from + ((to - from) * (i + 0.5)) / n);
const chair = (x: number, y: number): Piece => tube(x, y, 0, 0.19, 0.38, 'metal');

// A chair at a long table. A long box is sorted by its centre, which is wrong for a chair beside its far end:
// the chair is behind or in front of the whole table by its side, not by its x. So the depth is fixed against the table.
// `toward` is the side of the table (+1: larger y) and the back of the chair stands on the opposite side.
function seat(x: number, y: number, table: Piece, toward: 1 | -1): Piece[] {
  const depth = table.depth + (toward === 1 ? -0.45 : 0.45);
  const base = tube(x, y, 0, 0.19, 0.38, 'metal');
  const back = box(x - 0.17, y - toward * 0.2 - 0.025, 0.38, 0.34, 0.05, 0.42, 'metal');
  return [{ ...base, depth }, { ...back, depth: depth + (toward === 1 ? 0.01 : 0.02) }];
}
const plant = (x: number, y: number): Piece[] => [tube(x, y, 0, 0.17, 0.3, 'white'), tube(x, y, 0.3, 0.26, 0.5, 'green')];

// Furniture of a room given in metres. It stands along the outer wall and leaves the side of the open office free.
// `front` rooms lie along the near wall: their furniture is mirrored and kept low, so it hides nobody.
export function furnish(kind: ZoneKind, x: number, y: number, w: number, d: number, front: boolean): Piece[] {
  if (w < 1.6 || d < 1.4) return [];
  const at = (offset: number, depth = 0) => (front ? y + d - offset - depth : y + offset);
  const mid = x + w / 2;
  switch (kind) {
    case 'meeting': {
      const len = Math.min(w - 1.2, 3), from = mid - len / 2;
      const seats = spread(Math.max(1, Math.floor(len / 0.8)), from, from + len);
      const table = box(from, at(0.65, 0.8), 0, len, 0.8, 0.6, 'wood');
      const side = front ? -1 : 1; // the chair row nearer the wall has the table towards the viewer
      return [
        ...seats.flatMap((sx) => [...seat(sx, at(0.45), table, side), ...seat(sx, at(1.65), table, -side as 1 | -1)]),
        table,
        ...(front ? [] : [box(mid - 0.75, y + 0.05, 0.95, 1.5, 0.06, 0.8, 'dark')]),
      ];
    }
    case 'reception':
      return [
        box(x + 0.45, at(0.95, 0.5), 0, w * 0.5, 0.5, 0.82, 'wood'),
        chair(x + 0.45 + w * 0.25, at(0.6)),
        box(x + w - 0.75, at(0.3, 1.1), 0, 0.5, 1.1, 0.38, 'cloth'),
        ...plant(x + 0.32, at(0.35)),
      ];
    case 'kitchen':
      return [
        box(x + 0.2, at(0.12, 0.5), 0, w - 0.95, 0.5, 0.74, 'white'),
        box(x + w - 0.7, at(0.12, 0.5), 0, 0.5, 0.5, front ? 0.9 : 1.35, 'metal'),
        tube(mid, at(1.45), 0, 0.4, 0.6, 'white'),
        chair(mid - 0.7, at(1.45)),
        chair(mid + 0.7, at(1.4)),
      ];
    case 'director': {
      const len = Math.min(1.7, w - 1);
      return [
        box(x + 0.2, at(0.1, 0.3), 0, w - 0.4, 0.3, front ? 0.8 : 1.5, 'wood'),
        chair(mid, at(0.75)),
        box(mid - len / 2, at(1.05, 0.65), 0, len, 0.65, 0.6, 'wood'),
        box(mid - 0.2, at(1.2, 0.3), 0.6, 0.45, 0.3, 0.05, 'dark'),
        ...plant(x + w - 0.32, at(1.5)),
      ];
    }
    case 'lounge':
      return [
        box(x + 0.35, at(0.15, 0.2), 0, w - 1.1, 0.2, 0.72, 'cloth'),
        box(x + 0.35, at(0.35, 0.5), 0, w - 1.1, 0.5, 0.38, 'cloth'),
        tube(mid - 0.2, at(1.4), 0, 0.34, 0.32, 'wood'),
        ...plant(x + w - 0.35, at(0.4)),
      ];
    case 'restroom':
      return spread(Math.max(1, Math.floor((w - 0.3) / 0.85)), x + 0.15, x + w - 0.15).map((cx) =>
        box(cx - 0.33, at(0.15, 0.7), 0, 0.66, 0.7, front ? 0.85 : 1.1, 'white'),
      );
    case 'server':
      return spread(Math.max(1, Math.floor((w - 0.3) / 0.95)), x + 0.15, x + w - 0.15).flatMap((cx, i) => {
        const rack = box(cx - 0.32, at(0.15, 0.8), 0, 0.64, 0.8, front ? 1.05 : 1.4, 'dark');
        const [lx, ly] = iso(cx - 0.2, at(0.15, 0.8) + 0.8, 0.8);
        const lights = [0, 1, 2].map((j) => (
          <circle key={j} className={`led ${(i + j) % 3 === 0 ? 'led-warm' : ''}`} style={{ animationDelay: `${(i * 3 + j) * 0.37}s` }} cx={lx + j * 9} cy={ly + j * 5} r={2.3} />
        ));
        return [rack, { depth: rack.depth + 0.01, node: <g>{lights}</g> }];
      });
    case 'storage':
      return [0.15, 0.8].map((o) => box(x + 0.25, at(o, 0.35), 0, w - 0.5, 0.35, front ? 0.8 : 1.2, 'metal'));
    case 'print':
      return [box(x + 0.25, at(0.2, 0.65), 0, 0.8, 0.65, 0.75, 'white'), box(x + 0.35, at(0.3, 0.45), 0.75, 0.6, 0.45, 0.12, 'dark'), box(x + w - 0.75, at(0.2, 0.5), 0, 0.5, 0.5, 0.9, 'metal')];
    case 'phone':
      return [box(mid - 0.5, at(0.2, 0.4), 0, 1, 0.4, 0.6, 'wood'), box(mid - 0.12, at(0.3, 0.2), 0.6, 0.24, 0.2, 0.12, 'dark'), chair(mid, at(1))];
  }
}

// A workstation: the chair behind the desk, a laptop and a lamp that is lit while its owner is in the office.
export function desk(cx: number, cy: number, owned: boolean, lit: boolean): Piece[] {
  return [
    tube(cx, cy - 0.25, 0, 0.2, 0.38, owned ? 'metal' : 'off'),
    box(cx - 0.75, cy + 0.05, 0, 1.5, 0.66, 0.6, owned ? 'wood' : 'off'),
    ...(owned
      ? [
          box(cx - 0.18, cy + 0.14, 0.6, 0.42, 0.26, 0.03, 'dark'),
          box(cx - 0.18, cy + 0.4, 0.6, 0.42, 0.04, 0.24, lit ? 'metal' : 'dark'),
          tube(cx - 0.6, cy + 0.22, 0.6, 0.03, 0.26, 'dark'),
          tube(cx - 0.6, cy + 0.22, 0.84, 0.12, 0.16, lit ? 'lamp' : 'dark'),
        ]
      : []),
  ].map((p, i) => ({ ...p, depth: depthOf(cx, cy) + (i === 0 ? -0.3 : 0.3 + i * 0.01) }));
}
