// The pieces of a Leaflet map that the city map and the tracking page share.
import { carPinSvg } from './person-figure';

// Free OpenStreetMap tiles, no key. The source can be swapped through NEXT_PUBLIC_TILE_URL.
const TILE_URL = process.env.NEXT_PUBLIC_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ZOOM = 19; // the closest pictures there are; nearer than that they are only enlarged
export type Leaflet = typeof import('leaflet');
type Geo = { lat: number; lon: number };

// a person on the way: portrait pin with a car (visit to a request) or a walker (lunch, personal); the pin has no left or right, only the position changes
const figure = (id: number, female: boolean, onFoot: boolean) => {
  const node = document.createElement('span');
  node.className = 'block';
  node.style.cssText = 'width:48px;height:58px';
  node.innerHTML = carPinSvg(id, female, onFoot);
  return node;
};

export const el = (className: string) => {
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

// Leaflet puts strings on the page as HTML; names and titles go in as plain text only.
export const textNode = (lines: string[]) => {
  const node = document.createElement('div');
  for (const line of lines) node.appendChild(document.createElement('div')).textContent = line;
  return node;
};

export const personIcon = (L: Leaflet, id: number, female: boolean, onFoot: boolean) =>
  L.divIcon({ className: 'live-marker', html: figure(id, female, onFoot), iconSize: [48, 58], iconAnchor: [24, 55] });

// A small dot with the first letter, centred on the place: it must not hide the way that leads to it.
export const dotIcon = (L: Leaflet, name: string) => {
  const node = el('track-dot');
  node.textContent = name.slice(0, 1);
  return L.divIcon({ className: 'live-marker', html: node, iconSize: [22, 22], iconAnchor: [11, 11] });
};

// A piece of the map that did not load would stay an empty hole while the map follows a person: ask for it again, at most three times.
function retryTile({ tile }: { tile: HTMLElement }) {
  const image = tile as HTMLImageElement;
  const tries = Number(image.dataset.tries ?? 0);
  if (tries >= 3) return;
  image.dataset.tries = String(tries + 1);
  setTimeout(() => { if (image.isConnected) image.src = `${image.src}`; }, 2000 * (tries + 1));
}

// An empty map with the office on it; the caller chooses what to look at.
export function startMap(L: Leaflet, box: HTMLElement, office: Geo, officeName: string, maxZoom = TILE_ZOOM) {
  const map = L.map(box, { scrollWheelZoom: false });
  L.tileLayer(TILE_URL, { maxZoom, maxNativeZoom: TILE_ZOOM, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).on('tileerror', retryTile).addTo(map);
  L.marker([office.lat, office.lon], { icon: L.divIcon({ className: '', html: officeMark(), iconSize: [38, 38], iconAnchor: [19, 19] }), keyboard: false })
    .bindTooltip(officeName).addTo(map);
  return map;
}
