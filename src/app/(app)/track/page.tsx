import { getTranslations } from 'next-intl/server';
import { requireAdmin } from '@/lib/auth';
import { OFFICE_GEO } from '@/lib/sim-movement';
import { loadTrack } from '@/lib/track';
import TrackMap from '@/components/TrackMap';

export default async function TrackPage() {
  await requireAdmin();
  const t = await getTranslations('track');
  const initial = await loadTrack();

  return (
    <section className="space-y-6">
      <div>
        <h1 className="title">{t('title')}</h1>
        <p className="lead">{t('subtitle')}</p>
      </div>
      {initial ? <TrackMap office={OFFICE_GEO} initial={initial} /> : <p className="note">{t('nobody')}</p>}
    </section>
  );
}
