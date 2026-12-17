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

## Remaining

- Deployment and writes to live demo data require approval. See DEPLOYMENT.md.
- Verify the published SPA, role boundaries and service integrations in Sydney. Browser tests did not exercise live scheduled escalation or SES. New-user MFA enrollment and member lifecycle actions still need browser verification.
- Finish mobile visual review across remaining screens, demo video and submission materials.
