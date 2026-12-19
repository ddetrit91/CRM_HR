'use client';

import { useEffect, useRef } from 'react';

// After a failed save puts the cursor into the first field with an error, so it need not be searched for.
export function useErrorFocus(state: { errors?: object }) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state.errors) return;
    const first = form.current?.querySelector('[role=alert]');
    const field = first?.parentElement?.querySelector<HTMLElement>('input:not([type=hidden]), select, textarea');
    if (field) field.focus();
    else first?.scrollIntoView({ block: 'center' });
  }, [state]);
  return form;
}
