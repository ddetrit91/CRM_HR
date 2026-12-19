'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { quickRanges } from '@/lib/quick-ranges';
import { toast } from './Toaster';

export default function ReportForm({ today }: { today: string }) {
  const t = useTranslations('reports');
  const quick = quickRanges(today);
  const [range, setRange] = useState(quick.quickMonth);
  const [busy, setBusy] = useState(false);
  const bad = !range.from || !range.to || range.from > range.to;

  async function download(e: React.FormEvent) {
    e.preventDefault();
    if (bad || busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/reports/export?from=${range.from}&to=${range.to}`);
      if (!res.ok) throw new Error(String(res.status));
      const url = URL.createObjectURL(await res.blob());
      const a = Object.assign(document.createElement('a'), { href: url, download: `otchet_${range.from}_${range.to}.xlsx` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('downloaded');
    } catch {
      toast('failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={download} className="space-y-5">
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('period')}>
        {(Object.keys(quick) as (keyof typeof quick)[]).map((k) => {
          const on = quick[k].from === range.from && quick[k].to === range.to;
          return <button key={k} type="button" aria-pressed={on} onClick={() => setRange(quick[k])} className="chip">{t(k)}</button>;
        })}
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <label className="space-y-1 text-sm font-medium">
          {t('from')}
          <input type="date" required value={range.from} max={today} onChange={(e) => setRange({ ...range, from: e.target.value })} className="input block" />
        </label>
        <label className="space-y-1 text-sm font-medium">
          {t('to')}
          <input type="date" required value={range.to} max={today} onChange={(e) => setRange({ ...range, to: e.target.value })} className="input block" />
        </label>
        <button className="btn btn-primary" disabled={bad || busy} aria-busy={busy}>{busy ? t('preparing') : t('download')}</button>
      </div>
      {bad && <p role="alert" className="text-sm text-danger">{t('badRange')}</p>}
    </form>
  );
}
