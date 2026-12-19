// What the browser may load on our pages. Scripts run only with the one-time code of this very answer (nonce),
// so a script slipped into the page by someone else does not run. Styles stay open: animations and the map set them inline.
const TILES = process.env.NEXT_PUBLIC_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
// "{s}.tiles.example" means several servers
const tileSource = (url: string) => /^https?:\/\/[^/]+/.exec(url)?.[0].replace(/\{[^}]+\}/g, '*') ?? '';

export function contentPolicy(nonce: string, dev: boolean, tiles = TILES): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${tileSource(tiles)}`,
    "font-src 'self'",
    `connect-src 'self'${dev ? ' ws:' : ''}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

// The same for every answer. OpenStreetMap needs to see which site asks for tiles, so the referrer is not switched off.
export const FIXED_HEADERS = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'geolocation=(self), screen-wake-lock=(self), camera=(), microphone=(), payment=(), usb=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
];
