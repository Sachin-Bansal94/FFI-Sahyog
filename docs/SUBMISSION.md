# Winter Hacks submission draft

## FFI Sahayog

When students travel home for winter, a blood request can arrive just as the campus donor pool shrinks. Two volunteers might call the same person, while another request waits for someone to take responsibility. Fast Forward India at IIT (ISM) Dhanbad also needs to decide where a limited supply of blankets can help.

We built FFI Sahayog so volunteers can see who is on duty, accept a request and coordinate outreach. A temporary donor reservation works across cases. If nobody responds, the case escalates to coordinators. Coordinators verify donations before they count toward fulfillment. Winter Essentials lets teams compare community requests with available stock, reserve items and track deliveries.

AWS Amplify hosts the interface. Cognito handles sign-in and MFA. API Gateway and Lambda enforce access, DynamoDB transactions protect donor reservations and stock, and EventBridge Scheduler triggers escalation. The demo uses synthetic data. Dashboard totals illustrate the workflow and do not represent real donations or deliveries.

We used Claude Code and OpenAI Codex for planning, coding, testing, deployment checks and documentation. The repository README describes AI assistance.

## Recording plan (2 minutes 45 seconds)

| Time | Screen and narration |
| --- | --- |
| 0:00–0:15 | Show the dashboard and synthetic banner. Explain the campus winter break and the risk of two volunteers calling the same person. |
| 0:15–0:45 | Register a synthetic request. Switch to a volunteer tab, open the alert and accept. Explain the contact rules. |
| 0:45–1:10 | With two authorized volunteers, show one successful donor claim and a competing claim blocked. Show the coordinator verifying a donation. |
| 1:10–1:32 | Show a separate unattended case and the coordinator alert. Label the accelerated demo timer and disclose any time cut. |
| 1:32–2:00 | Compare two blanket requests. Reserve limited stock, show the remaining quantity and record a delivery. |
| 2:00–2:28 | Show AWS directly. Display the Amplify deployment, Lambda functions and DynamoDB table metrics. Explain the transaction and scheduled escalation. Crop account IDs, configuration values and identities. |
| 2:28–2:45 | Finish at Impact. Distinguish verified units from historical imports and reserved blankets from delivered items. |

## Before submitting

- [ ] Confirm every participant registered and checked in. Verify student status through AWS Builder Center. Confirm eligibility and team details.
- [ ] Confirm original work and permission for FFI branding and other assets. Credit external work and review licenses.
- [ ] Review the exact public revision for secrets, personal information and reproducibility. Publish approved changes to main and verify anonymously. Keep all credentials and MFA material private.
- [ ] Record the demonstrated revision. Show AWS on screen. Use synthetic data only. Omit unverified features.
- [ ] Upload to YouTube as public or unlisted, under three minutes. Play it signed out.
- [ ] Review this writeup and AI disclosure. Submit one entry with the public repository, video and writeup through the event form. Save the receipt. Internal target is 20 December 2026 at 20:00 IST.

See the [official rules](https://www.wemakedevs.org/aws/winter/rules) and [event brief](https://www.wemakedevs.org/aws/winter).

## Separate operational rollout

Keep demo mode and synthetic data until FFI appoints account owners and approves access, retention, consent and incident handling. Separate demonstration records from operational data. Test account enrollment, revocation, recovery and backup restoration. Confirm real shifts and escalation policy. Configure an organization-controlled sender, production SES access, bounce handling and a monitored pilot. Review billing and plan continuity before the Free account expires.
