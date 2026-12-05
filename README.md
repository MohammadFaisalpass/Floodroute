# FloodRoute

FloodRoute shows **reported** flood conditions on roads and routes. It does **not** guarantee that any road or route is safe.

This repository is at **Phase 1: Foundation & Architecture**: a runnable monorepo with a separate Express API and React app, connected to Supabase. Feature work (map, reports, routes, places, auth) arrives in later phases.

| Layer | Technology |
| --- | --- |
| Frontend (`/client`) | React, Vite, React Router, Tailwind CSS |
| Backend (`/server`) | Node.js, Express (JavaScript, ES modules) |
| Data | Supabase (PostgreSQL, Auth, Storage, Realtime) |

## Prerequisites

- Node.js **20.19 or newer** (developed on Node 22; `.nvmrc` is included)
- npm 10 or newer
- A free [Supabase](https://supabase.com) account (only needed for the database step)

## Quick start

```bash
git clone <your-repo-url> floodroute
cd floodroute

npm install                       # installs both apps (npm workspaces)

cp server/.env.example server/.env
cp client/.env.example client/.env

npm run dev                       # API on :4000, web app on :5173
```

Open <http://localhost:5173>. The home page has a **Server connection** card that should say *Server is reachable*. You can also check the API directly:

```bash
curl http://localhost:4000/api/health
```

The API runs without Supabase credentials. Fill them in when you reach [Connect Supabase](#connect-supabase).

## Commands

Run these from the repository root.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the API and the web app together |
| `npm run dev:server` / `npm run dev:client` | Starts one of them on its own |
| `npm run build` | Builds the web app into `client/dist` |
| `npm start` | Starts the API in production mode |
| `npm test` | Runs server tests, then client tests |
| `npm run test:server` / `npm run test:client` | Runs one suite |

## Folder structure

```text
floodroute/
├── client/                      React + Vite + Tailwind app
│   ├── .env.example             VITE_API_BASE_URL (public values only)
│   └── src/
│       ├── components/          Layout, Navbar, LoadingState, ErrorState, ...
│       ├── hooks/               useAsync, usePageTitle
│       ├── lib/api.js           Reusable API client (base URL, timeout, errors)
│       ├── pages/               Home, Map, Report, Routes, Places, Login, Admin, NotFound
│       └── test/                Vitest tests
├── server/                      Express API
│   ├── .env.example             Server-only configuration and secrets
│   ├── src/
│   │   ├── app.js               Builds the Express app (used by tests too)
│   │   ├── server.js            Starts listening, handles shutdown
│   │   ├── config/              env, CORS, Supabase client
│   │   ├── routes/              URL -> controller wiring only
│   │   ├── controllers/         Thin request/response handlers
│   │   ├── services/            Business logic (and database access)
│   │   ├── middleware/          Request logging, 404, central error handler
│   │   └── utils/               AppError, asyncHandler
│   └── tests/                   Node test runner tests
├── supabase/
│   ├── migrations/              SQL migrations (run in filename order)
│   └── tests/                   SQL checks, including the RLS check
├── docs/architecture.md         Architecture and the RLS approach
└── README.md
```

## Environment variables

Real values go in `server/.env` and `client/.env`. Both are git-ignored. Only the `*.example` files are committed, and they contain placeholders only.

### Server (`server/.env`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `NODE_ENV` | no | `development` (default), `production` or `test` |
| `PORT` | no | API port. Default `4000` |
| `CLIENT_ORIGIN` | yes in production | Frontend origin(s) allowed by CORS, comma-separated. Default in development: `http://localhost:5173` |
| `JSON_BODY_LIMIT` | no | Max JSON body size. Default `100kb` |
| `SUPABASE_URL` | for database | Supabase Project URL |
| `SUPABASE_ANON_KEY` | optional now | Public anon key (reserved for user-scoped calls in later phases) |
| `SUPABASE_SERVICE_ROLE_KEY` | for database | **Secret.** Bypasses RLS. Server only |

### Client (`client/.env`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | no | API base URL. Default `http://localhost:4000` |

Anything starting with `VITE_` is bundled into the browser. Never put the service-role key, or any secret, in `client/`.

## API

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health` | Liveness check. Returns `status`, `service`, `environment`, `timestamp`, `uptimeSeconds`, `supabaseConfigured` |
| `GET /api/health/db` | Confirms the server can reach Supabase and that the Phase 1 migration was applied. Returns `503` with a clear code until then |

Every error uses the same JSON shape:

```json
{ "status": "error", "error": { "code": "NOT_FOUND", "message": "Route GET /api/nope was not found." } }
```

Codes in use: `NOT_FOUND`, `INVALID_JSON`, `PAYLOAD_TOO_LARGE`, `CORS_ORIGIN_DENIED`, `SUPABASE_NOT_CONFIGURED`, `DATABASE_SCHEMA_MISSING`, `DATABASE_UNAVAILABLE`, `INTERNAL_ERROR`.

Also in place: request logging (morgan), security headers (helmet), CORS limited to `CLIENT_ORIGIN`, and a JSON body size limit.

## Connect Supabase

You perform these dashboard steps yourself. Dashboard labels change over time, so look for the nearest match.

1. **Create a project** at <https://supabase.com/dashboard> and wait for it to finish provisioning.
2. **Find the Project URL and keys.** Open *Project Settings* and look under **API** / **API Keys**:
   - **Project URL** looks like `https://<project-ref>.supabase.co`
   - **anon / public key** (newer projects may call it the *publishable* key) is safe to expose in browsers
   - **service_role key** (newer projects may call it the *secret* key) is secret. Server only
3. **Fill in `server/.env`:** `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
4. **Apply the migration**, using one of:
   - *SQL Editor (simplest):* open *SQL Editor*, paste the contents of `supabase/migrations/20261108000000_phase1_foundation.sql`, and run it.
   - *Supabase CLI:* `npx supabase login`, `npx supabase link --project-ref <project-ref>`, then `npx supabase db push`.
5. **Run the RLS check:** paste `supabase/tests/phase1_rls_check.sql` into the SQL Editor and run it. It rolls back, so it keeps no data. A successful run ends with the notice `All Phase 1 RLS checks passed`. A failed expectation raises `FAIL: ...`.
6. **Restart the API** and open <http://localhost:4000/api/health/db>. Expect `{"status":"ok","database":"connected", ...}`.

Rule for schema changes: add a new file in `supabase/migrations/` (never edit one that has already been applied, and never change the schema by hand in the dashboard).

### What the Phase 1 migration creates

- `public.areas`: geographic reference data. Readable by everyone, writable only by the server. No data is seeded.
- `public.profiles`: one row per auth user, created automatically on signup. A user can read and edit only their own row, and can never change their own `role`.
- Helper functions and triggers for `updated_at` and profile creation.

### RLS approach

RLS is on for every table, browsers get the minimum privileges, and all privileged writes go through the Express server using the service-role key after it has authorised the request. There is no broad public write access. The full approach, and the rules every later phase must follow, are in [docs/architecture.md](docs/architecture.md#row-level-security-approach).

## Testing

```bash
npm test
```

- **Server (7 tests):** health response, JSON 404, malformed JSON (400), oversized body (413), CORS allowed/denied, `/api/health/db` without credentials (503).
- **Client (18 tests):** every route renders, landing page disclaimer, server status success/error/retry, mobile menu aria state, API client behaviour.
- **Database:** `supabase/tests/phase1_rls_check.sql` (run in Supabase, see above).

## Manual verification checklist

- [ ] `npm install` finishes from a fresh clone with no errors
- [ ] `npm run dev` starts both apps; the API prints its CORS origin
- [ ] <http://localhost:4000/api/health> returns JSON with `"status": "ok"`
- [ ] <http://localhost:4000/api/nope> returns JSON with `"code": "NOT_FOUND"`
- [ ] <http://localhost:5173> loads and the Server connection card says *Server is reachable* (browser console has no CORS error)
- [ ] Every nav link works: Home, Map, Report, Routes, Places, Login, Admin
- [ ] At phone width, the **Menu** button opens and closes the navigation
- [ ] The home page says FloodRoute shows reported conditions and does not guarantee a safe route
- [ ] `git status` shows no `.env` file; `server/.env.example` and `client/.env.example` contain placeholders only
- [ ] After the Supabase steps: `/api/health/db` returns `connected` and the RLS check prints `All Phase 1 RLS checks passed`

## Troubleshooting

- **Browser shows a CORS error, or the API returns `CORS_ORIGIN_DENIED`:** `CLIENT_ORIGIN` must exactly match the page's origin (scheme, host, port). `localhost` and `127.0.0.1` are different origins.
- **Vite says port 5173 is in use:** stop the other process. The port is fixed on purpose because the API only accepts that origin.
- **`/api/health/db` returns `DATABASE_SCHEMA_MISSING`:** the credentials work but the migration has not been applied yet.
- **`/api/health/db` returns `DATABASE_UNAVAILABLE`:** re-check `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.

## Known limitations (Phase 1)

- Pages other than Home are placeholders. The Admin page is not protected yet (access control comes in a later phase).
- No authentication flow, no feature tables and no real area, shelter or hospital data. Nothing here is seeded with real facility data.
- The `Atkinson Hyperlegible` font loads from Google Fonts. Without internet access the app falls back to the system font.
- There is no linter or CI yet.
