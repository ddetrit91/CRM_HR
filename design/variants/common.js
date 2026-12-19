// Shared demo content for the three style studies. Everybody here is fictional.
const NOW = 13 + 24 / 60;
const PEOPLE = [
  { id: 1, name: 'Рустам Каримов', job: 'Руководитель студии', pc: 'ПК-01', state: 'in', where: 'В кабинете', came: 8.87, out: [], shirt: 0, skin: 0, hair: 0 },
  { id: 2, name: 'Алишер Юсупов', job: 'Frontend-разработчик', pc: 'ПК-02', state: 'out', where: 'Едет в кафе «Чинар»', came: 8.95, out: [[12.67, null, 'Заявка']], shirt: 1, skin: 1, hair: 1 },
  { id: 3, name: 'Дилноза Рахимова', job: 'UI/UX-дизайнер', pc: 'ПК-03', state: 'out', where: 'На обеде с 13:02', came: 9.03, out: [[13.03, null, 'Обед']], shirt: 2, skin: 0, hair: 2, long: 1 },
  { id: 4, name: 'Бобур Хамидов', job: 'Backend-разработчик', pc: 'ПК-04', state: 'in', where: 'За своим местом', came: 9.2, late: 12, out: [[10.5, 11.25, 'Личное']], shirt: 3, skin: 2, hair: 0 },
  { id: 5, name: 'Малика Саидова', job: 'Проект-менеджер', pc: 'ПК-05', state: 'in', where: 'В переговорной', came: 8.97, out: [], shirt: 4, skin: 1, hair: 1, long: 1 },
  { id: 6, name: 'Жасур Орипов', job: 'QA-инженер', pc: 'ПК-06', state: 'off', where: 'Не отметился', came: null, late: 264, out: [], shirt: 5, skin: 1, hair: 0 },
];
const hm = (t) => String(Math.floor(t + 1e-6)).padStart(2, '0') + ':' + String(Math.round((t % 1) * 60)).padStart(2, '0');
const first = (p) => p.name.split(' ')[0];
const NAV = ['Кто где', 'План офиса', 'Карта города', 'Заявки', 'Клиенты', 'Отчёты', 'Сотрудники'];
// plan in metres: 14.5 x 10
const ROOMS = [
  { k: 'meeting', n: 'Переговорная', x: 0, y: 0, w: 4.3, d: 2.9 },
  { k: 'reception', n: 'Ресепшн', x: 4.3, y: 0, w: 3.3, d: 2.9 },
  { k: 'kitchen', n: 'Кухня', x: 7.6, y: 0, w: 3.3, d: 2.9 },
  { k: 'director', n: 'Кабинет', x: 10.9, y: 0, w: 3.6, d: 2.9 },
  { k: 'storage', n: 'Склад', x: 0, y: 7.8, w: 2.9, d: 2.2 },
  { k: 'restroom', n: 'Уборная', x: 2.9, y: 7.8, w: 3.1, d: 2.2 },
  { k: 'server', n: 'Серверная', x: 8.5, y: 7.8, w: 6, d: 2.2 },
];
const DESKS = [];
for (let i = 0; i < 6; i++) DESKS.push({ n: i + 1, x: 0.75 + i * 2.28, y: 3.75 });
for (let i = 0; i < 5; i++) DESKS.push({ n: i + 7, x: 1.9 + i * 2.28, y: 5.75 });
// switcher between studies, not part of any design
addEventListener('DOMContentLoaded', () => {
  const here = location.pathname.split('/').pop();
  const bar = document.createElement('div');
  bar.id = 'switch';
  bar.innerHTML = [['a.html', 'А. Свет в офисе'], ['b.html', 'Б. Линии метро'], ['c.html', 'В. Майолика']]
    .map(([f, n]) => `<a href="${f}${location.hash}" ${f === here ? 'aria-current="page"' : ''}>${n}</a>`).join('') + '<button type="button">Сменить тему</button>';
  document.body.append(bar);
  const css = document.createElement('style');
  css.textContent = `#switch{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:99;display:flex;gap:4px;padding:5px;border-radius:12px;background:#000d;font:500 13px system-ui}
  #switch a,#switch button{all:unset;cursor:pointer;color:#fff;padding:7px 12px;border-radius:8px;white-space:nowrap}#switch [aria-current]{background:#fff;color:#000}#switch :focus-visible{outline:2px solid #fff}
  @media(max-width:700px){#switch{font-size:11px}#switch a,#switch button{padding:6px 7px}}`;
  document.head.append(css);
  const set = (d) => { document.documentElement.classList.toggle('dark', d); window.draw && draw(d); };
  bar.querySelector('button').onclick = () => { location.hash = location.hash === '#dark' ? 'light' : 'dark'; };
  const sync = () => { set(location.hash ? location.hash === '#dark' : document.documentElement.dataset.start === 'dark'); bar.querySelectorAll('a').forEach((a) => (a.hash = location.hash)); };
  addEventListener('hashchange', sync); sync();
});
