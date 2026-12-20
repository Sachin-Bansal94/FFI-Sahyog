# Progress | 17 December 2026

Target submission is December 20 at 20:00 IST. Preserve the existing Sydney deployment.

## Implemented locally

- Integrated the inherited React shell and eleven missing screens with the API. Vite reads three public identifiers from the ignored CDK outputs.
- Added permission-scoped analytics, case access checks, throttling, explicit future-contact consent and case-specific referral checks.
- Protected seeded identities and the seed marker. Disabled legacy bulk cleanup because existing rows lack reliable ownership markers. Test setup only creates a fresh local table.
- Added synthetic Chrome coverage in scripts/browser.ts. See TESTING.md for the live identity and local data boundary.

## Verified

- 31 tests passed in five suites using DynamoDB Local. Workspace TypeScript and Vite production build passed.
- Existing Sydney Cognito MFA and deployed /me passed for two enrolled demo roles. Browser session restoration, sign out and volunteer route restrictions passed.
- Local browser workflows passed for two-unit Bloodline including escalation, in-app notification, acceptance, claim, outcome, external donor and verification. Historical camp preview and import passed.
- Local Winter workflow passed for community, collection, requirement, approval, recommendation, reservation, assignment, acceptance, partial delivery, completion and verification. Impact showed two verified units and two distributed items.
- A read-only template comparison showed four updated functions under SahayogApp. The data, authentication and hosting stacks had no differences.

## Local Baseline Check | 19 December 2026 (rohit/testing-improvements)

- Branch `rohit/testing-improvements` verified clean before setup. Node `v24.4.1`, npm `11.4.2`, Java `OpenJDK 17.0.7` (Temurin).
- `npm.cmd ci` succeeded (440 packages installed).
- `npm.cmd run typecheck` passed (`shared`, `backend`, `infrastructure`, `frontend`).
- `npm.cmd run build` passed (`frontend/dist` built in 4.04s; note `cdk-outputs.json` is absent locally, so `VITE_*` runtime identifiers are not populated in the bundle).
- Local test isolation verified by code inspection (`vitest.config.ts`, `tests/globalSetup.ts`, `tests/helpers.ts`, `backend/src/lib/db.ts`, `backend/src/lib/phone.ts`): tests target `http://127.0.0.1:18543` with dummy credentials, `SahayogTest`, `HMAC_KEY`, and stubbed AWS side effects.
- **Verified:** Against fresh in-memory DynamoDB Local v3.3.2 (`127.0.0.1:18543`, `sharedDb`), `npm.cmd test` passed all **5 test files / 31 tests** (0 failed) in **11.45s** total (`bloodline`: 14/14 in 6456ms, `winter`: 6/6 in 678ms, `security`: 5/5 in 550ms, `import`: 3/3 in 232ms, `admin`: 3/3 in 139ms). No live AWS resources were accessed.

## Phase 3.1 Targeted Bug Fixes | 19 December 2026 (rohit/testing-improvements)

- Fixed Winter recommendation UI lookup in `frontend/src/pages/Winter.tsx` (`x.requirementId === l.lineId` instead of `r.id`).
- Fixed camp listing double-reversal in `backend/src/services/camps.ts` (removed `.reverse()` after `forward: false` so camps sort newest date first).
- Added backend regression tests in `tests/winter.test.ts` (verifies API lines are keyed by `lineId`, not `r.id`; note: does not render `Winter.tsx` directly) and `tests/import.test.ts` (verifies newest-first camp ordering).
- `npm.cmd run typecheck` and `npm.cmd run build` passed.
- `npm.cmd test` against fresh DynamoDB Local v3.3.2 passed **5 test files / 33 tests** (0 failed) in **11.59s** (+2 over the 31-test baseline).

## Phase 3.2 Data Integrity & Notification Reliability | 19 December 2026 (rohit/testing-improvements)

- Reproduced both bugs live against local `SahayogTest` before fixing.
- `backend/src/services/winter.ts`: Added `requireWinterAssignee` (strongly consistent read verifying existence, `ACTIVE` status, and `ADMIN` or `WINTER` module access) and a transactional `tCheck` guard against concurrent deactivation/module removal in both `reserveStock` (when `assigneeId` is set) and `assignTask`.
- `backend/src/services/cases.ts`: Updated `assignVolunteer` to commit the conditional responder `tPut` and `activityOp` in one `transact()`. Only `r.failed.includes(0)` returns `{ assigned: false, alreadyAssigned: true }` without writing duplicate activity or calling `notify()`; any other transaction failure throws `CONFLICT`.
  - **Note on reassignment notifications:** Because `notify()` uses the fixed deterministic key `case:${caseId}:assign:${userId}`, reassigning a volunteer after `DECLINED` updates the responder and appends a new `ASSIGNED` activity entry, but does **not** create a new unread notification or outbox email (logged as `outbox exists` in test output).
- Added regression tests in `tests/winter.test.ts` (invalid/inactive/non-Winter assignees leave stock, requirement, and tasks untouched; valid Winter volunteer and Admin succeed) and `tests/bloodline.test.ts` (concurrent & repeated assignment idempotency, reassignment after `DECLINED`).
- `npm.cmd run typecheck` and `npm.cmd run build` passed.
- `npm.cmd test` against fresh DynamoDB Local v3.3.2 passed **5 test files / 35 tests** (0 failed) in **13.31s** (+2 over the 33-test Phase 3.1 count, +4 over the 31-test baseline).

## Phase 3.2/3.3 Assignment Generations, Signed Cursors & Donor Pagination | 19 December 2026 (rohit/testing-improvements)

- `backend/src/services/cases.ts`: Added persistent `assignSeq` fenced in `assignVolunteer`'s transaction condition (`attribute_not_exists(assignSeq)` supported for legacy records). Initial assignment uses `case:${caseId}:assign:${userId}` and reassignments use `:v${nextSeq}`, delivering fresh unread notifications with zero duplicate `outbox exists` warnings.
- `backend/src/lib/phone.ts`, `backend/src/lib/db.ts`: Exported `hmacKey()` and added HMAC-SHA256 cursor signing/verification (`encodeCursor`/`decodeCursor`) using `timingSafeEqual` and scope binding (`${index ?? 'TABLE'}:${pk}:${forward}`). Malformed, unsigned, tampered, or wrong-scope cursors return HTTP `400`.
- `backend/src/services/donors.ts`: Pushed `availability`/`category` filters into DynamoDB (`skBegins`/`FilterExpression`) and implemented lookahead (+1) pagination for case-insensitive `text` search so filtered queries never return empty trailing pages or skip matching donors.
- Added regression tests in `tests/bloodline.test.ts` (reassignment `:v2` + legacy record), `tests/security.test.ts` (400 on malformed/unsigned/tampered/wrong-scope and mismatched-filter cursors), and `tests/import.test.ts` (multi-page filtered donor search).
- Bound donor pagination cursors (`backend/src/lib/db.ts`, `backend/src/services/donors.ts`) to normalized `bloodGroup`, `category`, `availability`, and `text` (`needle`) filters; verified `400` on mismatched filters and `200` on normalized equivalent.
- `npm.cmd run typecheck` and `npm.cmd run build` passed (`frontend/dist` built in 4.47s).
- `npm.cmd test` against fresh DynamoDB Local v3.3.2 passed **5 test files / 38 tests** (0 failed) in **11.92s** (`bloodline` 15/15, `winter` 8/8, `security` 7/7, `import` 5/5, `admin` 3/3; +7 over the 31-test baseline). Zero `outbox exists` warnings during `Volunteer assignment idempotency`.
- **Known issue (documented, not fixed in this batch):** If `notify()` fails after `assignVolunteer`'s transaction commits `RESP#`, a retry sees `status === 'PENDING'` and returns `{ assigned: false, alreadyAssigned: true }` without retrying notification delivery (no `ASGNNOTIFY` reconciliation sweep exists yet).

## Local Offline Browser Testing | 19 December 2026 (rohit/testing-improvements)

- Executed via isolated loopback-only Playwright + Google Chrome harness against DynamoDB Local (`127.0.0.1:18543`, `SahayogTest`) with synthetic fixtures and mocked Cognito localStorage tokens (**no live AWS accessed; no production code or lockfile modified**). `playwright-core` was installed temporarily outside the repo and removed after the run.
- **Passed:**
  - **Synthetic demo banner:** Visible on desktop (`1280×800`) and mobile (`390×844`).
  - **Winter Requirements:** Non-zero recommendations displayed accurately (`7 recommended` for `Sweater · L`, `6 recommended` for `Stationery kit · NA`, `5 recommended` for `Jacket · KIDS`); Reserve stock modal pre-filled `7` matching the clicked requirement.
  - **Blood Camps:** Verified newest-first order in Chrome (`E2E Camp Newest` < `E2E Camp Middle` < `E2E Camp Oldest`).
  - **Bloodline Case Workspace:** Admin assignment, mobile volunteer acceptance, ranked donor claim (phone revealed to claimant only), live activity feed, and fresh `:v2` reassignment notification (`2` notifications visible in `/notifications`).
  - **Desktop & mobile layout:** Zero horizontal overflow on desktop overview and mobile case workspace.
  - **Console & network health:** `0` console errors and `0` failed API requests (with harness `window.global = window` shim).
- **Harness note (Donor Registry pagination):** All `52` unique `E2E Donor 00..51` records were reachable across pages (`page 1`: 50 items total, `page 2`: 50 items); duplicate names across pages in the screenshot run were caused by repeated fixture inserts from earlier aborted harness runs in the same in-memory table.
- **Real dev-server finding:** `vite dev` threw `ReferenceError: global is not defined` (from `amazon-cognito-identity-js`) because `frontend/vite.config.ts` lacks `define: { global: 'globalThis' }`. Left unchanged for this batch.
- **Not verified here (live AWS required):** Real Cognito login/TOTP MFA enrollment, deployed API Gateway JWT authorizer, EventBridge scheduled escalation, and SES email delivery.

## Remaining

- Deployment and writes to live demo data require approval. See DEPLOYMENT.md.
- Verify the published SPA, role boundaries and service integrations in Sydney. Browser tests did not exercise live scheduled escalation or SES. New-user MFA enrollment and member lifecycle actions still need browser verification.
- Finish mobile visual review across remaining screens, demo video and submission materials.
