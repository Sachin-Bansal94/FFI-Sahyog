# Architecture

```
Browser (React SPA, Amplify Hosting)
   │ HTTPS + Cognito JWT (TOTP MFA)
   ▼
API Gateway HTTP API (JWT authorizer, throttling, restricted CORS)
   ▼
Lambda "api" (modular monolith: org | bloodline | winter | analytics)  ──►  DynamoDB `Sahayog` (+2 GSI)
                                                                              ▲
EventBridge Scheduler (one-shot, id = esc-<caseId>) ─► Lambda "escalation" ───┤
EventBridge rule (rate 5 min)                       ─► Lambda "reconcile"  ───┤ (overdue cases, missed schedules, cancelled-case lock cleanup, outbox retry)
Lambda "mailer" (outbox poll/stream) ─► SES (sandbox: verified team addresses)
CloudWatch logs (14d retention, PII-redacted logger), budget alert pending verification
```

## Layout
- `shared/` zod schemas + types (used by FE and BE)
- `backend/src/domain/*` pure logic (ranking, state machines, allocation) — unit-testable, no AWS imports
- `backend/src/services/* and backend/src/lib/db.ts` DynamoDB access + transactions
- `backend/src/handlers/{api,escalation,reconcile,mailer}.ts`
- `infrastructure/` CDK stacks: `DataStack`, `AuthStack`, `AppStack`, `FrontendStack`

## Notes
- One API Lambda, routes by `method path`; central error mapper, structured logger with field redaction (phone, name, attendant).
- Polling (10s, paused when tab hidden) for case workspace; no WebSockets.
- Escalation creation: schedule created at case registration; failure to create does NOT fail the case — reconciler catches it via GSI2 `ESCWATCH` partition query on deadline.
- Demo mode flag (`DEMO_MODE=true`) enables synthetic banner and admin-only accelerated timer (e.g. 2 min), always labelled in UI and case timeline.
- Cost expectation: all on-demand/serverless; expected < $5 for hackathon; Budget alerts at $10/$25 remain proposed and unverified. See RELEASE.md for the measured usage window.
- Amplify Hosting: manual zip/CLI deploy of built `frontend/dist` (no GitHub connection needed). Fallback: S3+CloudFront if Amplify is blocked.

## Application integration

The frontend reads public CDK outputs at build time. Cognito supplies the ID token and the API reads current profile permissions for each request. The server checks module and case access before returning workspace details. Personal analytics are queried per identity. Aggregate caches are separated by role and sorted module grants and expire after 20-30 seconds. Cross-module metrics are omitted for single-module coordinators.

Authenticated writes and analytics use conditional DynamoDB counters with fixed windows. Claims, user provisioning, CSV imports and external referrals also have dedicated buckets. Case-only referrals carry the originating case ID. Registry promotion requires explicit future-contact consent and no opt-out.

See TESTING.md for local verification boundaries and DEPLOYMENT.md for Sydney release steps.

## Browser preflight

The authenticated ANY proxy covers application requests. An explicit OPTIONS route on the same API allows the browser to negotiate CORS without sending a token. The API handler returns an empty 204 for preflight. API Gateway manages allowed origins and headers. The route uses the same Lambda and has an invocation permission for the existing API proxy.

Camp and analytics counts query the existing GSI1 donation partition for each camp, paginating with COUNT. The per-camp, per-donor idempotency key prevents duplicate imports from inflating the count. The allocation engine identifies each recommendation by line ID, while stock reservations carry both the requirement and line IDs.
