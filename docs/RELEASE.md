# Sydney release verification | December 17-18, 2026

[Open FFI Sahayog](https://main.d2nb65wgdmcf2d.amplifyapp.com) with a provisioned demo identity and authenticator. All operational tests used synthetic records.

## Deployed scope

SahayogApp reached UPDATE_COMPLETE. The API, reconciliation, escalation and mailer functions were updated on existing resources in ap-southeast-2. The data, hosting infrastructure and Cognito stacks were unchanged. No database wipe or infrastructure replacement was performed. Amplify main job 3 succeeded. All 14 served files matched the release bundle on December 18.

The first hosted login exposed a 401 on preflight. A dedicated OPTIONS route now returns an empty response. The final check on /me, /cases and /winter/requirements returned 204 with the matching Amplify origin for preflight and 401 for anonymous GET. Health returned 200.

## Evidence

- All 32 local tests passed. Workspace type checking and the production build passed.
- Hosted Chrome sign-in passed for the admin, both module coordinators and a volunteer using existing MFA enrollment. Reload and logout passed. The volunteer was refused access to users and organization analytics. Each coordinator was refused the other module's analytics.
- Bloodline registered two cases. The first escalated immediately without duty coverage. The volunteer accepted the assigned case, claimed a registry donor, recorded agreement and registered an external donor. Two donations were verified and the case was fulfilled. The bank response, historical CSV preview, import and repeat import also passed. A repeat import counted once on the camp and analytics endpoints.
- With a synthetic volunteer on duty, the second case waited for the timer. The schedule targeted the escalation function. DynamoDB recorded TIMEOUT at 23:40:35 IST, about 20 seconds after the accelerated deadline. The function log matched that case. It remains escalated for demonstration. The standard 60-minute wait was not repeated.
- In-app assignment and escalation notifications were observed. SES remained in sandbox with no enabled sending identity or configured sender. The outbox recorded SKIPPED. Email delivery is unverified. Configure an approved, verified sender and controlled sandbox recipient before an email delivery test.
- Winter collected eight jackets, approved demand for five and reserved four. Two were delivered and two returned on completion. Available inventory rose by six relative to baseline and no test reservations remained. The correct remaining recommendation of three matched on desktop and mobile after switching the lookup to the request line ID.
- Impact totals matched two registered cases, two escalations, one fulfilled case, two verified blood units, two delivered items and one community served.
- Chrome viewport checks included 360, 390, 430, 768, 1280 and 1440 pixels. A long fractional response time on Impact caused horizontal overflow. The display now rounds to one decimal. These were browser simulations. Physical devices, other browser engines, fresh MFA enrollment and live account deactivation were outside the verified set.

## Usage and estimate

CloudWatch snapshot from December 17 at 08:00 IST to December 18 at 14:42 IST. Metrics can lag. The period includes preflight failures and intentional authorization denials. It includes other activity on the same application.

| Resource | Observed usage | Estimated USD |
| --- | --- | ---: |
| Lambda, 512 MB ARM | 895 invocations, 50.586 seconds summed duration, zero errors and throttles | 0.00052 |
| API Gateway HTTP | 655 requests, 35 client errors and zero 5xx | 0.00084 |
| DynamoDB base table | 2,079.5 read units and 4,655 write units, on demand | 0.00360 |
| Amplify | 910 requests, 2,337,904 bytes downloaded | 0.00035 |

Estimated metered subtotal is about USD 0.0053 before credits. The existing managed secret is priced separately at USD 0.40 per secret-month plus calls. This estimate excludes index usage, storage, backups, logs, identity charges, scheduling, other transfers and taxes. It is not a bill or a spending cap. No additional paid service was enabled.

Rates were read from the public Sydney price lists for [Lambda](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSLambda/current/ap-southeast-2/index.json), [API Gateway](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonApiGateway/current/ap-southeast-2/index.json), [DynamoDB](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonDynamoDB/current/ap-southeast-2/index.json), [Amplify](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSAmplify/current/ap-southeast-2/index.json) and [Secrets Manager](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSSecretsManager/current/ap-southeast-2/index.json).

## December 19 release

Published application revision 8143bb4 to the existing Sydney environment. SahayogApp updated API, reconciliation, mailer and escalation in place. The mailer now receives the frontend origin. No IAM, data, authentication or hosting infrastructure changes. SES_FROM remains unset. Local profiles and seed data were excluded.

Amplify main job 4 succeeded. All 15 served files matched the build byte for byte. Direct navigation to the camp and Winter task pages served the application. Health, preflight and anonymous rejection returned 200, 204 and 401. Desktop admin and mobile volunteer sign-in passed with MFA. Chrome verified the logo, CSV template, upload control and mobile notification page. No live CSV write, assignment or email was triggered by these checks.

The production build, type checks and 36 DynamoDB Local tests passed before deployment. The checks used existing synthetic accounts. No GitHub push was performed.
