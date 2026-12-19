'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import 'leaflet/dist/leaflet.css';
import Avatar from './Avatar';
import { carPinSvg } from './person-figure';
import { useLivePositions } from './useLivePositions';

// Free OpenStreetMap tiles, no key. The source can be swapped through NEXT_PUBLIC_TILE_URL.
const TILE_URL = process.env.NEXT_PUBLIC_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
type Pin = { id: number; title: string; lat: number; lon: number };
type Leaflet = typeof import('leaflet');

// a person on the way: portrait pin with a car (visit to a request) or a walker (lunch, personal); the pin has no left or right, only the position changes
const figure = (id: number, female: boolean, onFoot: boolean) => {
  const node = document.createElement('span');
  node.className = 'block';
  node.style.cssText = 'width:48px;height:58px';
  node.innerHTML = carPinSvg(id, female, onFoot);
  return node;
};

const el = (className: string) => {
  const node = document.createElement('span');
  node.className = className;
  return node;
};

// the office: a small building
const officeMark = () => {
  const node = el('map-office');
  node.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M5 21V4.500L14 3v18M14 9l5 1.500V21M3 21h18"/><path d="M8 8h3M8 12h3M8 16h3" /></svg>';
  return node;
};

export default function CityMap({ office, requests, canSeeHint }: { office: { lat: number; lon: number }; requests: Pin[]; canSeeHint: boolean }) {
  const t = useTranslations('cityMap');
  const box = useRef<HTMLDivElement>(null);
  const markers = useRef(new Map<number, import('leaflet').Marker>());
  const [ctx, setCtx] = useState<{ L: Leaflet; map: import('leaflet').Map } | null>(null);
  const people = useLivePositions().filter((p) => p.kind === 'geo' && p.lat !== null && p.lon !== null);

  useEffect(() => {
    let map: import('leaflet').Map | undefined;
    let cancelled = false;
    (async () => {
      const L = await import('leaflet');
      if (cancelled || !box.current) return;
      map = L.map(box.current, { scrollWheelZoom: false }).setView([office.lat, office.lon], 12);
      L.tileLayer(TILE_URL, { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
      L.marker([office.lat, office.lon], { icon: L.divIcon({ className: '', html: officeMark(), iconSize: [38, 38], iconAnchor: [19, 19] }), keyboard: false })
        .bindTooltip(t('office')).addTo(map);
      for (const r of requests) {
        L.marker([r.lat, r.lon], { icon: L.divIcon({ className: '', html: el('map-request'), iconSize: [14, 14], iconAnchor: [7, 7] }), keyboard: false })
          .bindTooltip(t('request', { title: r.title })).addTo(map);
      }
      setCtx({ L, map });
    })();
    const known = markers.current;
    return () => {
      cancelled = true;
      known.clear();
      map?.remove();
    };
    // the map is built once; pins do not change while the page is open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ctx) return;
    const { L, map } = ctx;
    const known = markers.current;
    for (const p of people) {
      const at: [number, number] = [p.lat!, p.lon!];
      const tip = `${p.name}, ${t(`source.${p.source}`)}`;
      const marker = known.get(p.employeeId);
      if (marker) {
        marker.setLatLng(at);
        marker.setTooltipContent(tip);
      } else {
        known.set(
          p.employeeId,
          L.marker(at, { icon: L.divIcon({ className: 'live-marker', html: figure(p.employeeId, p.female, !p.onRequest), iconSize: [48, 58], iconAnchor: [24, 55] }), keyboard: false, zIndexOffset: 500 })
            .bindTooltip(tip).addTo(map),
        );
      }
    }
    for (const [id, marker] of known) {
      if (!people.some((p) => p.employeeId === id)) {
        marker.remove();
        known.delete(id);
      }
    }
  }, [ctx, people, t]);

  function show(p: (typeof people)[number]) {
    ctx?.map.flyTo([p.lat!, p.lon!], 16, { duration: 0.8 });
    known(p.employeeId)?.openTooltip();
  }
  const known = (id: number) => markers.current.get(id);

  return (
    <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div ref={box} style={{ height: 'min(70vh, 44rem)' }} className="map-box overflow-hidden rounded-[1.25rem] border border-border" role="application" aria-label={t('label')} />
      <div>
        <h2 className="heading">{t('people')}</h2>
        {people.length === 0 ? (
          <p className="mt-2 text-sm text-muted">
            {t('nobody')} {canSeeHint && t('hintAdmin')}
          </p>
        ) : (
          <ul className="rows mt-3">
            {people.map((p) => (
              <li key={p.employeeId} className="py-1">
                <button type="button" onClick={() => show(p)} className="row-btn flex items-center gap-3 px-2 py-2">
                <Avatar id={p.employeeId} female={p.female} status="out" className="size-11" />
                <span>
                  <span className="block font-medium">{p.name}</span>
                  <span className="text-sm text-muted">{t(`source.${p.source}`)}</span>
                </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-muted">{people.length > 0 && t('find')} {t('legend')}</p>
      </div>
    </div>
  );
}
