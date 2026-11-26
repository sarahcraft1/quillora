# Supabase accounts and research storage

Updated November 26, 2026. This extends the existing Quillora V2 workspace. No starter page replaced the research application. No public deployment, paid service or new Supabase project is part of this integration.

## Modes and local configuration

The operator must explicitly choose `QUILLORA_AUTH_MODE=supabase`. Without that mode, existing local-development/Cloudflare-pilot behavior is preserved. Supabase mode never accepts the shared-local bypass. Production requires a canonical HTTPS `QUILLORA_PUBLIC_ORIGIN`; development allows exact localhost/127.0.0.1 HTTP origins.

Ignored `.env.local` contains the owner-provided project URL and publishable key, plus the selected mode and local origin. Only placeholders appear in `.env.example`. Never add service-role keys to browser configuration; the application uses the signed-in user's access token and database RLS. Supabase's optional agent-skill installer was not needed or installed.

Dependencies: `@supabase/supabase-js`, `@supabase/ssr`. The development-only PGlite dependency executes the actual PostgreSQL migration and RLS tests without provisioning a server. Node 24/npm and the lockfile remain authoritative.

## Authentication and access

- Browser/server helpers live under `utils/supabase/`. Middleware calls `getUser()` to validate and refresh cookies, copies refreshed cookies to both the downstream request and returned response, strips forged storage headers and sends private/no-store responses.
- Dynamic page and session/work API handlers independently call `getUser()`. Account ownership is derived from that verified user, never a form's owner ID, email string, cookie contents alone or unverified header.
- `/auth` offers email/password sign-in, sign-up with email confirmation, password recovery/update and local-device sign-out. Signing in/out performs a full navigation to avoid reusing the previous user's client workspace. `/auth/callback` exchanges one-use PKCE codes and redirects only to fixed internal destinations.
- Same-origin writes and canonical host checks remain required. Missing/malformed setup fails closed. Supabase mode is opt-in so a deployment cannot silently change identity providers.
- The owner approved setting the existing project's Site URL to `http://localhost:3046` and allowing exactly `http://localhost:3046/auth/callback` and `http://localhost:3046/auth/callback?flow=recovery`. These local settings are not public deployment configuration.
- Project Auth settings report email enabled, sign-up enabled and email confirmation required. No email-confirmation protection was disabled. Default mail delivery/limits still require real acceptance; custom SMTP was not provisioned.

## Storage and recovery contract

`db/migrations/002_research_workspaces.sql` adds one owner-keyed JSONB research document with a monotonically increasing revision and last mutation ID. It preserves the existing assignments/classes/saved-source/evidence structure instead of introducing unrelated models. Assignment notes, source notes, reading status, requirements and citations' source metadata are included. Original uploaded files and ephemeral citation title-case edits are not retained.

Four owner policies protect SELECT/INSERT/UPDATE/DELETE, RLS is enabled and forced, anonymous privileges are revoked and Auth-user deletion cascades to the owned document. `save_research_workspace` runs as the caller with a fixed empty search path, uses `auth.uid()` internally and locks the row while comparing revisions. Stale writes return a conflict. A repeated mutation ID with the same document returns the original result; a changed document with that ID is refused. No privileged service key is used.

Research loads from the cloud before editing is enabled. Confirmed saves update the cloud first and then attempt a browser recovery cache. A local cache/quota failure does not falsely report that a confirmed cloud save failed. An unavailable cloud, expired session, stale write or ambiguous network result never reports a successful save. Attempted changes remain exportable and retries reuse the mutation ID. A changed session blocks the old UI while retaining explicit recovery exports.

The cache key includes both project and verified user ID. Earlier unassigned/local/pilot data is never silently linked, uploaded or removed. Export it from its original origin/profile and explicitly Restore Research into the intended signed-in account; existing non-destructive merge/preview/conflict-copy rules remain. Do not automatically migrate every browser key.

Appearance preferences and Quick Notes remain separate per-user browser data and are not cloud-synced or included in academic backups. They retain existing behavior and error recovery. Browser caches/backups are unencrypted; separate browser profiles remain necessary on shared devices. Account deletion UI and automatic retention/backups are not provided by this change; an operator deleting an Auth user removes its cloud row, but cannot remotely erase browser copies or downloaded backups.

## Hosted migration evidence

The owner explicitly approved applying the migration to the existing project `lbwmipncxmjuqgszibhb`. SQL Editor reported success. A separate catalog query confirmed:

- RLS enabled: true; RLS forced: true.
- Owner policies: 4.
- Anonymous SELECT privilege: false.
- Anonymous save-function EXECUTE privilege: false.

An anonymous REST read after migration returns HTTP 401 / SQL code 42501 (permission denied). No real research or student data was queried. No Canvas table migration was applied. Canvas personal-token connections remain prohibited in production and are not offered in Supabase mode.

## Verification and remaining acceptance

The existing suite and new checks cover local/pilot regression behavior, cloud hydration on a fresh browser, legacy-data separation, user/project namespace separation, cloud revisions, idempotent retry after a lost reply, conflict preservation, local-cache quota failure, initial-load failure, changed-session recovery exports, forged headers, no-store redirects and same-origin/host enforcement.

The actual SQL runs in disposable PostgreSQL with synthetic Auth roles/users. Tests assert A/B read/write/delete isolation, owner-reassignment rejection, anonymous rejection, malformed-document rollback, revision conflicts, idempotency and Auth-user deletion cascade. This validates SQL behavior, not hosted email delivery or a complete real sign-in lifecycle.

The production build/TypeScript check and rendered account page are checked separately in the task report. Existing hook warnings are recorded, not suppressed. Before any public deployment, finish real account confirmation/login/logout/recovery, email delivery, two independent browser/account cloud workflows, expired-session/key refresh, multi-device conflict recovery and hosted request limits/retention. Set a reviewed HTTPS origin and exact callbacks for that deployment; do not reuse local-only settings or disable RLS to make tests pass.


## Final local checkpoint — November 26

- Full suite: 276 passed, zero failed/skipped.
- Production build: passed, including type checking; two preserved hook warnings in Canvas reader/research desk.
- Runtime npm audit: zero findings.
- Actual loopback production server: with the local HTTP origin, all protected pages/APIs return 503/no-store, even with forged identity/middleware headers; health returns 200. A local-only configuration cannot silently become a public production deployment.
- Supabase-mode anonymous development HTTP: root redirects to `/auth`; work/session/search APIs return 401; health returns 200.
- The configurable production access script is prepared in `tests/supabase-production.mjs`; its valid HTTPS-origin runtime scenario still needs a suitable test configuration. Middleware unit tests cover that configuration's anonymous/forged/host/origin decisions.
- Rendered account entry/signup inspected on the desktop and at 375px; input outlines were corrected during visual review. Full theme/device acceptance remains open.
- Live hosted account creation/confirmation, login/logout/recovery and two-account application cloud acceptance still require user-controlled test accounts. No password was requested in chat, no test account was fabricated and no confirmation-email safeguard was disabled.
- No push, merge, public deployment, paid provisioning or new Supabase project.


## Live account acceptance — November 26

The owner signed in privately through the local application; no password or session token was requested, copied or logged. The workspace loaded from the authenticated account.

A clearly labeled synthetic assignment, `Quillora cloud verification — test only`, was created in an initially empty account. Verified through the real UI: assignment/question creation; saved assignment notes; pasted/confirmed APA/source-count/date requirements; live Crossref discovery; a source saved/linked to the assignment; formatted APA and MLA citation copying; one manually checked requirement; and a source-attributed evidence note. The checkbox UI reflects a save only after the cloud confirms it, so browser automation's immediate checked-state assertion initially ran ahead of the network; a subsequent read confirmed success without a duplicate click.

After a full reload the assignment, source, checked requirement and source note remained. An independent authenticated read of `/api/work` confirmed revision 8, one saved source, the checked requirement, the synthetic assignment note and the source note. The read reported only test-result booleans/counts, not user identifiers, tokens or private research. The test assignment remains labeled in the account; it was not deleted or mixed with pre-existing research.

Two misleading browser-only note messages were corrected after this live test. Appearance and Quick Notes remain correctly described as browser-local. Live two-account/multi-device isolation, password recovery/email delivery, logout/revocation and long-running session refresh remain separate acceptance work; SQL owner-isolation and stale-session tests are passing but do not certify those live flows. No public deployment or GitHub synchronization was performed.
