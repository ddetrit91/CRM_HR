import { getTranslations } from 'next-intl/server';
import { requireWorking } from '@/lib/auth';
import { loadCityMap } from '@/lib/city-map';
import { OFFICE_GEO } from '@/lib/sim-movement';
import CityMap from '@/components/CityMap';

export default async function MapPage() {
  const user = await requireWorking();
  const t = await getTranslations('cityMap');

  return (
    <section className="space-y-6">
      <div>
        <h1 className="title">{t('title')}</h1>
        <p className="lead">{t('subtitle')}</p>
      </div>
      <CityMap office={OFFICE_GEO} initial={await loadCityMap(user)} />
    </section>
  );
}
