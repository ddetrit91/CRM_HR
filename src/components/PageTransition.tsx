'use client';

import { ViewTransition, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';

// The old page leaves, the new one comes up. Refreshing the data of the same page does not animate.
export default function PageTransition({ children }: { children: ReactNode }) {
  return <ViewTransition key={usePathname()} enter="page" exit="page" default="none">{children}</ViewTransition>;
}
