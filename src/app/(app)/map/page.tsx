import { getTranslations } from 'next-intl/server';
import { requireWorking } from '@/lib/auth';
import { listRequests } from '@/lib/requests';
import { OFFICE_GEO } from '@/lib/sim-movement';
import CityMap from '@/components/CityMap';

export default async function MapPage() {
  const user = await requireWorking();
  const t = await getTranslations('cityMap');
  // open requests with an address on the map; an employee sees their own
  const all = await listRequests(user.role === 'admin' ? {} : { onlyExecutor: user.id });
  const pins = all
    .filter((r) => r.status !== 'done' && r.lat !== null && r.lon !== null)
    .map((r) => ({ id: r.id, title: r.title, lat: r.lat!, lon: r.lon! }));

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
        <p className="mt-1 text-muted">{t('subtitle')}</p>
      </div>
      <CityMap office={OFFICE_GEO} requests={pins} canSeeHint={user.role === 'admin'} />
    </section>
  );
}
