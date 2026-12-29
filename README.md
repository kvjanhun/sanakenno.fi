# Sanakenno

**Sanakenno** ([sanakenno.fi](https://sanakenno.fi)) is a Finnish daily honeycomb word game built as an agent-first TypeScript monorepo. Each daily puzzle presents seven Finnish letters around a mandatory center letter, using a curated word list derived from the Institute for the Languages of Finland's (*Kotus*) **Nykysuomen sanalista** under CC BY 4.0.

## Highlights

- **Daily Rotation & Archive:** New puzzle every midnight in `Europe/Helsinki`, with server-locked future slots, playable archive history, streak tracking, milestones, and multi-tier achievements.
- **Offline-Ready PWA:** Built with `vite-plugin-pwa` + Workbox (`NetworkOnly` on `/api/*`) and bounded local caching of active puzzles for seamless offline reopen.
- **Passwordless Cross-Device Sync:** Optional anonymous Bearer sessions with monotonic stats/state reconciliation, 6-digit pairing codes, and EU email transfer links via Resend.
- **Type-Safe End-to-End Stack:** Shared pure domain rules and Zod schemas flow cleanly from Turso (libSQL) / SQLite (Kysely) through Hono RPC (`hc<AppType>`) into React 19 + TanStack Query.

## Workspace Architecture

| Package | Path | Responsibility |
| :--- | :--- | :--- |
| `@sanakenno/shared` | `packages/shared` | Pure Finnish scoring, ranks, streaks, achievements, Kotus lemma links, theme IDs, and shared Zod schemas (zero I/O). |
| `@sanakenno/server` | `packages/server` | Hono API + `@hono/zod-validator` routes, Kysely dual-engine layer (Turso libSQL in production, `better-sqlite3` elsewhere), edge security middleware, and SPA serving. |
| `@sanakenno/web` | `packages/web` | React 19 + Vite PWA + Tailwind CSS 4 player game UI, Zustand stores, TanStack Query, and typed `apiClient`. |
| `@sanakenno/admin` | `packages/admin` | Lazy-loaded `#/admin` puzzle curation, scheduling, suggestion workbench, analytics UI, and typed `admin-client.ts`. |

## Quickstart

```sh
pnpm install
pnpm run dev           # Starts Hono API (:3001, auto-seeds empty local SQLite dev DB) + Vite Web (:5173)
pnpm run admin:session # Opens an admin session in the local dev DB and prints its cookie
pnpm run check:agent   # Format + Typecheck + ESLint + Architecture Fitness + Unit/Integration + Build
```

## Production Deployment

Sanakenno runs on **Google Cloud Run** with a managed **Turso (libSQL)** database. Every push to `main` deploys to production, and same-repo pull requests get their own staging preview. Hosting settings, secrets, and runtime behavior are documented in [PROJECT_MAP.md §3](PROJECT_MAP.md#3-production-runtime--database-persistence).

## Documentation & Licenses

- **Architecture & Domain Invariants:** [PROJECT_MAP.md](PROJECT_MAP.md)
- **Agent Operating Rules:** [AGENTS.md](AGENTS.md)
- **Roadmap & Specs:** [specs/00-backlog.md](specs/00-backlog.md)
- **Open Source & Data Attribution:** [OPEN_SOURCE_LICENSES.md](OPEN_SOURCE_LICENSES.md)
