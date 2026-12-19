'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import 'leaflet/dist/leaflet.css';
import Avatar from './Avatar';
import { dotIcon, startMap, type Leaflet } from './map-kit';
import { usePolling } from './usePolling';
import type { TrackData } from '@/lib/track';

const NEAR = 18; // streets and buildings around the person
const CLOSEST = 21; // about one building wide; closer than this the enlarged picture is only a blur

type Drawn = {
  map: import('leaflet').Map;
  way: import('leaflet').Polyline;
  around: import('leaflet').Circle;
  marker: import('leaflet').Marker;
};

function draw(L: Leaflet, map: Drawn['map'], person: TrackData): Drawn {
  const marker = L.marker([0, 0], { icon: dotIcon(L, person.name), keyboard: false, zIndexOffset: 500 });
  return {
    map,
    around: L.circle([0, 0], { radius: 0, className: 'track-around', interactive: false }),
    way: L.polyline([], { className: 'track-way', interactive: false }),
    marker,
  };
}

export default function TrackMap({ office, initial }: { office: { lat: number; lon: number }; initial: TrackData }) {
  const t = useTranslations('track');
  const tr = useTranslations('reasons');
  const ts = useTranslations('status');
  const box = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  const [data, setData] = useState<TrackData | null>(initial);
  const [follow, setFollow] = useState(true);
  const offline = usePolling<TrackData | null>('/api/track', setData);
  const last = data?.last ?? null;

  useEffect(() => {
    let map: import('leaflet').Map | undefined;
    let cancelled = false;
    (async () => {
      const L = await import('leaflet');
      if (cancelled || !box.current) return;
      map = startMap(L, box.current, office, t('office'), CLOSEST);
      map.setView(initial.last ? [initial.last.lat, initial.last.lon] : [office.lat, office.lon], initial.last ? NEAR : 15);
      map.on('dragstart', () => setFollow(false));
      setDrawn(draw(L, map, initial));
    })();
    return () => {
      cancelled = true;
      map?.remove();
    };
    // the map is built once; the office and the person do not change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!drawn) return;
    const { map, way, around, marker } = drawn;
    if (!last) {
      for (const layer of [way, around, marker]) layer.remove();
      map.setView([office.lat, office.lon], 15); // the view itself would give away the last place
      return;
    }
    way.setLatLngs(data?.path ?? []).addTo(map);
    around.setLatLng([last.lat, last.lon]).setRadius(last.accuracy ?? 0).addTo(map);
    marker.setLatLng([last.lat, last.lon]).addTo(map);
    marker.getElement()?.classList.toggle('is-stale', !last.live || offline);
  }, [drawn, data, last, offline, office]);

  useEffect(() => {
    if (drawn && last && follow) drawn.map.panTo([last.lat, last.lon], { animate: !matchMedia('(prefers-reduced-motion: reduce)').matches });
    // only when the place changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawn, last?.lat, last?.lon, follow]);

  if (!data) return <p className="note">{t('nobody')}</p>;

  const signal = () => {
    if (data.status === 'off') return data.cameAt ? t('dayOver') : t('notYet');
    if (!last) return t('waiting');
    return last.live ? t('live') : t('lost', { time: last.time });
  };
  const rows: [string, string][] = [];
  if (data.cameAt) rows.push([t('cameAt'), data.cameAt]);
  if (data.since) rows.push([data.reason ? tr(data.reason) : t('outside'), t('since', { time: data.since })]);
  if (last) {
    rows.push([t('lastSignal'), t('ago', { time: last.time, age: last.ageSec < 60 ? t('seconds', { count: last.ageSec }) : t('minutes', { count: Math.floor(last.ageSec / 60) }) })]);
    if (last.accuracy !== null) rows.push([t('accuracy'), t('metres', { count: Math.max(1, Math.round(last.accuracy)) })]);
  }
  const live = !!last?.live && !offline;

  return (
    <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div ref={box} style={{ height: 'min(70vh, 44rem)' }} className="map-box overflow-hidden rounded-[1.25rem] border border-border" role="application" aria-label={t('label')} />
      <div data-testid="track-card" data-live={live}>
        <div className="flex items-center gap-3">
          <Avatar id={data.id} female={data.female} status={data.status} className="size-14" />
          <div>
            <h2 className="heading">{data.name}</h2>
            <p className="text-sm text-muted">{ts(data.status)}</p>
          </div>
        </div>
        <p role="status" className={`mt-4 font-medium ${live ? 'text-ok' : 'text-muted'}`}>{signal()}</p>
        {offline && <p role="alert" className="mt-1 text-sm text-danger">{t('stale')}</p>}
        {rows.length > 0 && (
          <dl className="rows mt-3">
            {rows.map(([name, value]) => (
              <div key={name} className="flex justify-between gap-4 py-2.5 text-sm">
                <dt className="text-muted">{name}</dt>
                <dd className="num text-right">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {last && (
          <button type="button" aria-pressed={follow} onClick={() => setFollow(!follow)} className="btn btn-ghost mt-4 w-full">
            {follow ? t('following') : t('follow')}
          </button>
        )}
        <p className="mt-4 text-xs text-muted">{t('legend')}</p>
      </div>
    </div>
  );
}
