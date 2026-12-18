# Progress | 18 December 2026

Target submission is December 20 at 20:00 IST. Preserve the existing Sydney deployment.

## Implementation

- Integrated the inherited React shell and eleven missing screens with the API. Vite reads three public identifiers from the ignored CDK outputs.
- Added permission-scoped analytics, case access checks, throttling, explicit future-contact consent and case-specific referral checks.
- Protected seeded identities and the seed marker. Disabled legacy bulk cleanup because existing rows lack reliable ownership markers. Test setup only creates a fresh local table.
- Added synthetic Chrome coverage in scripts/browser.ts. See TESTING.md for the live identity and local data boundary.

## Verified

- 32 tests passed in five suites using DynamoDB Local. Workspace TypeScript and Vite production build passed.
- Existing Sydney Cognito MFA and deployed /me passed for four enrolled demo roles. Browser session restoration, sign out and volunteer route restrictions passed.
- Local browser workflows passed for two-unit Bloodline including escalation, in-app notification, acceptance, claim, outcome, external donor and verification. Historical camp preview and import passed.
- Local Winter workflow passed for community, collection, requirement, approval, recommendation, reservation, assignment, acceptance, partial delivery, completion and verification. Impact showed two verified units and two distributed items.
- A read-only template comparison showed four updated functions under SahayogApp. The data, authentication and hosting stacks had no differences.

## Sydney release

- [Live application](https://main.d2nb65wgdmcf2d.amplifyapp.com) verified December 18. See [release evidence](RELEASE.md) for the API checks, scheduled escalation, verified deliveries and cost estimate.
- All four application functions were updated. A follow-up introduced an OPTIONS route to fix preflight rejection. Later releases corrected the Winter recommendation lookup, camp counts and mobile dashboard layout.
- Live synthetic records remain available for the demo, including one fulfilled case and one escalated case.

## Remaining

- Existing-account MFA and timed escalation passed in Sydney. SES lacks a sender and verified identities. New-user MFA enrollment and member lifecycle changes remain untested on the live system.
- Finish the demo video and submission materials. Preserve the synthetic records and never publish local account material.
