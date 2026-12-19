'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// Keeps "who is where" current: asks the server for the page again every few seconds while the tab is visible.
export default function AutoRefresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) router.refresh();
    }, seconds * 1000);
    return () => clearInterval(timer);
  }, [router, seconds]);
  return null;
}
