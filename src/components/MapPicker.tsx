'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import 'leaflet/dist/leaflet.css';

// Free OpenStreetMap tiles, no key. The source can be swapped through NEXT_PUBLIC_TILE_URL.
const TILE_URL = process.env.NEXT_PUBLIC_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TASHKENT: [number, number] = [41.3111, 69.2797];

type Props = { lat?: number | null; lon?: number | null; readOnly?: boolean; height?: string };

export default function MapPicker({ lat, lon, readOnly = false, height = '18rem' }: Props) {
  const t = useTranslations('map');
  const box = useRef<HTMLDivElement>(null);
  const [point, setPoint] = useState<[number, number] | null>(lat != null && lon != null ? [lat, lon] : null);
  const pointRef = useRef(point);
  pointRef.current = point;

  useEffect(() => {
    let map: import('leaflet').Map | undefined;
    let cancelled = false;

    (async () => {
      const L = await import('leaflet');
      if (cancelled || !box.current) return;
      const start = pointRef.current ?? TASHKENT;
      map = L.map(box.current, { scrollWheelZoom: false }).setView(start, pointRef.current ? 15 : 11);
      L.tileLayer(TILE_URL, { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);

      // A CSS dot instead of the default image marker, so no extra files are needed.
      const icon = L.divIcon({ className: '', html: '<span class="map-pin"></span>', iconSize: [22, 22], iconAnchor: [11, 11] });
      let marker: import('leaflet').Marker | undefined;
      const place = (ll: [number, number]) => {
        if (marker) marker.setLatLng(ll);
        else marker = L.marker(ll, { icon, draggable: !readOnly, keyboard: false }).addTo(map!);
        if (!readOnly) marker.on('dragend', () => { const p = marker!.getLatLng(); setPoint([p.lat, p.lng]); });
      };
      if (pointRef.current) place(pointRef.current);
      if (!readOnly) {
        map.on('click', (e) => {
          const ll: [number, number] = [e.latlng.lat, e.latlng.lng];
          place(ll);
          setPoint(ll);
        });
      }
    })();

    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [readOnly]);

  return (
    <div className="space-y-2">
      <div ref={box} style={{ height }} className="map-box overflow-hidden rounded-xl border border-border" role="application" aria-label={t('label')} />
      {!readOnly && (
        <>
          <input type="hidden" name="lat" value={point?.[0] ?? ''} />
          <input type="hidden" name="lon" value={point?.[1] ?? ''} />
          <p className="text-sm text-muted">
            {point ? `${t('selected')}: ${point[0].toFixed(5)}, ${point[1].toFixed(5)}` : t('hint')}
          </p>
        </>
      )}
    </div>
  );
}
