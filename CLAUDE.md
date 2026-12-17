# FFI Sahayog — AWS Winter Hacks 2026

Winter-resilient humanitarian ops platform for Fast Forward India (IIT ISM Dhanbad): **Bloodline** (emergency blood coordination, build first) + **Winter Essentials** (blankets/clothes/stationery, build after Bloodline is stable).
Source of truth: `docs/PRODUCT_SPEC.md`. Do not duplicate it here. Progress/resume point: `docs/PROGRESS.md`.

## Deadlines
- Never add automated AI co-author trailers, including Claude, Codex, Anthropic or OpenAI. Preserve human attribution and disclose AI assistance in README.md and the submission writeup.
Event window Dec 17 2026 08:00 IST → Dec 20 midnight IST. Internal target Dec 20 20:00 IST. Demo video ≤ 3 min (YouTube, public/unlisted, AWS must be visible). Writeup must list AI tools used. Commit history must be genuine and within event dates.

## Layout
`frontend/` React+TS+Vite+Tailwind+shadcn · `backend/` Lambda handlers + domain logic · `infrastructure/` CDK (TS) · `shared/` zod schemas/types · `tests/` · `scripts/` (seed, bootstrap admin) · `docs/`

## Commands (PowerShell, Windows — do not assume bash)
Filled in as scaffolding lands: `npm run build|test|lint` per workspace, `npx cdk deploy`, `npm run seed`.

## Engineering invariants (full list: spec §16)
- One active reservation per canonical donor, GLOBAL key `DLOCK#<donorId>`; call lease (15 min) is enforced by timestamp in the condition expression, never by TTL. A CONFIRMED lock is never taken over. Stale owners are fenced by `claimId`.
- verified + confirmed ≤ units required, enforced in the same transaction as every change.
- Escalation, notification, donation verification and CSV import are idempotent via durable item keys (conditional put), not just transaction tokens.
- Escalation is an independent flag, re-checks authoritative case state, never fires for cancelled/fulfilled/accepted cases.
- Inventory never negative: conditional update `available >= :q` + task creation in one transaction.
- Last active ADMIN cannot be removed/deactivated (guarded counter item, transactional).

## Security
- Cognito (no self signup, TOTP MFA) = identity. DynamoDB user record = permissions; read with ConsistentRead on EVERY request. Never trust role/user ids from the client or stale JWT claims.
- Enforce case-level access in the backend. Frontend hiding is not security.
- Never log phone numbers/patient data; never commit credentials. Phone numbers stored with HMAC lookup key.
- Synthetic data only; visible "synthetic demo" banner; non-contactable placeholder phones (e.g. +91 00000 xxxxx).
- Accelerated escalation timer: admin-only, demo env only, visibly labelled. Prod default 60 min.

## Testing
Vitest unit/integration (DynamoDB Local or real AWS dev stack), concurrency tests for spec scenarios A–P, Playwright for e2e and desktop/mobile screenshots. Don't claim done until verified; mark status as implemented / tested locally / tested on AWS.

## Docs
ARCHITECTURE, DATA_MODEL, AUTHORIZATION, IMPLEMENTATION_PLAN, DECISIONS, PROGRESS (update after each milestone), TESTING, DEPLOYMENT, DEMO_SCRIPT, SUBMISSION_CHECKLIST under `docs/`.
