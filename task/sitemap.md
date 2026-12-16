# Sitemap

## Frontend
| Route | File | Access | Description |
|---|---|---|---|
| `/` | src/app/page.tsx | Public | Login (login + password), RU/UZ, theme toggle |
| `/me` | src/app/(app)/me/page.tsx | Auth | Arrive / leave with reason / return, own history (7 days) |
| `/dashboard` | src/app/(app)/dashboard/page.tsx | Auth | Who is where: cards with status and seat; admin also sees arrival, lateness, reason, reopen-day button |
| `/office` | src/app/(app)/office/page.tsx | Auth | Office plan: seats with owner and current status, free seats, own seat highlighted |
| `/employees` | src/app/(app)/employees/page.tsx | Auth | Employee list. Admin also sees logins and edit buttons |
| `/employees/new` | src/app/(app)/employees/new/page.tsx | Admin | Add employee |
| `/employees/[id]` | src/app/(app)/employees/[id]/page.tsx | Admin | Edit employee (name, position, login, seat, role, language, new password) |

## Backend (Server Actions in src/app/actions.ts; no REST API yet)
| Action | Access | Purpose |
|---|---|---|
| loginAction | Public | Check login + password (scrypt), create session cookie. 5 fails / 10 min per login -> block |
| logoutAction | Auth | Delete session |
| setLocaleAction | Public | Save ru/uz in cookie |
| attendanceAction | Auth (own day only) | arrive / return / leave (attendance-actions.ts) |
| reopenDayAction | Admin | Reopen today's finished day |
| saveEmployeeAction | Admin | Create / update employee, seat check, last-admin guard |

Planned (see SPEC.md): /office, /map, /clients, /requests, /reports, /admin/settings, /api/attendance/*, /api/reports/export, /api/mcp.
