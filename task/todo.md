# Todo

## Done
- [x] CLAUDE.md, PRD.md, SPEC.md
- [x] Skeleton: Next.js + Tailwind v4 + next-intl (ru/uz) + light/dark theme
- [x] Login by login/password (scrypt hash), signed session cookie, two roles
- [x] Admin: add / edit employees (name, position, login, seat, role, language, password)
- [x] Seed: 1 admin + 5 fictional employees, random office plan; passwords in .credentials.local.txt

## Next
- [x] Attendance: arrive / leave with reason / return, lateness (09:00 + 5 min), admin reopen, demo requests
- [x] Office plan page + admin editor (picture upload, desks with PC number, zones, employees, random plan of 11 desks)
- [x] Clients (name, phone, address on map) and requests (4 statuses, executor, due date), filters, assignment, demo data (Tashkent)
- [x] City map page /map (people outside the office, office marker, request pins) and points only while day is open (Leaflet + OSM already used for client address)
- [x] Positions API /api/positions (GET live, POST by API key or session), single `positions` table, 7-day prune
- [x] Movement simulator (`npm run sim`, `sim:reset`), live moving dots on /office (poll 3 s)
- [x] Plan visuals redesign: structured generator (big rooms top, small rooms bottom, entrance passage), DeskTile, zone SVG furniture, scripts/regen-plan.ts; tests 85
- [x] Excel report (Сводка + По дням) — page /reports, API /api/reports/export
- [ ] MCP read-only endpoint
- [ ] Phone geolocation button (navigator.geolocation -> POST kind geo; API ready, UI not built)
- [x] Parallax / scroll-driven effects (no Lenis, see decisions)
- [ ] Tracks history page

## Редизайн (ветка design/opus-redesign)
- [x] Сохранить версию до редизайна (коммит 04a2eca)
- [x] PRD и SPEC сверены с кодом
- [x] DESIGN.md и три варианта в design/variants
- [x] Пользователь выбрал «Свет в офисе» (17.12.2026)
- [x] Переделать сайт в выбранном стиле, проверить скриншотами
- [x] Современный слой: шрифты, параллакс, переходы; понятные отклики, поиск, меню на телефоне, страницы «не найдено» и «сбой»
