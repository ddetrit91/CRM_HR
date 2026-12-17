// A little standing person drawn as SVG: head with hair, shirt, arms, trousers and shoes, and a soft shadow.
// The legs and arms swing when the wrapper has the class "is-walking" (see globals.css).
// The markup uses only fixed colours picked by the person's id, never text from the database, so it is safe to inject.
const SHIRTS = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#ef4444', '#8b5cf6', '#14b8a6'];
const SKINS = ['#f3d2b3', '#e5b48c', '#c68a5c', '#8d5a36'];
const HAIRS = ['#2a1b12', '#4b2e1a', '#111827', '#8a5a2b', '#b5651d'];

export function personSvg(id: number): string {
  const shirt = SHIRTS[id % SHIRTS.length];
  const skin = SKINS[(id * 3) % SKINS.length];
  const hair = HAIRS[(id * 7) % HAIRS.length];
  const trousers = '#1f2937';
  return `<svg viewBox="0 0 24 42" width="100%" height="100%" aria-hidden="true" overflow="visible">
  <ellipse cx="12" cy="40" rx="8" ry="2.2" fill="#000" opacity=".28"/>
  <g class="fig-leg fig-leg-a"><rect x="7.6" y="24" width="4" height="13" rx="2" fill="${trousers}"/><rect x="6.8" y="35" width="5.4" height="3.2" rx="1.6" fill="#0f172a"/></g>
  <g class="fig-leg fig-leg-b"><rect x="12.4" y="24" width="4" height="13" rx="2" fill="${trousers}"/><rect x="11.8" y="35" width="5.4" height="3.2" rx="1.6" fill="#0f172a"/></g>
  <g class="fig-arm fig-arm-b"><rect x="17.2" y="13" width="3.2" height="11" rx="1.6" fill="${shirt}"/><circle cx="18.8" cy="24.6" r="1.7" fill="${skin}"/></g>
  <rect x="6" y="12" width="12" height="14" rx="4.5" fill="${shirt}"/>
  <rect x="6" y="12" width="12" height="14" rx="4.5" fill="#fff" opacity=".12"/>
  <g class="fig-arm fig-arm-a"><rect x="3.6" y="13" width="3.2" height="11" rx="1.6" fill="${shirt}"/><circle cx="5.2" cy="24.6" r="1.7" fill="${skin}"/></g>
  <rect x="10.4" y="9.5" width="3.2" height="3.6" rx="1.2" fill="${skin}"/>
  <circle cx="12" cy="7" r="5.2" fill="${skin}"/>
  <path d="M6.8 6.6C6.6 2.6 9 1 12 1s5.4 1.6 5.2 5.6C16 5 14 4.4 12 4.4S8 5 6.8 6.6Z" fill="${hair}"/>
  <circle cx="10.2" cy="7.6" r=".7" fill="#1f2937"/><circle cx="13.8" cy="7.6" r=".7" fill="#1f2937"/>
</svg>`;
}
