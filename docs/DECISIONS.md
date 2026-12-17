# Decisions

- **D-001 (2026-12-17)** Serverless monolith on AWS CDK (TS); one API Lambda + async handlers. Per spec §14.
- **D-002** Single DynamoDB table + 2 GSIs. Access patterns validated in DATA_MODEL.md; all invariants are transaction conditions on base-table items. GSIs only for listing.
- **D-003** Global donor lock item `DLOCK#<donorId>` with lease timestamp in condition + claimId fencing; CONFIRMED state has no lease. TTL never used for correctness.
- **D-004** Escalation = independent `escalated` flag, durable idempotency item, conditional on `acceptedCount=0 AND status=AWAITING_RESPONSE`.
- **D-005** Admin bootstrap via script using a team-controlled demo admin; ownership transfer to ffi@iitism.ac.in documented in DEPLOYMENT.md. Email address alone never grants admin.
- **D-006** Monorepo with npm workspaces (frontend, backend, infrastructure, shared). Vitest for tests. Backend bundled with esbuild (NodejsFunction).
- **D-007** Tests run against DynamoDB Local first for concurrency (real conditional-write semantics), then smoke-tested on deployed AWS.
- **D-008** Phone numbers: normalized E.164, HMAC-SHA256 with secret from SSM SecureString for identity lookup; stored value encrypted at app level is optional — table SSE is baseline; masked in list responses.
- **D-009** Midnight deadline interpreted as end of Dec 20 IST; internal target 8 PM IST kept.
- **D-010** Design: warm white `#F8F7F3`, crimson `#A52A36` (Bloodline), forest `#183D38` (Winter), slate `#1E293B`; serif display headings + clean sans body; no authentic FFI logo (text wordmark only).
- **D-011 (2026-12-17)** Region fixed to ap-southeast-2 because the org SCP denies other regions. Latency from India is higher but acceptable for the demo.
