# FloodRoute architecture (Phase 1)

## Overview

```text
  Browser (React + Vite)                Express API                    Supabase
 ┌────────────────────────┐   HTTPS   ┌──────────────────────┐      ┌───────────────────┐
 │ pages, components      │ ────────► │ routes               │      │ PostgreSQL + RLS  │
 │ lib/api.js (API client)│  JSON     │  └ controllers       │ ───► │ Auth              │
 │ public values only     │ ◄──────── │     └ services       │ key: │ Storage           │
 └────────────────────────┘           │ middleware, config   │ service_role         │
                                      └──────────────────────┘      └───────────────────┘
```

The frontend and API are separate apps with separate deployments, so the API is the only place that holds secrets. The browser never receives the service-role key.

## Why this shape

- **Separate Express API** keeps privileged logic and secrets on the server, and lets later phases add validation, rate limiting and moderation in one place.
- **Vite + React Router** gives a fast single-page app. There is no Next.js or API routes, by design.
- **Supabase** provides PostgreSQL, Auth, Storage and Realtime without running our own database server.

## Server layering

```text
route  ->  controller  ->  service  ->  Supabase
(URL)      (HTTP only)     (business rules + data access)
```

- **Routes** map a URL and method to a controller. Nothing else.
- **Controllers** read the request, call a service and send the response. No business logic.
- **Services** hold the rules and talk to Supabase. They throw `AppError` for expected failures.
- **Middleware** handles cross-cutting work: logging, CORS, body parsing and the single error handler.
- Routers are registered in `server/src/routes/index.js`.

## Errors

Anything thrown reaches `middleware/errorHandler.js`, which always answers with:

```json
{ "status": "error", "error": { "code": "SOME_CODE", "message": "Plain-language explanation." } }
```

Unexpected errors are logged on the server and returned as a generic `INTERNAL_ERROR`, so internals never leak to the browser.

## Secrets and configuration

| Value | Where | Exposure |
| --- | --- | --- |
| `SUPABASE_SERVICE_ROLE_KEY` | `server/.env` | Secret. Never in `client/` |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | `server/.env` (and `client/.env` as `VITE_*` when the frontend needs Auth) | Public by design |
| `VITE_API_BASE_URL` | `client/.env` | Public |

Real `.env` files are git-ignored. Only `.env.example` files with placeholders are committed.

## Row Level Security approach

**Principle:** the database defends itself. Even if the API or a client had a bug, a browser key should not be able to read or change data it should not.

1. **RLS is enabled on every table** in `public`, in the same migration that creates the table.
2. **Deny by default.** A table with RLS enabled and no policy allows nothing. Policies add only what is needed.
3. **Least privilege on top of RLS.** Migrations `revoke all` from `anon` and `authenticated`, then grant only the needed operations, and use column-level grants where a column must not be user-editable (for example `profiles.role`).
4. **No broad public write access.** `anon` never writes. Signed-in users write only rows they own, and only if a later phase's policy says so.
5. **Privileged writes go through Express.** Moderation, role changes and admin actions use the service-role key inside services, after the server has authenticated the caller and checked their role. The service-role key bypasses RLS, so these checks live in server code.
6. **Policies use `(select auth.uid())`** so Postgres evaluates it once per query rather than per row.
7. **Every policy is tested.** `supabase/tests/phase1_rls_check.sql` is the pattern: run inside a transaction, impersonate roles with `set local role`, assert both what is allowed and what is blocked, then roll back.

### Phase 1 tables

| Table | `anon` | `authenticated` | Server (service role) |
| --- | --- | --- | --- |
| `areas` | read | read | full |
| `profiles` | none | read and update own row; update limited to `display_name`, `area_id` | full |

`profiles` rows are created by a trigger on signup and removed with the auth user, so browsers have no insert or delete rights.

### Rules for later phases

- New table in a migration -> `enable row level security` plus explicit policies and grants in that same file -> add checks to the RLS test file.
- Storage buckets are private unless there is a specific reason, with policies written like table policies.
- Realtime subscriptions rely on the same RLS policies, so no table is added to a publication until its policies are tested.
- Never edit an applied migration. Add a new one.

## Migrations

Files in `supabase/migrations/` are named `<timestamp>_<description>.sql` and applied in order, either by pasting into the SQL Editor or with `supabase db push`. Schema changes are never made by hand in the dashboard.
