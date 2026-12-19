# State (2026-12-16)
- Dev server: `npm run dev -- -p 3100` (config in .claude/launch.json).
- Done: login + 2 roles + employee admin + attendance (/me) + seed. Office plan (/office + admin editor /office/edit), clients, requests, mandatory arrival screen (/arrive). Leaflet + OSM tiles.
- Done: plan visuals redesign (structured generator, DeskTile, zone SVG furniture, scripts/regen-plan.ts). Tests: `npm test` (85).
- Done: positions. Table `positions` is the one shared store (kind plan|geo, source sim|sensor|phone), pruned after 7 days. API /api/positions (GET live <= 30 s, POST by Bearer POSITIONS_API_KEY or session self/geo/phone). Privacy in src/lib/position-rules.ts `mayRecord` and on read.
- Done: city map /map (src/app/(app)/map/page.tsx); /office shows live moving dots (poll 3 s).
- Simulator: `npm run sim` toggles on/off (pid data/sim.pid, log data/sim.log); `npm run sim -- on --demo`; `npm run sim -- off|status`; `npm run sim:reset` clears today's attendance + positions. Logic in src/lib/sim-movement.ts. Needs POSITIONS_API_KEY in .env.local; SIM_URL optional (default http://localhost:3100).
- Demo logins: .credentials.local.txt (git-ignored). Reset data: `npm run seed -- --reset`.
- Secrets: .env.local (SESSION_SECRET, POSITIONS_API_KEY). Template: .env.example (names only).
- Next: MCP read-only endpoint, phone geolocation button UI (API ready), tracks history (see task/todo.md).

## Сейчас: редизайн готов (2026-12-17)
Ветка `design/opus-redesign`, точка отката — коммит `04a2eca`. Стиль «Свет в офисе» на всех страницах, правила и токены в `DESIGN.md`.
- Макет: `OfficeScene.tsx` (+ `scene-furniture.tsx`, `useWalkers.ts`), геометрия `src/lib/iso.ts`, комнаты и стены `src/lib/rooms.ts`. Картинка плана загружена -> `FlatPlan.tsx`.
- Шкала дня: `src/lib/timeline.ts` + `DayTimeline.tsx` (/me, /reports).
- Имитатор обходит стены (нужен перезапуск, если был включён).
- Проверять живую картину без порчи данных: копия БД через `DATABASE_URL=file:...`.
- Поверх стиля: шрифты Onest + Unbounded, вход с прокруткой дня (`OfficeDay`), переходы страниц, отклики (`Toaster`, `SubmitButton`, `ConfirmDialog`), поиск, нижняя панель на телефоне. Правила — `DESIGN.md`, раздел 3. Тесты: 116, сборка проходит (2026-12-19).
- Сотрудники имеют пол (`gender`): мужские и женские портреты. На карте: машина при выезде на заявку, пешеход на обеде и по личным делам.
- Редизайн закоммичен локально, на GitHub не отправлен. `AGENTS.md` создаётся сам, в git не класть.
