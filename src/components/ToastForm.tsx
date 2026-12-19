'use client';

import { toast } from './Toaster';
import type { Flash, ToastKey } from '@/lib/flash';

type Props = { action: (fd: FormData) => Promise<boolean>; done: ToastKey; values?: Flash['values']; className?: string; children: React.ReactNode };

// A small form whose result is told to the person in a notice.
export default function ToastForm({ action, done, values, className, children }: Props) {
  return (
    <form
      className={className}
      action={async (fd) => {
        const ok = await action(fd).catch(() => false);
        toast(ok ? done : 'failed', values);
      }}
    >
      {children}
    </form>
  );
}
