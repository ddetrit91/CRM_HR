'use client';

import { useRef, useState } from 'react';
import { usePolling } from './usePolling';
import type { LivePosition } from '@/lib/positions';

export type LiveMove = LivePosition & { moving: boolean; faceLeft: boolean };

export function useLivePositions(intervalMs = 3000): LiveMove[] {
  const [list, setList] = useState<LiveMove[]>([]);
  const before = useRef(new Map<number, { x: number; y: number; faceLeft: boolean }>());
  usePolling<{ positions: LivePosition[] }>(
    '/api/positions',
    (data) => {
      if (!data) return setList([]); // signed out: nobody's place may stay on screen
      // moving = changed place since the last report; it keeps facing the way it walked last
      const moves = data.positions.map((p) => {
        const x = p.kind === 'plan' ? p.x! : p.lon!;
        const y = p.kind === 'plan' ? p.y! : p.lat!;
        const eps = p.kind === 'plan' ? 0.05 : 0.00005;
        const prev = before.current.get(p.employeeId);
        const dx = prev ? x - prev.x : 0;
        const moving = prev !== undefined && Math.abs(dx) + Math.abs(y - prev.y) > eps;
        const faceLeft = Math.abs(dx) > eps ? dx < 0 : (prev?.faceLeft ?? false);
        before.current.set(p.employeeId, { x, y, faceLeft });
        return { ...p, moving, faceLeft };
      });
      const present = new Set(data.positions.map((p) => p.employeeId));
      for (const id of before.current.keys()) if (!present.has(id)) before.current.delete(id);
      setList(moves);
    },
    intervalMs,
  );
  return list;
}
