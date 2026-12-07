# Asterwell — Project Overview

## Purpose and technology

Hospital website with a public directory, patient appointment booking, and staff scheduling.
**Synthetic demo only; not approved for real patient data or clinical use.**

- **Frontend:** Nuxt 4, Vue 3, JavaScript, shared CSS.
- **Backend:** Nuxt/Nitro server APIs; no Java or Spring Boot.
- **Data:** Zod validation; PGlite for development/testing; external PostgreSQL for production.
- **Tooling:** pnpm 9.14.2, ESLint, Node test runner, Playwright.
- **Runtime:** Node >=22.12; `.npmrc` selects Node 22.23.4 automatically for pnpm scripts.

## Architecture

Three independently built, **route-based microfrontends** share one browser origin.
This uses path-based routing, not runtime module federation.

```mermaid
flowchart TD
  Browser[Browser: localhost:3000] --> Gateway[Dev gateway / Production reverse proxy]
  Gateway -->|/| Public[Public Nuxt app :3000]
  Gateway -->|/patient/| Patient[Patient Nuxt app :3001]
  Gateway -->|/staff/| Staff[Staff Nuxt app :3002]
  Public -. extends .-> UI[Shared UI layer]
  Patient -. extends .-> UI
  Staff -. extends .-> UI
  Browser -->|same-origin /api/*| API[Public app: Nitro APIs]
  API --> Contracts[Shared validation contracts]
  API --> Services[Database services and security]
  Services --> DB[(PGlite / PostgreSQL)]
```

- Browse **http://localhost:3000/**; portals remain under `/patient/` and `/staff/`.
- Development routing uses the public app's `nitro.devProxy`, including assets and WebSockets.
- Production needs an external reverse proxy routing those same paths to three Node servers.
- Portals never access the database directly. Protected data loads client-side after session verification.

## Folder responsibilities and relationships

| Location                                 | Responsibility                                                                         |
| ---------------------------------------- | -------------------------------------------------------------------------------------- |
| `apps/public/app/`                       | Home, departments, doctor search, About, Contact                                       |
| `apps/public/server/api/[...path].js`    | Central API routing, cookies, CSRF, request handling                                   |
| `apps/public/server/plugins/hospital.js` | Database initialization, development migration/seeding, services, shutdown             |
| `apps/patient/app/`                      | Registration/login, own appointments, booking/cancellation                             |
| `apps/staff/app/`                        | Staff login, daily schedules, availability creation/deletion                           |
| `packages/ui/`                           | Shared Nuxt layer: components, branding, CSS, composables, date/error/redirect helpers |
| `packages/contracts/`                    | Shared Zod request schemas and service errors                                          |
| `packages/database/`                     | Connections, schema, transactions, business services, security, synthetic seeds        |
| `scripts/migrate.js`                     | Migration and optional demo-seeding entry point                                        |
| `tests/`                                 | Unit/integration tests; `tests/e2e/` contains browser tests                            |
| `deploy/nginx.conf`                      | Path-preserving reverse-proxy example; TLS is configured separately                    |

All three apps extend `packages/ui`. Frontend composables relate as
`usePortalSession` → `useAuth` → `useHospitalApi` → root `/api`.
The public backend uses `packages/contracts` to validate inputs and `packages/database` for business rules.

## Request and booking flow

1. A page calls `useHospitalApi`; same-origin session cookies accompany the request.
2. The API validates input, authenticates the user, and calls the authorized service.
3. Services run parameterized SQL/transactions and write audit events for mutations.
4. JSON responses use envelopes such as `{ user }`, `{ doctors }`, or `{ appointment }`; no credentials are returned.
5. Booking locks the patient and slot, rejects overlapping visits, and uses a database constraint to prevent double booking.
6. Cancellation retains history and releases the slot. Appointment display times are **UTC**.

## Database relationships

| Relationship / table               | Meaning                                                                                             |
| ---------------------------------- | --------------------------------------------------------------------------------------------------- |
| `departments` → `doctors`          | One department has many doctors                                                                     |
| `users` ↔ `doctors.user_id`        | Optional one-to-one link identifying a clinician's doctor profile                                   |
| `doctors` → `slots`                | One doctor has many availability slots                                                              |
| `users` → `appointments` ← `slots` | A patient books a slot; at most one confirmed appointment per slot, with cancelled history retained |
| `users` → `sessions`               | Multiple expiring/revocable sessions; only token hashes are stored                                  |
| `users` → `audit_events`           | Mutation actor, action, resource ID, and timestamp                                                  |
| `rate_limits`                      | Database-backed authentication counters keyed by hashed identifiers                                 |
| `schema_migrations`                | Applied schema versions; migrations are idempotent                                                  |

Development PGlite data persists in `.data/pglite/`; missing folders are created automatically.
Do not open the same on-disk PGlite directory from multiple processes or delete it while running.

## API groups

All paths start with `/api`. Mutation bodies are JSON; logout and cancellation send `{}`.

| Access                   | Method and path                                             | Purpose                                           |
| ------------------------ | ----------------------------------------------------------- | ------------------------------------------------- |
| Public                   | `GET /health`, `/departments`, `/doctors`                   | Readiness, directory, search/department filters   |
| Public                   | `GET /doctors/:id/slots?date=YYYY-MM-DD`                    | Available future times                            |
| Public                   | `POST /auth/register`, `/auth/login`                        | Patient registration and password sign-in         |
| Session                  | `GET /auth/me`; `POST /auth/logout`                         | Current account and session revocation            |
| Patient                  | `GET /appointments`; `POST /appointments` with `{ slotId }` | Own appointments and booking                      |
| Owner / authorized staff | `POST /appointments/:id/cancel`                             | Cancel an upcoming confirmed visit                |
| Staff                    | `GET /staff/schedule?date=YYYY-MM-DD&doctorId=...`          | Daily schedule; doctor filter is optional         |
| Staff                    | `POST /staff/slots`; `DELETE /staff/slots/:id`              | Create availability; remove future unbooked slots |

Errors use sanitized messages and HTTP status codes: validation 400, unauthenticated 401, forbidden 403,
missing resource 404, booking conflict 409, oversized request 413, rate limit 429, service failure 5xx.

## Security and roles

- **Patient:** public registration always creates a patient; can access only their own appointments.
- **Clinician:** limited to the doctor profile linked to their account.
- **Receptionist/admin:** clinic-wide scheduling; no public staff registration or account-management UI.
- Passwords use salted scrypt. Sessions use random opaque tokens, stored as SHA-256 hashes, with 24-hour expiry.
- Cookies are HttpOnly, SameSite=Lax, scoped to `/`, and Secure in production; logout revokes the stored session.
- Mutations require the configured Origin, `X-Requested-With: Asterwell`, and JSON where applicable.
- Authentication throttling is database-backed; request bodies are capped at 16 KiB.
- Authorization is server-enforced. Protected APIs/portal pages use no-store caching.
- Audit events exclude passwords, tokens, and full sensitive payloads.

## Setup, environment, and commands

Run `pnpm install`. If `.env` is absent, copy `.env.example` without overwriting existing settings.
Use a private session secret. Demo mode initializes synthetic departments, doctors, users, and future slots.

| Command           | Purpose                                                                                  |
| ----------------- | ---------------------------------------------------------------------------------------- |
| `pnpm dev`        | Start all three apps; browse `http://localhost:3000`                                     |
| `pnpm db:migrate` | Apply schema migrations                                                                  |
| `pnpm db:seed`    | Migrate and seed synthetic data; run before servers, never in production                 |
| `pnpm lint`       | JavaScript/Vue correctness checks                                                        |
| `pnpm test`       | Contracts, security, permissions, concurrency, startup, persistence, services            |
| `pnpm test:e2e`   | Desktop/mobile Chromium flows; requires `E2E_SYNTHETIC_ONLY=true` and installed Chromium |
| `pnpm build`      | Build each independent app into its `.output/` directory                                 |

**Environment:** `NUXT_SITE_URL` = browser origin; `NUXT_API_INTERNAL_URL` = internal API address
(reserved for server-side callers); `NUXT_SESSION_SECRET` = private security key;
`NUXT_DEMO_MODE` = synthetic-demo switch; `DATABASE_URL` = external PostgreSQL connection.
Keep `.env` and secrets out of version control; inject production variables at runtime.

Browser tests start fresh servers with isolated in-memory PGlite; stop existing dev servers first.
Backend tests cover patient/clinician isolation, concurrent booking, audit rollback, and startup.
Real PostgreSQL concurrency verification, manual accessibility review, and production acceptance are separate gates.

## Deployment and scope boundaries

- Production requires external PostgreSQL, HTTPS, a strong secret, and demo mode disabled; unsafe configuration fails closed.
- Apply migrations before startup. Build/supervise all three outputs and expose only the reverse proxy.
- Add managed secrets, backup/restore procedures, privacy-safe monitoring, and security/operational review.
- Clinical records, prescriptions, billing, messaging/notifications, and an admin management UI are not implemented.
- This project is not a compliance certification or approval to process real health information.

See [README.md](README.md) for detailed setup, synthetic demo accounts, and the production checklist.
