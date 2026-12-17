@C:\Users\ASUS\.codex\RTK.md

# FFI Sahayog

- Read CLAUDE.md and docs/PRODUCT_SPEC.md first. Check docs/PROGRESS.md against Git and the working tree. Update progress after each milestone.
- Preserve the React/Vite, Lambda, DynamoDB and CDK architecture and existing Sydney resources (ap-southeast-2). Target December 20, 2026 at 20:00 IST.
- Use synthetic data only. Keep the demo banner visible. Never log or commit tokens, MFA seeds, credentials or private records.
- Follow docs/AUTHORIZATION.md and docs/DATA_MODEL.md. Enforce permissions server-side on every request. Preserve global donor locks, transactional capacity, stock and last-admin guards, and durable idempotency.
- In PowerShell run `npm.cmd run typecheck` and `npm.cmd run build`. Start fresh in-memory DynamoDB Local on port 18543 before npm.cmd test. Never point tests at AWS. Distinguish local tests from live verification.
- Never add automated AI co-author trailers, including Claude, Codex, Anthropic or OpenAI. Preserve human attribution and disclose AI assistance in README.md and the submission writeup.
