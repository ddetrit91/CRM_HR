'use client';

import { useOptimistic, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { assignRequestAction } from '@/app/crm-actions';
import { toast } from './Toaster';

type Option = { value: string; text: string };

function Select({ value, options, label, busy, onPick }: { value: string; options: Option[]; label: string; busy: boolean; onPick: (v: string) => void }) {
  return (
    <select value={value} aria-label={label} aria-busy={busy} disabled={busy} onChange={(e) => onPick(e.target.value)} className="input !w-auto max-w-full !py-1.5">
      {options.map((o) => <option key={o.value} value={o.value}>{o.text}</option>)}
    </select>
  );
}

// Choosing a name assigns the request at once, without a separate button.
export function AssignSelect({ requestId, value, options, label }: { requestId: number; value: string; options: Option[]; label: string }) {
  const [shown, setShown] = useOptimistic(value);
  const [busy, start] = useTransition();
  const pick = (next: string) =>
    start(async () => {
      setShown(next);
      const fd = new FormData();
      fd.set('requestId', String(requestId));
      fd.set('executorId', next);
      const ok = await assignRequestAction(fd).catch(() => false);
      if (!ok) toast('failed');
      else if (next === '') toast('unassigned');
      else toast('assigned', { name: options.find((o) => o.value === next)!.text });
    });
  return <Select value={shown} options={options} label={label} busy={busy} onPick={pick} />;
}

// Changing the filter opens the filtered page. `hrefs` has the address for every option.
export function FilterSelect({ value, options, hrefs, label }: { value: string; options: Option[]; hrefs: Record<string, string>; label: string }) {
  const router = useRouter();
  const [shown, setShown] = useOptimistic(value);
  const [busy, start] = useTransition();
  return <Select value={shown} options={options} label={label} busy={busy} onPick={(v) => start(() => { setShown(v); router.push(hrefs[v], { scroll: false }); })} />;
}
