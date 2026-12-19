'use client';

import { useEffect, useState } from 'react';
import { localTime } from '@/lib/time';

// Office time, large and quiet behind the model. The first value comes from the server.
export default function OfficeClock({ initial, className = '' }: { initial: string; className?: string }) {
  const [now, setNow] = useState(initial);
  useEffect(() => {
    const tick = () => setNow(localTime(new Date()));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);
  return <time className={`big-clock ${className}`}>{now}</time>;
}
