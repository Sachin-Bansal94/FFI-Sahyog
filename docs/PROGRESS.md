# Progress

_Last updated: 2026-12-17_

## Completed
- Spec saved; official rules verified (see below); CLAUDE.md, .gitignore, DATA_MODEL, AUTHORIZATION, ARCHITECTURE, DECISIONS, IMPLEMENTATION_PLAN written.

## Current
- M0 scaffolding.

## Pending
M1–M9 per IMPLEMENTATION_PLAN.md.

## Blockers
- ~~AWS CLI/credentials~~ RESOLVED 2026-12-17: CLI 2.44.2, account 570468867597 (role AccountFullAccessRole, org-managed), default region ap-southeast-2.
- AWS Organizations SCP denies most services outside **ap-southeast-2** (Sydney); ap-south-1 and us-east-1 are denied. All infra must be in ap-southeast-2. IAM ListAccountAliases also denied.
- CDK not bootstrapped in ap-southeast-2 (needs `cdk bootstrap`; may fail under SCP — verify).
- SES sandbox (ProductionAccessEnabled=false, 200/day): verified team addresses only.
- AWS Builder Center student verification + WeMakeDevs registration (team action, needed before/after submit).
- Submission form URL not on public pages — find on hackathon page.

## Hackathon rules (verified 2026-12-17, rules updated Dec 16)
Window Dec 17 08:00 IST → midnight IST Dec 20. Public repo, YouTube demo ≤ 3 min (public/unlisted, AWS visibly shown), writeup (problem, build, AWS role, AI tools used). History must match event dates. Solo/1–4 team, Indian university students 18+.

## Deployment status: none. Test status: none. Known bugs: none.
## Next action: scaffold workspaces (M0), then install AWS CLI + configure credentials (user) for M1.
