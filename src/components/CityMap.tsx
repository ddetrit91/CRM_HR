'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import 'leaflet/dist/leaflet.css';
import { personSvg } from './person-figure';
import { initials, useLivePositions } from './useLivePositions';

// Free OpenStreetMap tiles, no key. The source can be swapped through NEXT_PUBLIC_TILE_URL.
const TILE_URL = process.env.NEXT_PUBLIC_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
type Pin = { id: number; title: string; lat: number; lon: number };
type Leaflet = typeof import('leaflet');

// the little person, walking; mirrored when going west
const figure = (id: number, faceLeft: boolean) => {
  const node = document.createElement('span');
  node.className = `is-walking fig-body block ${faceLeft ? 'fig-flip' : ''}`;
  node.style.cssText = 'width:30px;height:52px';
  node.innerHTML = personSvg(id);
  return node;
};

const el = (className: string, text = '') => {
  const node = document.createElement('span');
  node.className = className;
  node.textContent = text;
  return node;
};

export default function CityMap({ office, requests, canSeeHint }: { office: { lat: number; lon: number }; requests: Pin[]; canSeeHint: boolean }) {
  const t = useTranslations('cityMap');
  const ts = useTranslations('status');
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
      L.marker([office.lat, office.lon], { icon: L.divIcon({ className: '', html: el('map-office', '🏢'), iconSize: [30, 30], iconAnchor: [15, 15] }), keyboard: false })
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
      const tip = `${p.name} · ${ts(p.status)} · ${t(`source.${p.source}`)}`;
      const marker = known.get(p.employeeId);
      if (marker) {
        marker.setLatLng(at);
        marker.setTooltipContent(tip);
        marker.getElement()?.firstElementChild?.classList.toggle('fig-flip', p.faceLeft);
      } else {
        known.set(
          p.employeeId,
          L.marker(at, { icon: L.divIcon({ className: 'live-marker', html: figure(p.employeeId, p.faceLeft), iconSize: [30, 52], iconAnchor: [15, 46] }), keyboard: false, zIndexOffset: 500 })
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
  }, [ctx, people, t, ts]);

  return (
    <div className="space-y-4">
      <div ref={box} style={{ height: '32rem' }} className="map-box overflow-hidden rounded-xl border border-border" role="application" aria-label={t('label')} />
      <div className="card p-4">
        <h2 className="font-semibold">{t('people')}</h2>
        {people.length === 0 ? (
          <p className="mt-2 text-sm text-muted">
            {t('nobody')} {canSeeHint && <code className="rounded bg-surface-2 px-1.5 py-0.5 text-xs">{t('hintAdmin')}</code>}
          </p>
        ) : (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {people.map((p) => (
              <li key={p.employeeId} className="flex items-center gap-3 text-sm">
                <span aria-hidden className="grid size-8 place-items-center rounded-full bg-accent text-[0.65rem] font-bold text-accent-fg">{initials(p.name)}</span>
                <span className="font-medium">{p.name}</span>
                <span className="text-muted">{ts(p.status)} · {t(`source.${p.source}`)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-muted">{t('legend')}</p>
      </div>
    </div>
  );
}
