# State (2026-12-16)
- Site: `npm run build`, then `npm run start -- -p 3100` (launch.json: office-crm-live); for development `npm run dev -- -p 3100` (office-crm). Expose only the built site, never dev.
- Done: login + 2 roles + employee admin + attendance (/me) + seed. Office plan (/office + admin editor /office/edit), clients, requests, mandatory arrival screen (/arrive). Leaflet + OSM tiles.
- Done: plan visuals redesign (structured generator, DeskTile, zone SVG furniture, scripts/regen-plan.ts). Tests: `npm test` (85).
- Done: positions. Table `positions` is the one shared store (kind plan|geo, source sim|sensor|phone), pruned after 7 days. API /api/positions (GET live <= 30 s, POST by Bearer POSITIONS_API_KEY or session self/geo/phone). Privacy in src/lib/position-rules.ts `mayRecord` and on read.
- Done: city map /map (src/app/(app)/map/page.tsx); /office shows live moving dots (poll 3 s).
- Simulator: `npm run sim` toggles on/off (pid data/sim.pid, log data/sim.log); `npm run sim -- on --demo`; `npm run sim -- off|status`; `npm run sim:reset` clears today's attendance + positions. Logic in src/lib/sim-movement.ts. Needs POSITIONS_API_KEY in .env.local; SIM_URL optional (default http://localhost:3100).
- Demo logins: .credentials.local.txt (git-ignored). Reset data: `npm run seed -- --reset`.
- Secrets: .env.local (SESSION_SECRET, POSITIONS_API_KEY). Template: .env.example (names only).
- Mini-map on /dashboard for the admin: MiniMap.tsx, /api/office-dots, src/lib/office-dots.ts; polling is shared in usePolling.ts.
- City map /map: CityMap.tsx, /api/city-map, src/lib/city-map.ts (people with status out only; no fresh GPS = listed, not drawn).
- MCP server: `npm run mcp` (mcp-server/, 127.0.0.1:3200/mcp, key MCP_API_KEY in .env.local, client config .mcp.json). See mcp-server/README.md.
- Following by phone: employee Тимур Азимов (`phone_tracking`=1, scripts/add-tracked.ts), PhoneTracker.tsx in the layout, /track + src/lib/track.ts. Phone needs https: `npm run tunnel` (tools/cloudflared.exe, git-ignored, sha256 checked), Ctrl+C stops it. DB copy before the change: data/backup/.
- Security audit fixed (2026-12-19, see memory/decisions.md, «Защита сайта»), 157 tests. DB copy before it: data/backup/office-before-security.db. Forms without scripts: fixed (never `action.bind` while rendering; use a hidden `id`, src/lib/form-id.ts).
- Next: try with a real phone, tracks history (see task/todo.md).

## Сейчас: редизайн готов (2026-12-17)
Ветка `design/opus-redesign`, точка отката — коммит `04a2eca`. Стиль «Свет в офисе» на всех страницах, правила и токены в `DESIGN.md`.
- Макет: `OfficeScene.tsx` (+ `scene-furniture.tsx`, `useWalkers.ts`), геометрия `src/lib/iso.ts`, комнаты и стены `src/lib/rooms.ts`. Картинка плана загружена -> `FlatPlan.tsx`.
- Шкала дня: `src/lib/timeline.ts` + `DayTimeline.tsx` (/me, /reports).
- Имитатор обходит стены (нужен перезапуск, если был включён).
- Проверять живую картину без порчи данных: копия БД через `DATABASE_URL=file:...`.
- Поверх стиля: шрифты Onest + Unbounded, вход с прокруткой дня (`OfficeDay`), переходы страниц, отклики (`Toaster`, `SubmitButton`, `ConfirmDialog`), поиск, нижняя панель на телефоне. Правила — `DESIGN.md`, раздел 3. Тесты: 116, сборка проходит (2026-12-19).
- Сотрудники имеют пол (`gender`): мужские и женские портреты. На карте: машина при выезде на заявку, пешеход на обеде и по личным делам.
- Редизайн закоммичен локально, на GitHub не отправлен. `AGENTS.md` создаётся сам, в git не класть.

## База на Neon (2026-12-19)
- DATABASE_URL в .env.local указывает на Neon (проект damp-mode-17016514, ветка CRM_HR; ветки production нет). Без postgres-адреса приложение работает с SQLite (так идут тесты). data/office.db остался как копия до переноса.
- Картинка плана — в приватном бакете `uploads`. Функция `cleanup` (functions/cleanup.ts) раз в сутки удаляет старые точки и сеансы. `neon deploy --env .env.local`.
- Перенос демо-данных: `npm run db:to-neon` (выполнен). Открытый вопрос: задержка до us-east-2 (страницы 1,5–3 с).
