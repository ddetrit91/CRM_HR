# State (2026-12-16)
- Not a git repo yet. Dev server: `npm run dev -- -p 3100` (config in .claude/launch.json).
- Done: login + 2 roles + employee admin + attendance (/me) + seed. Office plan (/office + admin editor /office/edit), clients, requests, mandatory arrival screen (/arrive). Leaflet + OSM tiles.
- Done: plan visuals redesign (structured generator, DeskTile, zone SVG furniture, scripts/regen-plan.ts). Tests: `npm test` (85).
- Done: positions. Table `positions` is the one shared store (kind plan|geo, source sim|sensor|phone), pruned after 7 days. API /api/positions (GET live <= 30 s, POST by Bearer POSITIONS_API_KEY or session self/geo/phone). Privacy in src/lib/position-rules.ts `mayRecord` and on read.
- Done: city map /map (src/app/(app)/map/page.tsx); /office shows live moving dots (poll 3 s).
- Simulator: `npm run sim` toggles on/off (pid data/sim.pid, log data/sim.log); `npm run sim -- on --demo`; `npm run sim -- off|status`; `npm run sim:reset` clears today's attendance + positions. Logic in src/lib/sim-movement.ts. Needs POSITIONS_API_KEY in .env.local; SIM_URL optional (default http://localhost:3100).
- Demo logins: .credentials.local.txt (git-ignored). Reset data: `npm run seed -- --reset`.
- Secrets: .env.local (SESSION_SECRET, POSITIONS_API_KEY). Template: .env.example (names only).
- Next: Excel report, MCP read-only endpoint, phone geolocation button UI (API ready), Lenis/parallax, tracks history (see task/todo.md).
