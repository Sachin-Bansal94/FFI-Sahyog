@C:\Users\ASUS\.codex\RTK.md

# FFI Sahayog

- Read CLAUDE.md and docs/PRODUCT_SPEC.md first. Check docs/PROGRESS.md against Git and the working tree. Update progress after each milestone.
- Preserve the React/Vite, Lambda, DynamoDB and CDK architecture and existing Sydney resources (ap-southeast-2). Target December 20, 2026 at 20:00 IST.
- Use synthetic data only. Keep the demo banner visible. Never log or commit tokens, MFA seeds, credentials or private records.
- Follow docs/AUTHORIZATION.md and docs/DATA_MODEL.md. Enforce permissions server-side on every request. Preserve global donor locks, transactional capacity, stock and last-admin guards, and durable idempotency.
- In PowerShell run `npm.cmd run typecheck` and `npm.cmd run build`. Start fresh in-memory DynamoDB Local on port 18543 before npm.cmd test. Never point tests at AWS. Distinguish local tests from live verification.
- Never add automated AI co-author trailers, including Claude, Codex, Anthropic or OpenAI. Preserve human attribution and disclose AI assistance in README.md and the submission writeup.

## GitHub publication

- Keep origin at https://github.com/Sachin-Bansal94/FFI-Sahyog and work on main. Use the existing human Git identity and authentication. Make meaningful incremental commits. Never add AI accounts as collaborators.
- Preserve human attribution and the README AI assistance disclosure. Do not add automated AI co-author trailers.
- Before the initial push, audit all history reachable from main, including commit metadata, deleted files and earlier versions, for credentials, tokens, private records and sensitive configuration. Report findings without printing values. Repeat after any new commits.
- Obtain explicit approval before the initial push. Verify the destination and use only the explicit main-to-main refspec. Never publish backup/pre-ai-trailer-cleanup, push all branches, mirror, or force-push.
