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
CloudWatch logs (14d retention, PII-redacted logger), AWS Budgets alert
```

## Layout
- `shared/` zod schemas + types (used by FE and BE)
- `backend/src/domain/*` pure logic (ranking, state machines, allocation) — unit-testable, no AWS imports
- `backend/src/repo/*` DynamoDB access + transactions
- `backend/src/handlers/{api,escalation,reconcile,mailer}.ts`
- `infrastructure/` CDK stacks: `DataStack`, `AuthStack`, `ApiStack`, `FrontendStack`, `BudgetStack`

## Notes
- One API Lambda, routes by `method path`; central error mapper, structured logger with field redaction (phone, name, attendant).
- Polling (10s, paused when tab hidden) for case workspace; no WebSockets.
- Escalation creation: schedule created at case registration; failure to create does NOT fail the case — reconciler catches it via GSI2 `ESC#0` partition query on deadline.
- Demo mode flag (`DEMO_MODE=true`) enables synthetic banner and admin-only accelerated timer (e.g. 2 min), always labelled in UI and case timeline.
- Cost expectation: all on-demand/serverless; expected < $5 for hackathon; Budget alert at $10/$25 (alerts, not caps).
- Amplify Hosting: manual zip/CLI deploy of built `frontend/dist` (no GitHub connection needed). Fallback: S3+CloudFront if Amplify is blocked.
