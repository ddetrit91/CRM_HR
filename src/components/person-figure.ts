// A person drawn as flat vector art in the manner of corporate illustration: natural proportions, a neck, a collar,
// hair that differs by sex and by person. Legs and arms swing when the wrapper has the class "is-walking" (see globals.css).
// The markup uses only fixed colours and shapes picked by the person's id, never text from the database, so it is safe to inject.
const MALE_SHIRTS = ['#3f6fb5', '#e9eef4', '#5f84a8', '#8fa2b8', '#2f7a72', '#c3cfdc', '#7f5fa8', '#d58a4a'];
const FEMALE_BLOUSES = ['#c4586c', '#e8c25e', '#4d9088', '#7a6bb5', '#eef0f4', '#d98a5f', '#5a86c4', '#b25c93'];
const SKINS = ['#f3d2b3', '#e8bb94', '#c98f62', '#8d5a36'];
const HAIRS = ['#2a1b12', '#4b2e1a', '#1a1a22', '#6b4423', '#8a4b1f', '#b98a4a'];
const TROUSERS = ['#27364a', '#3a3f4a', '#4a4036', '#2d4a5e'];
const SHOES = '#0f1a28';

// Drawn in a 24 x 42 box, feet at (12, 39). `seated` leaves out the legs: the desk hides them.
export function personBody(id: number, seated = false, female = false): string {
  const shirt = (female ? FEMALE_BLOUSES : MALE_SHIRTS)[id % 8];
  const skin = SKINS[(id * 3) % SKINS.length];
  const hair = HAIRS[(id * 7) % HAIRS.length];
  const pants = TROUSERS[id % TROUSERS.length];
  const style = (id * 5 + 1) % 3;
  const w = female ? 0 : 0.8; // shoulders and limbs are a little wider on a man
  const legW = female ? 3.9 : 4.4;

  const legs = `<g class="fig-leg fig-leg-a"><path d="M${12 - legW - 0.2} 24.200h${legW}l-.3 12.800h-3.400Z" fill="${pants}"/><path d="M${12 - legW - 0.2} 24.200h1.600l-.2 12.800h-1.600Z" fill="#fff" opacity=".07"/><path d="M${12 - legW - 0.9} 36.200h4.800q.6 0 .6 1.400v1.400h-5.900v-1.400q0-1.400.5-1.400Z" fill="${SHOES}"/></g>
  <g class="fig-leg fig-leg-b"><path d="M12.200 24.200h${legW}l-.3 12.800h-3.400Z" fill="${pants}"/><path d="M${12.2 + legW - 1.700} 24.200h1.700l-.3 12.800h-1.600Z" fill="#000" opacity=".16"/><path d="M11.700 36.200h4.800q.6 0 .6 1.400v1.400h-5.900v-1.400q0-1.400.5-1.400Z" fill="${SHOES}"/></g>`;

  const torso = female
    ? `<path d="M6.300 16q0-3.800 3.300-4.400h4.800q3.300.6 3.300 4.400l-.6 5.400.7 3.800H6.200l.7-3.800Z" fill="${shirt}"/>`
    : `<path d="M${5.300 - w * 0.4} 16.200q0-4 4.100-4.600h5.200q4.100.6 4.100 4.600V25H${5.300 - w * 0.4}Z" fill="${shirt}"/>`;
  const torsoShade = `<path d="M13 11.700q5 .3 5 4.600V25h-5Z" fill="#000" opacity=".15"/><path d="M6.200 16.500q0-4 3.100-4.800L8.800 25H6.200Z" fill="#fff" opacity=".1"/>`;
  const belt = `<path d="M${female ? 6.200 : 5.400} 24h${female ? 11.600 : 13.200}v1.200H${female ? 6.200 : 5.400}Z" fill="#000" opacity=".3"/>`;

  const arm = (side: 'a' | 'b') => {
    const left = side === 'a';
    const x = left ? 3.100 - w * 0.5 : 18.300 + w * 0.2;
    const aw = female ? 2.500 : 3.000;
    return `<g class="fig-arm fig-arm-${side}"><rect x="${x.toFixed(1)}" y="12.600" width="${aw}" height="11.600" rx="1.300" fill="${shirt}"/>${left ? '' : `<rect x="${x.toFixed(1)}" y="12.600" width="${aw}" height="11.600" rx="1.300" fill="#000" opacity=".2"/>`}<circle cx="${(x + aw / 2).toFixed(2)}" cy="24.800" r="1.500" fill="${skin}"/></g>`;
  };

  // neckline: a white collar and tie knot for some men, a V for women
  const collar = female
    ? `<path d="M9.700 11.700 12 15.400l2.300-3.700q-2.300-.7-4.600 0Z" fill="${skin}"/><path d="M9.700 11.700 12 15.400l2.300-3.700" fill="none" stroke="#000" stroke-width=".3" opacity=".12"/>`
    : `<path d="M9.600 11.600 12 14.800l2.400-3.200q-2.400-.8-4.800 0Z" fill="#f4f7fb"/>${id % 3 === 0 ? `<path d="M11.300 13.200h1.400l.5 1.600-1.200 6-1.200-6Z" fill="#23324a"/>` : ''}`;

  const head = `<rect x="10.500" y="8.800" width="3" height="3.400" rx="1" fill="${skin}"/><path d="M10.500 10.300h3v1.500q-1.500.8-3 0Z" fill="#000" opacity=".16"/>
  <ellipse cx="12" cy="5.800" rx="3.500" ry="4.100" fill="${skin}"/>
  <ellipse cx="8.500" cy="6.200" rx=".7" ry="1.100" fill="${skin}"/><ellipse cx="15.500" cy="6.200" rx=".7" ry="1.100" fill="${skin}"/>
  <path d="M12 1.700c2.500 0 4.200 1.900 3.800 4.800-.3 2.100-1.900 3.400-3.800 3.400Z" fill="#000" opacity=".07"/>`;

  let hairBack = '';
  let hairFront: string;
  if (female) {
    if (style === 0) {
      hairBack = `<path d="M7.900 6.600C7.400 2.600 9.300 .9 12 .9s4.600 1.700 4.100 5.700c.3 3.600.8 7 .2 10.400H7.700C7.100 13.600 7.600 10.200 7.900 6.600Z" fill="${hair}"/>`;
      hairFront = `<path d="M8.500 6.200C8.300 3 9.900 1.500 12 1.500s3.700 1.500 3.500 4.700C14.700 4.300 13.400 3.700 12 3.700c-1.400.1-2.700.7-3.500 2.500Z" fill="${hair}"/>`;
    } else if (style === 1) {
      hairBack = `<path d="M7.800 6.400C7.400 2.500 9.300 .9 12 .9s4.600 1.600 4.200 5.500c.2 2.700.2 4.700-.6 6.200H8.400c-.8-1.500-.8-3.500-.6-6.200Z" fill="${hair}"/>`;
      hairFront = `<path d="M8.400 6.400C8.200 3 9.900 1.500 12 1.500s3.800 1.500 3.600 4.900c-.6-1.700-2.100-2.500-3.600-2.500-1.600 0-3.100.8-3.600 2.500Z" fill="${hair}"/>`;
    } else {
      hairBack = `<path d="M15.600 3.400c2.800.2 4.200 2.600 3.300 6.200-.4 1.500-1.200 2.400-2.200 3 .5-2.300.3-4.100-1.100-5.200Z" fill="${hair}"/>`;
      hairFront = `<path d="M8.300 6.200C8 2.900 9.800 1.200 12 1.200s4 1.700 3.700 5c-.7-1.800-2-2.700-3.700-2.700S9 4.400 8.300 6.200Z" fill="${hair}"/>`;
    }
  } else {
    hairFront = style === 0
      ? `<path d="M8.400 5.800C8.100 2.700 9.800 1.200 12 1.200s3.900 1.500 3.600 4.600c-.5-1.400-1.600-2.100-3.600-2.100s-3.100.7-3.600 2.100Z" fill="${hair}"/>`
      : style === 1
        ? `<path d="M8.300 6.200C8 2.600 9.700 1 12.100 1c2.500 0 4 1.600 3.600 5.200-.3-1.800-1.300-2.900-3-3-1.900.1-3.500.9-4.400 3Z" fill="${hair}"/>`
        : `<path d="M8.500 5.600c.2-2.600 1.700-4 3.500-4s3.300 1.400 3.500 4c-.7-1-1.800-1.500-3.500-1.500s-2.800.5-3.500 1.500Z" fill="${hair}"/><path d="M9 8.900c0 1.900 1.300 3 3 3s3-1.100 3-3c-.7 1-1.700 1.600-3 1.600S9.700 9.900 9 8.900Z" fill="${hair}" opacity=".9"/>`;
  }
  const face = `<ellipse cx="10.400" cy="6.200" rx=".6" ry=".8" fill="#1b2433"/><ellipse cx="13.600" cy="6.200" rx=".6" ry=".8" fill="#1b2433"/>
  <path d="M9.700 5q.7-.4 1.400 0M12.900 5q.7-.4 1.400 0" fill="none" stroke="${hair}" stroke-width=".4" stroke-linecap="round"/>
  <path d="M11.100 8.300q.9.6 1.800 0" fill="none" stroke="${female ? '#b5504f' : '#1b2433'}" stroke-width=".5" stroke-linecap="round" opacity=".75"/>`;

  return `${seated ? '' : legs}${arm('b')}${hairBack}${torso}${torsoShade}${belt}${arm('a')}${collar}${head}${hairFront}${face}`;
}

export function personSvg(id: number, female = false): string {
  return `<svg viewBox="0 0 24 42" width="100%" height="100%" aria-hidden="true" overflow="visible"><ellipse cx="12" cy="39.500" rx="8" ry="2.200" fill="#000" opacity=".28"/>${personBody(id, false, female)}</svg>`;
}

export const BACKDROPS = ['#ffd9cc', '#cfe2fb', '#fbe6b8', '#c9ecdf', '#ecd2ea', '#d3dcec', '#f6cdcb', '#c7e6ec'];
const CARS = ['#3f6fb5', '#c4586c', '#2f7a72', '#d58a4a', '#7f5fa8', '#5f84a8', '#b25c93', '#8fa2b8'];

const carBadge = (car: string) => `<g transform="translate(25 30)"><rect x="-1" y="-1" width="26" height="17" rx="8.500" fill="#fff"/>
  <path d="M3 11.500V8.500q0-1 1-1.300l2-.4 2.500-3.600q.6-.8 1.600-.8h5.500q1 0 1.600.8l2.300 3.500 2 .5q1 .3 1 1.300v3q0 1-1 1H4q-1 0-1-1Z" fill="${car}"/>
  <path d="M9.800 6.500 11.400 4h5.200l1.600 2.500Z" fill="#dff1fb"/><path d="M13.500 6.500V4" stroke="${car}" stroke-width=".8"/>
  <circle cx="8" cy="12.200" r="2.300" fill="#1b2433"/><circle cx="19" cy="12.200" r="2.300" fill="#1b2433"/><circle cx="8" cy="12.200" r=".9" fill="#cfd8e3"/><circle cx="19" cy="12.200" r=".9" fill="#cfd8e3"/></g>`;

// A round badge with a person mid-stride, for lunch and personal errands.
const walkBadge = (c: string) => `<g transform="translate(25 30)"><circle cx="12" cy="8" r="9" fill="#fff"/><circle cx="12" cy="8" r="7.200" fill="${c}"/>
  <g fill="none" stroke="#fff" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round"><circle cx="12.800" cy="3.600" r=".9" fill="#fff" stroke="none"/><path d="M12.200 5.500l-1 3.200 2.300 1.700.8 3M11.200 8.700l-2.200 1.300M12.300 6.200l2.300 1.400 1.300-.6M13.500 10.400l-2 2.800-1.700.8"/></g></g>`;

// A map pin for someone away from the office: the portrait in a round frame, a car badge on its corner.
export function carPinSvg(id: number, female = false, onFoot = false): string {
  const car = CARS[id % CARS.length];
  const badge = onFoot ? walkBadge(car) : carBadge(car);
  return `<svg viewBox="0 0 48 58" width="48" height="58" aria-hidden="true" overflow="visible">
  <defs><clipPath id="pin-c${id}"><circle cx="24" cy="22" r="18"/></clipPath></defs>
  <ellipse cx="24" cy="55" rx="7" ry="2" fill="#000" opacity=".3"/>
  <path d="M24 55 11 33h26Z" fill="#fff"/>
  <circle cx="24" cy="22" r="21" fill="#fff"/>
  <g clip-path="url(#pin-c${id})"><rect x="6" y="4" width="36" height="36" fill="${BACKDROPS[id % 8]}"/><g transform="translate(-1 -1.500) scale(2)">${personBody(id, true, female)}</g></g>
  ${badge}</svg>`;
}
