'use client';

import { useEffect, useId, useMemo, useRef, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { FLOOR_D, FLOOR_W, UNIT, WALL_H, iso, points, toMetres, viewBox, type P3 } from '@/lib/iso';
import { roomAt, roomsOf, roomWalls, type Room } from '@/lib/rooms';
import type { ZoneKind } from '@/lib/plan-layout';
import type { Status } from '@/lib/employees';
import { desk, furnish, wall, type Piece } from './scene-furniture';
import { personBody } from './person-figure';
import { useWalkers, type Walker } from './useWalkers';

export type SceneZone = { kind: ZoneKind; name: string; x: number; y: number; w: number; h: number };
export type SceneSeat = { label: string; pc: string; x: number; y: number; occupant: { id: number; fullName: string; position: string; status: Status; female: boolean } | null };

type Props = {
  seats: SceneSeat[];
  zones: SceneZone[];
  walkers?: Walker[];
  meId?: number;
  pickedId?: number | null;
  onPick?: (id: number) => void;
  names?: boolean; // the sign-in page shows the office without anybody's name
  label: string;
};

const VIEW = viewBox();
const NOBODY: Walker[] = [];
// the piece of floor that belongs to one desk
const patch = (x: number, y: number): P3[] => [[x - 0.95, y - 0.62, 0], [x + 0.95, y - 0.62, 0], [x + 0.95, y + 0.88, 0], [x - 0.95, y + 0.88, 0]];
const first = (name: string) => name.split(' ')[0];
const poly = (cls: string, list: P3[], key?: string | number) => <polygon key={key} className={cls} points={points(list)} />;
// Text painted on a surface that runs along the back wall.
const along = ([a, b]: [number, number]) => `matrix(.866 .5 0 1 ${a.toFixed(1)} ${b.toFixed(1)})`;

// The office as a lit model: a lamp and warm light wherever somebody is. Drawn from the same plan data as the editor.
export default function OfficeScene({ seats, zones, walkers = NOBODY, meId, pickedId = null, onPick, names = true, label }: Props) {
  const t = useTranslations('office');
  const tz = useTranslations('zoneKind');
  const ts = useTranslations('status');
  const glow = useId();
  const scroller = useRef<HTMLDivElement>(null);
  const walking = useMemo(() => new Set(walkers.map((w) => w.employeeId)), [walkers]);
  const walkingKey = [...walking].sort().join();

  // on a phone the model is wider than the screen: start in the middle of it
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, []);

  const rooms = useMemo(() => roomsOf(zones), [zones]);
  const floor = useMemo(() => <Floor rooms={rooms} />, [rooms]);

  const pieces = useMemo(() => {
    const list: Piece[] = roomWalls(zones).flatMap((w) => {
      const a = toMetres({ x: w.x, y: w.y }), b = toMetres({ x: w.x + w.w, y: w.y + w.h });
      return wall(a.x, a.y, b.x - a.x, b.y - a.y);
    });
    for (const r of rooms) {
      const a = toMetres({ x: r.x0, y: r.y0 }), b = toMetres({ x: r.x1, y: r.y1 });
      list.push(...furnish(r.zone.kind, a.x, a.y, b.x - a.x, b.y - a.y, r.y1 >= 100 && r.y0 > 0));
    }
    for (const s of seats) {
      const { x, y } = toMetres(s);
      const o = s.occupant;
      list.push(...desk(x, y, !!o, o?.status === 'in'));
      if (o?.status === 'in' && !walking.has(o.id)) list.push(seated(o, x, y, `${o.fullName}, ${o.position}`, names));
    }
    return list.sort((a, b) => a.depth - b.depth);
    // walkingKey stands for the set of people on their feet
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zones, rooms, seats, walkingKey, names]);

  const solid = useMemo(() => pieces.map((p, i) => <g key={`p${i}`}>{p.node}</g>), [pieces]);
  const depths = useMemo(() => pieces.map((p) => p.depth), [pieces]);
  const { slots, bodyRef, tagRef } = useWalkers(walkers, depths);

  // walking people take their place between the pieces of furniture
  const layers: ReactNode[] = [];
  const onFeet = [...walkers].sort((a, b) => (slots[a.employeeId] ?? 0) - (slots[b.employeeId] ?? 0));
  let next = 0;
  for (const w of onFeet) {
    const slot = slots[w.employeeId] ?? solid.length;
    layers.push(...solid.slice(next, slot));
    next = Math.max(next, slot);
    layers.push(
      <g key={`w${w.employeeId}`} ref={bodyRef(w.employeeId)} className="is-walking">
        <title>{w.name}</title>
        <ellipse cx={0} cy={0} rx={14} ry={6} className="iso-shadow" />
        <g transform="translate(-19.2 -62.4) scale(1.6)" dangerouslySetInnerHTML={{ __html: personBody(w.employeeId, false, w.female) }} />
      </g>,
    );
  }
  layers.push(...solid.slice(next));

  const litRooms = new Set(walkers.map((w) => roomAt(zones, w)).filter(Boolean));

  return (
    <div ref={scroller} className="scene">
      <svg viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`} role="img" aria-label={label}>
        <defs>
          <radialGradient id={glow}>
            <stop offset="0" stopColor="var(--glow)" stopOpacity=".75" />
            <stop offset="1" stopColor="var(--glow)" stopOpacity="0" />
          </radialGradient>
        </defs>
        {floor}
        {rooms.map((r, i) => {
          const a = toMetres({ x: r.x0, y: r.y0 }), b = toMetres({ x: r.x1, y: r.y1 });
          const [cx, cy] = iso((a.x + b.x) / 2, (a.y + b.y) / 2);
          const size = Math.min(b.x - a.x, 3.4);
          return <ellipse key={i} className={`glow ${litRooms.has(r.zone) ? '' : 'glow-off'}`} cx={cx} cy={cy} rx={size * 0.62 * UNIT} ry={size * 0.34 * UNIT} fill={`url(#${glow})`} />;
        })}
        {seats.map((s, i) => {
          const { x, y } = toMetres(s);
          const [cx, cy] = iso(x, y + 0.1);
          const lit = s.occupant?.status === 'in';
          return (
            <g key={i}>
              {lit && <ellipse className="glow lamp-on" style={{ animationDelay: `${250 + i * 90}ms` }} cx={cx} cy={cy} rx={1.75 * UNIT} ry={0.95 * UNIT} fill={`url(#${glow})`} />}
              {s.occupant && s.occupant.id === pickedId && poly('iso-picked', patch(x, y))}
              {s.occupant && s.occupant.id === meId && poly('iso-mine', patch(x, y))}
            </g>
          );
        })}
        {layers}
        <g aria-hidden>
          {rooms.map((r, i) => <RoomName key={i} room={r} text={r.zone.name || tz(r.zone.kind)} />)}
          <text className="scene-room" textAnchor="middle" fontSize={17} transform={along(nearEdge(50))}>{t('door')}</text>
          {names && seats.map((s, i) => {
            if (!s.occupant || walking.has(s.occupant.id)) return null;
            const { x, y } = toMetres(s);
            const lit = s.occupant.status === 'in';
            const [a, b] = lit ? iso(x, y - 0.25, 1.28) : iso(x, y + 0.3, 1.0);
            const id = s.occupant.id;
            return <g key={i} className={onPick && 'pick'} onClick={onPick && (() => onPick(id))} transform={`translate(${a.toFixed(1)} ${b.toFixed(1)})`}><Tag text={first(s.occupant.fullName)} lit={lit} picked={id === pickedId} /><title>{`${s.occupant.fullName}, ${ts(s.occupant.status)}`}</title></g>;
          })}
          {walkers.map((w) => <g key={w.employeeId} ref={tagRef(w.employeeId)} className={onPick && 'pick'} onClick={onPick && (() => onPick(w.employeeId))}><Tag text={first(w.name)} lit picked={w.employeeId === pickedId} /></g>)}
        </g>
      </svg>
    </div>
  );
}

const nearEdge = (percent: number): [number, number] => {
  const [a, b] = iso((percent * FLOOR_W) / 100, FLOOR_D, -0.3);
  return [a, b + 25];
};

function seated(o: { id: number; female: boolean }, x: number, y: number, title: string, names: boolean): Piece {
  const [a, b] = iso(x, y - 0.25, 0.36);
  return {
    depth: x + y - 0.2,
    node: (
      <g transform={`translate(${a.toFixed(1)} ${b.toFixed(1)})`}>
        {names && <title>{title}</title>}
        <g transform="translate(-19.2 -41.6) scale(1.6)" dangerouslySetInnerHTML={{ __html: personBody(o.id, true, o.female) }} />
      </g>
    ),
  };
}

function Tag({ text, lit, picked }: { text: string; lit: boolean; picked: boolean }) {
  const w = text.length * 8.6 + 22;
  return (
    <g className={`tag ${lit ? 'tag-lit' : ''} ${picked ? 'tag-picked' : ''}`}>
      <rect x={-w / 2} y={-26} width={w} height={26} rx={13} />
      <text y={-8} textAnchor="middle" fontSize={14.5}>{text}</text>
    </g>
  );
}

function RoomName({ room, text }: { room: Room<SceneZone>; text: string }) {
  const mid = (room.x0 + room.x1) / 2;
  const width = ((room.x1 - room.x0) * FLOOR_W) / 100 * UNIT;
  const size = Math.min(17, (width * 0.92) / (text.length * 0.62));
  const place: [number, number] =
    room.y0 <= 0 ? (([a, b]) => [a, b - 9] as [number, number])(iso((mid * FLOOR_W) / 100, 0, WALL_H))
    : room.y1 >= 100 ? nearEdge(mid)
    : iso((mid * FLOOR_W) / 100, (room.y1 * FLOOR_D) / 100 - 0.12);
  return <text className="scene-room" textAnchor="middle" fontSize={size.toFixed(1)} transform={along(place)}>{text}</text>;
}

// The slab, the planks, the tinted rooms and the two outer walls with windows. Never changes while people move.
function Floor({ rooms }: { rooms: Room<SceneZone>[] }) {
  const W = FLOOR_W, D = FLOOR_D, H = WALL_H;
  return (
    <g aria-hidden>
      {poly('slab-l', [[0, D, -0.3], [W, D, -0.3], [W, D, 0], [0, D, 0]])}
      {poly('slab-r', [[W, 0, -0.3], [W, D, -0.3], [W, D, 0], [W, 0, 0]])}
      {poly('floor', [[0, 0, 0], [W, 0, 0], [W, D, 0], [0, D, 0]])}
      {Array.from({ length: 19 }, (_, i) => <polyline key={i} className="plank" points={points([[0, (i + 1) / 2, 0], [W, (i + 1) / 2, 0]])} />)}
      {rooms.map((r, i) => {
        const a = toMetres({ x: r.x0, y: r.y0 }), b = toMetres({ x: r.x1, y: r.y1 });
        return poly(`room room-${r.zone.kind}`, [[a.x, a.y, 0], [b.x, a.y, 0], [b.x, b.y, 0], [a.x, b.y, 0]], i);
      })}
      {poly('mat', [[W / 2 - 0.65, D - 0.75, 0], [W / 2 + 0.65, D - 0.75, 0], [W / 2 + 0.65, D - 0.1, 0], [W / 2 - 0.65, D - 0.1, 0]])}
      {poly('back', [[0, 0, 0], [W, 0, 0], [W, 0, H], [0, 0, H]])}
      {poly('side', [[0, 0, 0], [0, D, 0], [0, D, H], [0, 0, H]])}
      {Array.from({ length: 6 }, (_, i) => 0.5 + i * 2.38).map((x) => poly('window', [[x, 0, 0.8], [x + 1.7, 0, 0.8], [x + 1.7, 0, 2], [x, 0, 2]], x))}
      {[3.3, 4.85, 6.4].map((y) => poly('window', [[0, y, 0.8], [0, y + 1.1, 0.8], [0, y + 1.1, 2], [0, y, 2]], y))}
    </g>
  );
}
