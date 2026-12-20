# FFI Sahayog

FFI Sahayog supports emergency blood coordination and winter essentials distribution for Fast Forward India at IIT ISM Dhanbad. The demo uses synthetic data only.

[Open the deployed application](https://main.d2nb65wgdmcf2d.amplifyapp.com) (provisioned demo account and MFA required).

[Release verification](docs/RELEASE.md) | [Testing](docs/TESTING.md) | [Deployment](docs/DEPLOYMENT.md)

## Winter coordination

When volunteers travel home, an unanswered blood request can wait too long. Bloodline routes requests to duty volunteers, escalates uncovered cases and reserves a donor across cases so two callers cannot claim the same person. The blood bank determines clinical eligibility. Winter Essentials compares community requests, reserves limited stock and tracks deliveries. Impact separates verified donations from historical camp imports.

[Architecture](docs/ARCHITECTURE.md) | [Permissions](docs/AUTHORIZATION.md) | [Data model](docs/DATA_MODEL.md) | [Submission draft and recording plan](docs/SUBMISSION.md)

Use the local demo accounts for self-guided review. Hosted access requires a provisioned identity and MFA. The hosted demo and local main branch can differ. Automatic email is disabled on the deployed demo. Operational rollout requires FFI approval, a separate data environment and verified delivery controls.

## Reviewer demo

The hosted application uses MFA. For a self-guided demo without shared passwords, follow [local setup](docs/TESTING.md#interactive-local-sandbox) and run `npm.cmd run local -- --team`. Open http://127.0.0.1:5176 in two tabs. Choose Admin in one and Amit in the other. Explore the volunteer roster, camp imports and Winter deliveries. The sandbox uses an isolated, temporary database. All names, contact placeholders and outcomes are illustrative.

## Local testing

Run `npm.cmd run local` in PowerShell from the repository root. Open [the local sandbox](http://127.0.0.1:5174) and choose a synthetic role. The local database resets when you stop the server. See [local setup](docs/TESTING.md#interactive-local-sandbox) for prerequisites, troubleshooting and a walkthrough.

## AI assistance

Claude Code assisted with product planning, architecture, AWS infrastructure, backend implementation, tests and frontend development. OpenAI Codex assisted with repository review, local testing, deployment checks, documentation, Git history maintenance, security fixes, API integration, frontend implementation and browser verification.
