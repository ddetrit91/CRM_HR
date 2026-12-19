# Tech stack
Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · next-intl (cookie `locale`, no URL prefix) · motion · jose (JWT session cookie) · @libsql/client (SQLite file data/office.db) · Node crypto scrypt · Vitest · tsx.
Node 20.20 on Windows. Leaflet + OpenStreetMap tiles on /map and client/request pickers (no key, NEXT_PUBLIC_TILE_URL to change source). Office plan: percent-based layout, SVG zone furniture. Positions: table `positions` in the same SQLite file. Simulator: tsx scripts (scripts/sim*.ts). Reports: ExcelJS. Fonts: Onest + Unbounded (next/font).
Security: src/proxy.ts (CSP nonce), src/lib/security-headers.ts, request-guard.ts, rate-limit.ts, session-store.ts (table `sessions`). Site listens on 127.0.0.1 only.

База (2026-12-19): Neon Postgres 18 через `pg` (src/lib/pg-client.ts); локально и в тестах — libsql/SQLite. Файлы: Neon Object Storage (`@aws-sdk/client-s3`). Фоновые задачи: Neon Functions + cron trigger (neon.ts).
