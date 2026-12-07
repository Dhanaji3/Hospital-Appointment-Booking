# Asterwell hospital website

Nuxt 4 / Vue 3 microfrontends in a JavaScript-only pnpm workspace. The public
website, patient portal, and staff portal are separate applications on **one
origin**, routed by path. All `/api/*` endpoints live in the public application.

For a concise architecture, relationship, API, and command reference, see
[Project overview](PROJECT_OVERVIEW.md).

**Demonstration software, synthetic data only.** This project is not certified,
is not a clinical system, and is not approved or ready for real protected health
information (PHI). Clinical records, prescriptions, billing, and medical messaging
are outside this release. It is not for medical emergencies.

## Local development

Requirements: **Node.js 22.12+**, **pnpm 9.14.2**. From the repository root:

1. `pnpm install`
2. `cp .env.example .env` (PowerShell: `Copy-Item .env.example .env`). **Do not
   overwrite an existing `.env`.** Keep it local and out of version control.
3. Replace the example session-secret placeholder with at least 32 cryptographically
   random bytes. Never reuse development secrets in another environment.
4. `pnpm db:seed` to migrate and create the development-only synthetic directory,
   users, and future appointment slots. Do this before starting the servers, not
   while another process is using the embedded database. In development demo mode,
   the public server also migrates and seeds idempotently during initialization.
5. `pnpm dev` to start all three Nuxt applications.

Use the gateway, **http://localhost:3000**, for every browser flow. Do not mix
`localhost` and `127.0.0.1`: origins and session-cookie behavior differ.

| Application                        | Browser path through gateway | Internal development upstream |
| ---------------------------------- | ---------------------------- | ----------------------------- |
| Public website and centralized API | `/`, `/doctors`, `/api/*`    | `localhost:3000`              |
| Patient portal                     | `/patient/`                  | `127.0.0.1:3001`              |
| Staff portal                       | `/staff/`                    | `127.0.0.1:3002`              |

The root `pnpm dev` command supervises the three servers. In development the
public app proxies the portal paths; production needs an external reverse proxy.
Patient and staff apps must keep their respective `/patient/` and `/staff/` Nuxt
base URLs. This is path-based composition, not a subdomain or cross-origin setup.

### Environment (names only; never commit secrets)

| Variable                | Purpose                                                                                                               |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`          | External PostgreSQL connection URL. Empty is allowed only for local embedded development storage.                     |
| `NUXT_SITE_URL`         | Canonical browser-facing origin, locally `http://localhost:3000`; production must use HTTPS.                          |
| `NUXT_API_INTERNAL_URL` | Trusted server-to-server address of the public app, locally `http://localhost:3000`. Not a second browser API origin. |
| `NUXT_SESSION_SECRET`   | Strong private session secret, at least 32 random bytes; replace the example placeholder.                             |
| `NUXT_DEMO_MODE`        | `true` only for isolated development/demo use; **false in production**.                                               |

The apps' development/build scripts read the root `.env`; database scripts use
Node's `--env-file-if-exists=.env`. Production start processes need explicitly injected
runtime variables from a secret manager; do not assume `.env` is read on start.

Embedded **PGlite is development/test only**, stored locally under `.data/pglite/`.
Never share its on-disk directory between processes, use it for production, or
treat it as proof of external PostgreSQL concurrency behavior. Use external
PostgreSQL and verify migrations, constraints, transactions, and locking there
before deployment. Keep databases and credentials separate per environment.

### Synthetic development accounts

After explicit development seeding, the shared demo password is `DemoCare!2026`:

| Synthetic email                 | Intended access           |
| ------------------------------- | ------------------------- |
| `patient@demo.asterwell.test`   | Patient portal            |
| `staff@demo.asterwell.test`     | Staff scheduling          |
| `clinician@demo.asterwell.test` | Linked clinician schedule |

These are public demonstration credentials, **not production defaults**. Never
seed them into production or enable demo mode against a real patient database.

## Checks

- `pnpm lint` — ESLint flat configuration, JavaScript and essential Vue correctness
  rules; generated directories are excluded. Dense templates are not reformatted.
- `pnpm test` — the separately maintained Node unit/integration suite.
- `pnpm build` — build each of the three Nuxt apps.
- `pnpm exec playwright install chromium --no-shell` — one-time browser provisioning on a
  developer machine or CI image (not an application dependency install).
- `pnpm test:e2e` — browser suite described below.

### Browser tests: isolated synthetic environment only

The suite starts all three development servers with a **fresh in-memory PGlite
database**, demo seeding enabled, and external database connections overridden to
empty. No developer database is reused. Explicitly acknowledge synthetic-only use
before running the browser suite:

- PowerShell: `$env:E2E_SYNTHETIC_ONLY = 'true'`, then `pnpm test:e2e`.
- POSIX shell: `E2E_SYNTHETIC_ONLY=true pnpm test:e2e`.

The gateway is pinned to `http://localhost:3000`; there is no remote base-URL
override. Stop existing development servers first: Playwright deliberately refuses
to reuse them, then starts the existing `pnpm dev` script. The gateway's
`/api/health` probe waits for database initialization; portal navigation verifies
the upstreams. Provision Chromium before invoking this suite. Tests use the full
Chromium browser's new headless mode, without requiring the separate headless
shell download or disabling TLS verification.

`tests/e2e/` covers public doctor search/filter/empty results, patient registration
and sign-in, doctor-slot booking, appointment cancellation and sign-out, and a
patient's denied access to staff data. Tests use actual UI/API flows, accessible
roles/labels, isolated browser contexts, unique `@demo.asterwell.test` accounts,
and seed-provided future slots, not mocked happy-path responses. It also covers
staff availability creation/deletion, clinician scope, CSRF, invalid requests,
and request-size limits. Desktop Chromium
and mobile Chromium run with **one worker**, no full parallelism, and no automatic
retries of mutations. If a later assertion fails, cleanup attempts to cancel only
that scenario's booking; all synthetic accounts and audit history are discarded
when the test server stops. Do not delete `.data/` while a development server is
running; it is unrelated to the browser suite's in-memory database.

Tracing, screenshots, and video are disabled by default because authenticated
pages and password inputs can appear in artifacts. Any opt-in debugging artifacts
must remain synthetic, access-restricted, short-lived, and out of version control.
These smoke tests do not replace backend authorization/concurrency tests,
accessibility review, security assessment, or production acceptance testing.

## Production topology and routing

1. Provision **external PostgreSQL**, a least-privilege application role, and
   separately controlled migration credentials. No embedded production fallback.
2. Set `NODE_ENV=production`, `NUXT_DEMO_MODE=false`, the canonical HTTPS origin,
   trusted internal API address, strong private session secret, and database URL.
   Use deployment secret injection rather than checked-in files.
3. Apply `pnpm db:migrate` once per release using the production configuration
   supplied securely to that script (injected environment variables take precedence;
   a local `.env` is optional and must never be in source control). **Never run
   `db:seed` in production.**
4. Run `pnpm build` in the controlled build environment with demo mode disabled.
   Start each independently supervised output with its own `PORT` and
   `HOST=127.0.0.1` (or an isolated private network address):

   | Output                                  | Port   |
   | --------------------------------------- | ------ |
   | `apps/public/.output/server/index.mjs`  | `3000` |
   | `apps/patient/.output/server/index.mjs` | `3001` |
   | `apps/staff/.output/server/index.mjs`   | `3002` |

   Each output is a Node server (`node <output path>`). Provide runtime secrets
   securely; only the public API service needs database/session credentials.
   Do not expose upstream ports publicly or run `nuxt dev` in production.

5. Route one HTTPS origin through a reverse proxy. `deploy/nginx.conf` is a
   standalone **local HTTP routing sample** on loopback `:8080`, not a complete
   production ingress. It assumes Linux's `/etc/nginx/mime.types`; adapt that
   include, the example hostname, and upstream addresses for your environment,
   and run Nginx's configuration validation before reload.

The sample preserves the entire URI: `/patient/*` goes to port 3001,
`/staff/*` to 3002, `/api` and `/api/*` exclusively to 3000, and everything else
(including `/_nuxt/*`) to 3000. No trailing slash on `proxy_pass` is intentional:
`/patient/_nuxt/*` and `/staff/_nuxt/*` must retain their prefixes. Do not replace
this with an extension-based asset location that sends all JavaScript to public.
The proxy preserves the request origin and session cookies; never rewrite the
shared session cookie to a portal-only path. Protected APIs and portal pages
must not be cached by Nginx, a CDN, or a service worker.

### TLS is configured outside the routing sample

Before exposing this service, configure certificates, renewal, HTTPS-only
redirects, supported TLS protocols, and HSTS in your deployment-managed ingress.
Either adapt this Nginx server to terminate TLS, or place its loopback listener
behind a **trusted** TLS-terminating local edge. The sample uses `$scheme` for
`X-Forwarded-Proto`; behind a TLS edge this must be changed to the verified
external scheme (for a TLS-only trusted edge, `https`), not an unchecked
client-supplied header. Preserve the canonical external Host, constrain trusted
proxy addresses, and ensure the edge cannot be bypassed. Secure cookies and
same-origin/CSRF checks must be verified through the final HTTPS ingress.

Production must **fail closed** if demo mode is enabled, the session secret is
missing/placeholder/weak, or the database URL is absent/unavailable. Verify those
negative startup/request paths as release gates; do not work around failures by
enabling demo mode. This document states deployment requirements, not a claim that
all production gates have already been independently verified.

## Production release checklist — not a certification

- [ ] Security and regulatory/privacy review for the actual jurisdiction, hosting,
      contracts, retention requirements, and intended use; explicit approval before
      handling any PHI. No claim of HIPAA/GDPR certification or clinical readiness.
- [ ] External PostgreSQL TLS, network isolation, least privilege, pool/connection
      budgets across replicas, migration rollback/forward plan, tested uniqueness and
      concurrent booking/slot-management behavior on real PostgreSQL.
- [ ] Encrypted automated backups, retention/access controls, point-in-time recovery
      where required, and a **practiced restore** with documented RPO/RTO.
- [ ] Managed secrets, separate environment keys, rotation/revocation procedures,
      no demo users/default passwords, and verified fail-closed configuration.
- [ ] Shared durable sessions and **database-backed rate limiting** with atomic
      updates and cleanup across every instance. Never rely on per-process memory
      counters for multi-instance auth protection. Test abuse limits across replicas.
- [ ] Verified server-side RBAC, clinician scope, patient isolation, CSRF/origin
      policy, logout/session expiry, no shared caches, and secure HttpOnly cookies.
- [ ] TLS/renewal, trusted forwarded headers, private upstreams, dependency review,
      patching, process supervision, health probes, graceful deployment and recovery.
- [ ] Privacy-preserving monitoring/alerting for availability, errors, database
      capacity, rate limits and authorization failures. **No PHI in logs**, traces,
      analytics, URLs, crash dumps, or metrics labels; no passwords/session cookies.
      Nginx access logs are disabled in the sample; separately design redacted,
      access-controlled operational/audit telemetry with explicit retention.
- [ ] Accessibility (including keyboard/mobile and assistive technology), load,
      incident-response, audit-access and disaster-recovery reviews; signed release
      acceptance. Passing local smoke tests alone does not satisfy these gates.
