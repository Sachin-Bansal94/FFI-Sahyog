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

- Existing-account MFA and timed escalation passed in Sydney. The deployed mailer still has no configured sender. New-user MFA enrollment and member lifecycle changes remain untested on the live system.
- Finish the demo video and submission materials. Preserve the synthetic records and never publish local account material.

## Local demonstration data

Added an in-memory seed for Bloodline and Winter Essentials, with relative dates, fictional donor and survey records, and public Dhanbad blood bank names. Verified all eight group counts, six requirements, four different task states and the 30-day impact summary against the local API. See docs/TESTING.md for sandbox options. AWS data is unchanged.

## Camp CSV upload

Added file selection, drag and drop, template download and mapped preview for new and existing camps. Shared validation rejects unknown or duplicate headers. Local Chrome verified missing-header rejection, file confirmation and pasted duplicate detection. All 33 backend tests passed on DynamoDB Local. No deployment.

## Volunteer sandbox

Added six fictional volunteers alongside the existing demo volunteer. Verified per-account duties, Winter tasks and module restrictions through the local API and three sign-ins at mobile width. The separate team session preserves existing sandbox data.

## SES self-test

Sydney SES verified one testing identity and accepted a synthetic self-addressed message. Inbox delivery needs recipient confirmation. Automated volunteer email remains disabled. No application deployment was performed.

## 19 December | Email and submission preparation

- Added branded HTML and plain text for new cases, direct assignments, escalation, duty shifts and Winter tasks. Only fixed copy and case identifiers are used in email. Assignment alerts are written alongside the duty or task transaction. The reconciler picks up pending mail every five minutes. Local role sessions never send SES messages.
- Clarified read status and donor exclusion reasons. Signed-out visitors can authenticate on the requested page.
- 36 backend tests passed with DynamoDB Local. TypeScript and Vite passed. Chrome rendered all five templates at 390 and 1024 pixels with the local logo. Real inbox rendering, automatic delivery, reminders, stale assignment suppression and duplicate-send protection under concurrent mailer invocations remain unverified or unfinished.
- Public repository and live frontend reachability confirmed. See SUBMISSION.md for the writeup, recording plan and launch checklist. No deployment or publication in this round.

## December 19 | Sydney deployment

Revision 8143bb4 is live on Amplify main job 4 and SahayogApp. All four functions updated. See RELEASE.md for the file comparison and hosted MFA checks. Automatic email remains disabled. Local role selection and synthetic fixtures remain local.

## 20 December | Winter Hacks demo data

Shared the demonstration roster, duty shifts, bank labels, 16 historical donations and six survey examples between the sandbox and Sydney. Kept existing admin and MFA settings. The four added synthetic members enrolled without invitations. All contacts are placeholders. This update changed data and setup scripts only.

Verified local membership, roles and aggregate counts. Sydney verification confirmed the completion marker, four matching banks, one 16-unit camp with 16 imports, six matching communities and ten demo profiles. Hosted Chrome checks passed for admin MFA, roster, banks, camps, communities and Impact. A new Winter volunteer signed in with MFA and saw the assigned delivery on mobile. Reviewed code and workspace types passed.

## 20 December | Overview recovery

Reproduced the reported error locally when requests to /analytics/ were blocked. The original browser cause remains unconfirmed. Dashboard reads now use /reports/ with the same authorization and throttling as the legacy routes. Overview keeps the last successful response for the same user during a failed network refresh and shows a retry warning. Permission errors still replace the dashboard.

All 37 local backend tests, workspace type checks and production build passed. Chrome confirmed retry recovery after interrupted refreshes. Updated only the Sydney API Lambda and Amplify main job 5. All 15 hosted assets matched. With the old paths blocked, admin, volunteer and both coordinator dashboards passed live MFA and refresh checks. Both Impact requests returned 200.
