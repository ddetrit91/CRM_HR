'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from './Toaster';

// Asks the server for fresh data every few seconds (not while the tab is hidden).
// Returns true after three misses in a row: what is on screen is old. onData(null) means "signed out": clear the screen.
export function usePolling<T>(url: string, onData: (data: T | null) => void, intervalMs = 3000): boolean {
  const [offline, setOffline] = useState(false);
  const handler = useRef(onData);
  useEffect(() => {
    handler.current = onData;
  });
  useEffect(() => {
    let alive = true;
    let busy = false;
    let misses = 0;
    const load = async () => {
      if (document.hidden || busy) return;
      busy = true;
      try {
        const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(10_000) });
        if (!alive) return;
        if (res.status === 401 || res.status === 403) handler.current(null);
        if (!res.ok) throw new Error(`${url}: ${res.status}`);
        const data = (await res.json()) as T;
        if (!alive) return;
        if (misses >= 3) toast('online');
        misses = 0;
        setOffline(false);
        handler.current(data);
      } catch {
        /* the server is restarting or failing: keep what we have and try again */
        if (alive && ++misses === 3) {
          toast('offline');
          setOffline(true);
        }
      } finally {
        busy = false;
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
  }, [url, intervalMs]);
  return offline;
}
