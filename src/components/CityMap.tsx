'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import 'leaflet/dist/leaflet.css';
import Avatar from './Avatar';
import { el, personIcon, startMap, textNode, type Leaflet } from './map-kit';
import { usePolling } from './usePolling';
import type { CityMapData, OutPerson, RequestPin } from '@/lib/city-map';

type Marker = import('leaflet').Marker;
type Located = OutPerson & { at: NonNullable<OutPerson['at']> };

// Takes away the markers whose person or request is gone.
function removeMissing(markers: Map<number, Marker>, ids: number[]) {
  for (const [id, marker] of markers) {
    if (ids.includes(id)) continue;
    marker.remove();
    markers.delete(id);
  }
}

export default function CityMap({ office, initial }: { office: { lat: number; lon: number }; initial: CityMapData }) {
  const t = useTranslations('cityMap');
  const tr = useTranslations('reasons');
  const ts = useTranslations('reqStatus');
  const box = useRef<HTMLDivElement>(null);
  const people = useRef(new Map<number, Marker>());
  const pins = useRef(new Map<number, Marker>());
  const [ctx, setCtx] = useState<{ L: Leaflet; map: import('leaflet').Map } | null>(null);
  const [data, setData] = useState(initial);
  const offline = usePolling<CityMapData>('/api/city-map', (next) => setData(next ?? { people: [], requests: [] }));

  const located = data.people.filter((p): p is Located => p.at !== null);
  const work = (r: RequestPin) => `${ts(r.status)}, ${r.executorName ?? t('unassigned')}`;
  const facts = (p: OutPerson) => [p.reason ? tr(p.reason) : t('reasonUnknown'), ...(p.since ? [t('since', { time: p.since })] : [])];

  useEffect(() => {
    let map: import('leaflet').Map | undefined;
    let cancelled = false;
    (async () => {
      const L = await import('leaflet');
      if (cancelled || !box.current) return;
      map = startMap(L, box.current, office, t('office'));
      // open on everything there is to see: the office, the requests and the people
      const places = [office, ...initial.requests, ...initial.people.flatMap((p) => (p.at ? [p.at] : []))];
      map.fitBounds(L.latLngBounds(places.map((p) => [p.lat, p.lon])), { padding: [50, 60], maxZoom: 13 });
      setCtx({ L, map });
    })();
    const [knownPeople, knownPins] = [people.current, pins.current];
    return () => {
      cancelled = true;
      knownPeople.clear();
      knownPins.clear();
      map?.remove();
    };
    // the map is built once; the office does not move
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ctx) return;
    const { L, map } = ctx;
    data.requests.forEach((r, i) => {
      const card = textNode([r.title, r.address, work(r)]);
      let pin = pins.current.get(r.id);
      if (pin) pin.setLatLng([r.lat, r.lon]).setTooltipContent(textNode([r.title])).setPopupContent(card);
      else {
        // the tag hangs below its point, so a person standing there does not cover the number
        const icon = L.divIcon({ className: 'map-request', html: el('map-request-no'), iconSize: [26, 26], iconAnchor: [13, -5] });
        pin = L.marker([r.lat, r.lon], { icon, keyboard: false })
          .bindTooltip(textNode([r.title]), { direction: 'bottom', offset: [0, 32] })
          .bindPopup(card, { className: 'map-card', maxWidth: 260 })
          .on('popupopen', (e) => e.target.closeTooltip())
          .addTo(map);
        pins.current.set(r.id, pin);
      }
      // same number as in the list; it changes when an earlier request is closed
      pin.getElement()!.firstElementChild!.textContent = String(i + 1);
    });
    removeMissing(pins.current, data.requests.map((r) => r.id));

    for (const p of located) {
      const at: [number, number] = [p.at.lat, p.at.lon];
      const card = textNode([p.name, ...facts(p)]);
      const marker = people.current.get(p.id);
      if (marker) marker.setLatLng(at).setPopupContent(card);
      else {
        const icon = personIcon(L, p.id, p.female, p.reason !== 'request');
        people.current.set(
          p.id,
          L.marker(at, { icon, keyboard: false, zIndexOffset: 500 })
            // autoPan would drag the map back to the person on every move
            .bindPopup(card, { className: 'map-card live-popup', offset: [0, -48], autoPan: false })
            .on('popupopen', (e) => map.panInside(e.target.getLatLng(), { paddingTopLeft: [140, 180], paddingBottomRight: [140, 20] }))
            .addTo(map),
        );
      }
    }
    removeMissing(people.current, located.map((p) => p.id));
    // located and facts are made from data on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx, data, t, tr, ts]);

  function show(marker: Marker | undefined) {
    if (!marker || !ctx) return;
    ctx.map.setView(marker.getLatLng(), 15);
    marker.openPopup();
    box.current?.scrollIntoView({ block: 'nearest' }); // on a phone the list is below the map
  }

  return (
    <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div ref={box} style={{ height: 'min(70vh, 44rem)' }} className="map-box overflow-hidden rounded-[1.25rem] border border-border" role="application" aria-label={t('label')} />
      <div>
        <h2 className="heading">{t('people')}</h2>
        {offline && <p role="alert" className="mt-2 text-sm text-danger">{t('stale')}</p>}
        {data.people.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{t('nobody')}</p>
        ) : (
          <ul className="rows mt-3" data-testid="out-people">
            {data.people.map((p) => (
              <li key={p.id} className="py-1">
                <button type="button" disabled={!p.at} onClick={() => show(people.current.get(p.id))} className="row-btn flex items-center gap-3 px-2 py-2">
                  <Avatar id={p.id} female={p.female} status="out" className="size-11" />
                  <span>
                    <span className="block font-medium">{p.name}</span>
                    {facts(p).map((line) => <span key={line} className="num block text-sm text-muted">{line}</span>)}
                    <span className="block text-sm text-muted">{p.at ? t(`source.${p.at.source}`) : t('noPosition')}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <h2 className="heading mt-8">{t('requests', { count: data.requests.length })}</h2>
        {data.requests.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{t('noRequests')}</p>
        ) : (
          <ol className="rows mt-3" data-testid="map-requests">
            {data.requests.map((r, i) => (
              <li key={r.id} className="py-0.5">
                <button type="button" onClick={() => show(pins.current.get(r.id))} className="row-btn flex items-start gap-3 px-2 py-2">
                  <span className="map-request-no num shrink-0">{i + 1}</span>
                  <span className="min-w-0">
                    <span className="block font-medium leading-snug">{r.title}</span>
                    <span className="block text-sm text-muted">{work(r)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        )}
        <p className="mt-4 text-xs text-muted">{t('find')} {t('legend')}</p>
      </div>
    </div>
  );
}
