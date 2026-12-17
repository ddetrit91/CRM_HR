'use client';

import { useEffect, useRef, useState } from 'react';
import type { LivePosition } from '@/lib/positions';

// Asks the server for the latest positions every few seconds (not while the tab is hidden).
export type LiveMove = LivePosition & { moving: boolean; faceLeft: boolean };

export function useLivePositions(intervalMs = 3000): LiveMove[] {
  const [list, setList] = useState<LiveMove[]>([]);
  const before = useRef(new Map<number, { x: number; y: number; faceLeft: boolean }>());
  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch('/api/positions', { cache: 'no-store' });
        if (!res.ok || !alive) return;
        const positions: LivePosition[] = (await res.json()).positions;
        // moving = changed place since the last report; it keeps facing the way it walked last
        const moves = positions.map((p) => {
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
        setList(moves);
      } catch {
        /* the server is restarting: keep what we have and try again */
      }
    };
    load();
    const timer = setInterval(load, intervalMs);
    document.addEventListener('visibilitychange', load);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', load);
    };
  }, [intervalMs]);
  return list;
}

export function initials(name: string) {
  return name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
}
