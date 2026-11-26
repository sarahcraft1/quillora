# Beta stabilization — November 25, 2026

> Superseded for Supabase status by [the November 26 account/storage integration](SUPABASE_AUTH_STORAGE.md). The earlier audit below is retained as historical evidence.

This continues the existing V2 application. It is a local beta candidate, not an approved public multi-user release. Canvas OAuth, personalization additions and AI features are deferred by the current task.

## Repository and GitHub check

- GitHub main: `21f4a49`; citation PR #6 remains open/draft at `c758ba0`; V2 PR #7 remains open/draft at `74fa9d8`. V2 includes citation PR #6's commits. Neither PR was merged or marked ready.
- The actual existing V2 checkout was clean at `a7e8421` before these changes, one unpublished commit ahead of PR #7. That PostgreSQL TLS fix was preserved before beta changes. An older Quillora checkout was also found; it was not treated as the current product.
- Git fetch and public GitHub API reads succeeded. The connected GitHub app needs reauthentication. Latest remote V2 validate checks failed; local success does not change that remote status.
- GitHub's deployments API returned an empty list. No verified hosted Quillora URL or host configuration was found. This does not prove that no manually configured host exists.

## Supabase check

The owner identified project `lbwmipncxmjuqgszibhb`. Its gateway responds; unauthenticated auth-health requests return HTTP 401 requiring an API key. The signed-in dashboard shows `quillora-development`, Free/Nano, status `Coming up...`, GitHub `Waiting for project...`, and disabled database/authentication navigation. No backups are listed. These observations do not establish working auth, migrations, tables or owner policies.

The repository has no Supabase client, configured Supabase environment, public sign-up/login, research tables or cloud research persistence. The optional PostgreSQL adapter is for Canvas credentials/snapshots, not a Supabase research account system. No database change, credential creation or paid provisioning was performed.

## Targeted changes

- Refuse personal-token Canvas configuration in production even when all connection variables are supplied. Preserve the reader code and imported research. Production status remains unavailable; connect/refresh/disconnect cannot reach the vault through the normal runtime configuration. Approved OAuth is deferred.
- Include the existing `public/` assets in the runtime container. The former image omitted the V2 buddy/decorative assets.
- Repair V2 navigation in recovery/workflow tests; scope citation style controls to the citation dialog and checklist assertions to the rubric. Preserve the original assertions for data loss, races, style independence, clipboard recovery and export/restore.
- Stub only the optional Canvas status in unrelated desk/storage harnesses so offline academic tests do not produce unrelated network alerts. Canvas's own tests remain separate.
- Remove a personal workstation path from the existing redesign guide and correct README's outdated Canvas-first status.
- Pin Next.js and its matching ESLint configuration to `15.5.29`, preserving the existing major version and updating the lockfile. This addresses the runtime findings from the [official November security release](https://nextjs.org/blog/november-2026-security-release).
- Extend production access smoke coverage to both Canvas endpoints and test that production token configuration cannot reach credential storage.

## Verification

Baseline: 265 tests, 248 passed and 17 failed. The failures were obsolete navigation/selectors, unrelated unstubbed optional-service alerts and a documentation privacy assertion. After repairs, all 265 existing tests passed. An additional production-token regression was then added. After the security patch, the full suite passed: **266/266**, no skipped tests.

The production build passed, including TypeScript checking. The final Next.js 15.5.29 build also passed, and the expanded production HTTP access smoke passed again against that build. Two existing hook warnings remain in `canvas-reader.tsx` and `research-desk.tsx`.

Live integration passed: valid PDF/DOCX rubric uploads (200), malformed PDF (422), unsupported file (400), missing upload/invalid search inputs, three Crossref searches (24 records each), and metadata comparison against original DOI records. Fixture refresh was not enabled.

Real Chromium workflow on an isolated loopback origin: create assignment, save question, live academic search, save/link source, copy APA and MLA with formatted-copy success, paste/confirm rubric, manually check a requirement, save a source-attributed note and reload. Assignment/source/note persistence was observed. The automated workflow additionally verifies PDF extraction, citation clipboard output and non-destructive JSON backup restore.

Rendered Scholarly evidence layout inspected at 320px and 375px, plus the normal desktop-sized workspace. This is not the complete theme/device matrix or physical-device acceptance. No responsive styling changed.

Production HTTP smoke passed without Access credentials, with the development bypass variable deliberately set: unauthorized pages/APIs, forged identity and middleware headers are denied; only health is public. Real Access sign-in/key rotation and two hosted identities are not verified.

Docker daemon is unavailable, so the image asset-copy fix has source review but no rebuilt-container acceptance. Existing synthetic isolation/session/backup tests passed; no live Supabase RLS or SQL test is claimed.

## Dependency audit

Initial audit: seven moderate findings, including the runtime Next.js package. After updating to 15.5.29: six moderate findings remain in development-only TypeScript ESLint/minimatch tooling, zero high/critical findings and no runtime package findings in the full audit. No forced or major tooling upgrade was applied. These findings remain tracked rather than describing the dependency tree as vulnerability-free.

## Deployment path and remaining gates

1. Wait for the identified Supabase project to become usable, then inspect its existing schema, migrations, Auth URL configuration and access policies before any changes. Supply its publishable key through ignored local/provider configuration; never put privileged service keys in the browser or chat. Use a provider connection or secure configuration for privileged access if needed.
2. Public multi-user release requires implemented server-verified account sessions, login/logout/recovery, explicit local-data migration choices, account deletion, and tested independent-user storage. Test two real synthetic users plus anonymous requests and stale sessions. Browser namespaces alone do not provide cloud ownership isolation.
3. A smaller private pilot can use the existing Cloudflare Access gate with browser-local work, but requires an identified Node/container host compatible with 10 MB uploads, exact HTTPS origin, issuer/audience/email allowlist, verified host protection, actual login/isolation/revocation tests and export/rollback checks. Select a free/approved host; do not provision paid resources.
4. Rebuild/test the container, finish mobile/theme acceptance, verify provider request limits and private logging, and resolve dependency findings before calling deployment stable. Preserve the old hostname/profile's browser research through explicit backups.
5. Synchronize reviewed local changes to the existing V2 draft PR when authorized; retain citation PR #6 separately. Observe GitHub CI after synchronization. No merge, public exposure, invitations or billing changes have been performed.

The next dependency is a usable Supabase project and an identified hosting target, followed by account/isolation implementation and live acceptance. A project URL alone does not complete that integration.
