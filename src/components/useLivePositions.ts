'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from './Toaster';
import type { LivePosition } from '@/lib/positions';

// Asks the server for the latest positions every few seconds (not while the tab is hidden).
export type LiveMove = LivePosition & { moving: boolean; faceLeft: boolean };

export function useLivePositions(intervalMs = 3000): LiveMove[] {
  const [list, setList] = useState<LiveMove[]>([]);
  const before = useRef(new Map<number, { x: number; y: number; faceLeft: boolean }>());
  useEffect(() => {
    let alive = true;
    let misses = 0;
    const load = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch('/api/positions', { cache: 'no-store' });
        if (!alive) return;
        if (res.status === 401 || res.status === 403) setList([]); // signed out: nobody's place may stay on screen
        if (!res.ok) throw new Error(`positions: ${res.status}`);
        if (misses >= 3) toast('online');
        misses = 0;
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
        const present = new Set(positions.map((p) => p.employeeId));
        for (const id of before.current.keys()) if (!present.has(id)) before.current.delete(id);
        setList(moves);
      } catch {
        if (alive && ++misses === 3) toast('offline');
        /* the server is restarting or failing: keep what we have and try again */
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
