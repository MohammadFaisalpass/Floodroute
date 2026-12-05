# FloodRoute Phase 2: Authentication & Core Reporting

Order followed: **Backend → Frontend → Database** (migration file written last, but it must be
**applied first** when you run the app, since the API needs the tables).

## What was added

| Area | File | Purpose |
|---|---|---|
| Backend | `server/src/lib/supabase.js` | anon / service-role / per-user Supabase clients |
| | `server/src/lib/geo.js` | haversine + bounding box for duplicate detection |
| | `server/src/middleware/requireAuth.js` | verifies bearer token with Supabase Auth (`requireAuth`, `optionalAuth`) |
| | `server/src/middleware/upload.js` | multer (memory, 5 MB, 1 file) + image magic-byte check |
| | `server/src/middleware/rateLimit.js` | per-user (10 / 15 min) and per-IP limiters |
| | `server/src/validators/report.validator.js` | coordinates, depth, description, timestamp validation |
| | `server/src/services/report.service.js` | duplicate check, photo upload, insert (through RLS), signed URLs |
| | `server/src/controllers/reports.controller.js` | HTTP layer: 201 / 400 / 409 |
| | `server/src/routes/reports.routes.js` | `POST /api/reports`, `GET /api/reports/:id` |
| | `server/tests/*.test.js` | unit + route tests, plus an opt-in RLS integration test |
| Frontend | `client/src/lib/supabaseClient.js`, `lib/api.js` | Supabase Auth client (anon key only), API helpers with upload progress |
| | `client/src/context/AuthContext.jsx` | session state, signUp / signIn / signOut, persistence |
| | `client/src/components/ProtectedRoute.jsx`, `AuthNav.jsx`, `LocationPicker.jsx` | route guard, login/logout nav, map pin picker |
| | `client/src/pages/Login.jsx`, `Signup.jsx`, `Report.jsx`, `ReportDetail.jsx` | auth + report UI |
| Database | `supabase/migrations/20261113000000_phase2_auth_reports.sql` | profiles, reports, view, indexes, RLS, storage bucket + policies |

## 1. Install dependencies

```bash
# server/
npm install @supabase/supabase-js multer express-rate-limit
npm install -D supertest

# client/  (react-leaflet 4 is for React 18; use react-leaflet 5 if you are on React 19)
npm install @supabase/supabase-js react-router-dom react-leaflet@4 leaflet
```
Skip anything you already have from Phase 1 (e.g. `react-router-dom`, a map library).
Add to `server/package.json` scripts: `"test": "node --test"`.

## 2. Environment variables

Merge `server/.env.example` and `client/.env.example` into your existing files, then create the real
`.env` files. **Never** put `SUPABASE_SERVICE_ROLE_KEY` in the client. If Phase 1 already uses other
variable names, change them in `server/src/lib/supabase.js` and `client/src/lib/supabaseClient.js`.

## 3. Apply the database migration

Option A (Supabase CLI): `supabase link --project-ref <ref>` then `supabase db push`.
Option B (no CLI): Dashboard → SQL Editor → paste the migration file → Run.

Then, in the dashboard:
1. **Storage**: confirm bucket `report-photos` exists and is **Private**.
2. **Authentication → Providers → Email**: for local development you may turn off "Confirm email" so signup logs in immediately. Leave it on for production (the UI handles both).
3. **Authentication → URL Configuration**: add your client URL (e.g. `http://localhost:5173`) as Site URL / redirect URL.

If your Phase 1 migrations already created a `profiles` or `reports` table with a different shape,
`create table if not exists` will skip it and later statements may fail. Tell me and I'll write an
`alter table` migration instead.

## 4. Wire it into your app

Server (`server/src/app.js` or wherever Express is created):
```js
import reportsRouter from './routes/reports.routes.js';
// app.set('trust proxy', 1);   // only if behind a proxy/load balancer (needed for correct per-IP limits)
app.use('/api/reports', reportsRouter);
```
Make sure your CORS config allows the `Authorization` header and your client origin.

Client (`main.jsx` / `App.jsx`):
```jsx
import { AuthProvider } from './context/AuthContext.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AuthNav from './components/AuthNav.jsx';   // put inside your header
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
import Report from './pages/Report.jsx';
import ReportDetail from './pages/ReportDetail.jsx';

// wrap the app:  <BrowserRouter><AuthProvider> ... </AuthProvider></BrowserRouter>
<Route path="/login" element={<Login />} />
<Route path="/signup" element={<Signup />} />
<Route path="/report" element={<ProtectedRoute><Report /></ProtectedRoute>} />
<Route path="/reports/:id" element={<ReportDetail />} />
// Your public map route stays UNWRAPPED (no ProtectedRoute).
```
For the public map, read from the `public_reports` view (safe fields only, no `user_id`):
`supabase.from('public_reports').select('*')`.

## 5. Run and test

```bash
cd server && npm run dev      # your Phase 1 dev command
cd client && npm run dev
cd server && npm test         # unit + route tests (no Supabase needed)

# Optional, real-database RLS tests. Use a DEV project, never production:
RUN_RLS_TESTS=true SUPABASE_URL=... SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... npm test
```

## 6. API reference

`POST /api/reports` (requires `Authorization: Bearer <access_token>`), JSON or `multipart/form-data`
with optional `photo` file field. Fields: `latitude`, `longitude`, `depth_category`
(`ankle|knee|waist|unknown`), optional `description` (≤ 500), optional `observed_at`
(ISO 8601 with timezone, not future, within 24 h), optional `confirm_duplicate=true`.

| Status | Meaning |
|---|---|
| 201 | `{ report }` created |
| 400 | `validation_error` (with `details[]`), `invalid_file_type`, `invalid_file_content`, `invalid_json` |
| 401 | missing/invalid/expired token |
| 409 | `duplicate_report` (same user, within 50 m, last 10 min). Resend with `confirm_duplicate=true` to override |
| 413 | photo larger than 5 MB |
| 429 | rate limited |

`GET /api/reports/:id` is public for approved, unexpired reports (owners can also read their own).
Returns a 1-hour signed photo URL when a photo exists.

## 7. Design decisions you should know about

- **Writes go through RLS.** The server creates a per-request Supabase client from the user's JWT, so
  the database and storage policies are actually enforced for inserts and uploads. The service-role key is
  used only to read a report by id and to sign photo URLs.
- **No self-approval.** `INSERT` is granted per column; clients cannot set `status`, `expires_at`,
  `created_at` or `id`. There is no `UPDATE` grant on `reports`.
- **Public data via a view.** RLS is row-level, so `public_reports` (approved + unexpired, no `user_id`,
  no storage path) is how anonymous users read data. Anonymous users have no access to the `reports` table.
- **Reports default to `status = 'approved'`** and expire after 6 hours, since there is no moderation
  workflow yet. If you want review first, change the column default to `'pending'` in a new migration.
- **Photos** live in a private bucket at `<user_id>/<server-generated-uuid>.<ext>`; clients never choose paths.

## 8. Known limitations

- Rate limiting is in-memory (per server instance); use a shared store if you scale out.
- The duplicate check is application-level, so two simultaneous requests could both pass it.
- Photo EXIF metadata (which can include GPS coordinates) is **not stripped** yet.
- Deleting a report row does not delete its photo from Storage (no delete endpoint yet).
- No `GET /api/reports` list endpoint; the map should use the `public_reports` view.
- OpenStreetMap's public tile server has a usage policy. Use a tile provider for production traffic.

## 9. Manual verification checklist

- [ ] Sign up a new user, log in, refresh the page: still signed in.
- [ ] Log out, then open `/report`: redirected to `/login`.
- [ ] `curl -X POST http://localhost:5000/api/reports -H 'Content-Type: application/json' -d '{"latitude":22.3,"longitude":91.8,"depth_category":"knee"}'` returns 401.
- [ ] Submit a report with a photo while logged in: success screen shows a reference ID; the row exists in `reports`; the file exists in the private `report-photos` bucket under your user id folder.
- [ ] Try latitude `95`, depth `neck`, a malformed `observed_at`, a `.txt` file, and a >5 MB image: each is rejected with a clear message.
- [ ] Deny the browser location prompt: the amber notice appears and clicking the map still lets you submit.
- [ ] Submit twice at the same spot: the duplicate warning appears; "Submit anyway" creates the second report.
- [ ] Logged out, the public map still loads.
- [ ] With two users, confirm user B cannot delete/update user A's report (run the RLS integration test or try via the SQL editor with `set role authenticated`).
