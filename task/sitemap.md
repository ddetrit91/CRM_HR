# Sitemap

## Frontend
| Route | File | Access | Description |
|---|---|---|---|
| `/` | src/app/page.tsx | Public | Login (login + password), RU/UZ, theme toggle |
| `/me` | src/app/(app)/me/page.tsx | Auth | Arrive / leave with reason / return, own history as day timelines |
| `/dashboard` | src/app/(app)/dashboard/page.tsx | Auth | Who is where: sentence, live office model, list by status with room or seat; admin also sees arrival, lateness, reason, reopen-day button |
| `/arrive` | src/app/(app)/arrive/page.tsx | Employee | Mandatory arrival screen: own desk + "Я пришёл"; every employee page redirects here until arrival is marked |
| `/office` | src/app/(app)/office/page.tsx | Auth | Office plan: isometric model (or uploaded picture), people walking live (poll every 3 s), desk list |
| `/map` | src/app/(app)/map/page.tsx | Auth (employee: requireWorking) | City map (Leaflet + OSM): live people outside the office, office marker, open request pins |
| `/office/edit` | src/app/(app)/office/edit/page.tsx | Admin | Plan editor: upload picture, click to add desks (number + PC), draw zones, assign employees, random plan |
| `/clients` | src/app/(app)/clients/page.tsx | Admin | Clients: name, phone, address, request count |
| `/clients/new`, `/clients/[id]` | src/app/(app)/clients/... | Admin | Add / edit client; address picked on an OpenStreetMap map |
| `/requests` | src/app/(app)/requests/page.tsx | Auth | Requests with status chips + executor filter (admin); inline assign (admin); employee sees only own |
| `/requests/new` | src/app/(app)/requests/new/page.tsx | Admin | New request (`?client=` preselects client) |
| `/requests/[id]` | src/app/(app)/requests/[id]/page.tsx | Admin / executor | Admin edits; executor changes status; map of the visit address |
| any unknown URL | src/app/not-found.tsx, src/app/(app)/not-found.tsx | Public / Auth | Page not found; src/app/(app)/error.tsx shows a failure with retry |
| `/employees` | src/app/(app)/employees/page.tsx | Auth | Employee list. Admin also sees logins and edit buttons |
| `/employees/new` | src/app/(app)/employees/new/page.tsx | Admin | Add employee |
| `/employees/[id]` | src/app/(app)/employees/[id]/page.tsx | Admin | Edit employee (name, position, login, seat, role, language, new password) |

## Backend (Server Actions in src/app/actions.ts)
| Action | Access | Purpose |
|---|---|---|
| loginAction | Public | Check login + password (scrypt), create session cookie. 5 fails / 10 min per login -> block |
| logoutAction | Auth | Delete session |
| setLocaleAction | Public | Save ru/uz in cookie |
| attendanceAction | Auth (own day only) | arrive / return / leave (attendance-actions.ts) |
| reopenDayAction | Admin | Reopen today's finished day |
| savePlanAction / regeneratePlanAction | Admin | Save whole layout (validated); replace with random plan of 11 desks (src/app/office-actions.ts) |
| arriveAction | Employee | "Я пришёл" on /arrive: stores time, redirects to /me (src/app/attendance-actions.ts) |
| saveClientAction / saveRequestAction | Admin | Create / update client, request (src/app/crm-actions.ts) |
| assignRequestAction | Admin | Assign or clear executor; status follows (new<->assigned) |
| setMyRequestStatusAction | Executor | Own request: assigned / in_progress / done |
| saveEmployeeAction | Admin | Create / update employee, seat check, last-admin guard |

## API (/api/*)
| Method | Route | File | Access | Purpose |
|---|---|---|---|---|
| GET | /api/office-plan/image | src/app/api/office-plan/image/route.ts | Auth | Plan picture (png/jpg/webp), private cache |
| POST, DELETE | /api/office-plan/image | src/app/api/office-plan/image/route.ts | Admin | Upload (<= 5 MB, type by file signature) / remove picture |
| GET | /api/positions | src/app/api/positions/route.ts | Auth | Latest live position per person whose day is open, fresh <= 30 s |
| POST | /api/positions | src/app/api/positions/route.ts | `Authorization: Bearer POSITIONS_API_KEY` (sensors/simulator, any person) or session (self only, kind geo, source phone) | Record points (plan or geo); Origin check; max 100 points, body <= 64 KB |

Page `/reports` (src/app/(app)/reports/page.tsx, admin): choose dates, button «Скачать Excel», today's timelines of all employees.
API `GET /api/reports/export?from=YYYY-MM-DD&to=YYYY-MM-DD` (src/app/api/reports/export/route.ts, admin only, ≤366 дней): .xlsx, листы «Сводка» и «По дням» (на языке интерфейса).

Planned (see SPEC.md): /admin/settings, /api/mcp.
