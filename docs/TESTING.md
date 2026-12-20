# Testing

Use PowerShell from the repository root after npm ci. Use npm.cmd run typecheck and npm.cmd run build. The production bundle is frontend/dist.

## Camp CSV

As Admin or Bloodline coordinator, download the template from Donation camps. Use synthetic rows only. Save as comma-separated UTF-8, keep phone numbers as text and use YYYY-MM-DD dates. Select a file when recording a camp or use Preview CSV on an existing camp. Preview never writes donors. Saving a new camp creates its header before the server checks donor rows. Confirm import to save valid records and route uncertain identities for review. Retry on the same camp to avoid duplicate donations.

Required columns are name, phone and blood_group in any order. Optional columns are donation_date (camp date), category (STUDENT), locality (blank) and consent (no). Shared column definitions and accepted aliases live in shared/src/campCsv.ts. Test with reordered columns, missing headers and repeated rows. Check the import count separately from verified units.

## Volunteer scenarios

Run `npm.cmd run local -- --team` for a separate session at http://127.0.0.1:5176 (database port 18546). Each seeded session has an admin plus nine simulated team members. Open fresh tabs for separate accounts.

- Yuvraj coordinates both modules. Vidhan and Yash coordinate Bloodline. Sai Prasad coordinates Winter Essentials.
- Amit and Dinesh start on primary duty with Indu as backup. Dinesh has Bloodline access only.
- Rohit has a Hirapur assignment and Winter access only. Amit can continue Bartand. Indu has a verified Saraidhela delivery. Mayank has a completed Bank More task awaiting verification.
- Review the four demonstration bank listings and 16 historical donations in Mega Blood Donation Camps. These are synthetic examples. Never use this directory to contact a blood bank.

## Interactive local sandbox

Each new session includes 64 fictional registry donors plus 16 camp donors across eight blood groups, eight fulfilled cases spread over 69 days, six fictional community surveys, five inventory categories and four delivery tasks. In Admin, check Impact for 81 items distributed across three communities. Review the submitted Dhaiya request and compare blanket demand with stock. Amit can continue the Bartand delivery.

The directory uses demonstration labels supplied by the team and public facility names from [SNMMC](https://snmmcdhn.org/department-of-blood-bank-transfusion-medicine.php) and [Raktdaan](https://raktdaan.app/blood-availability/jharkhand/). Contacts are placeholders. No live stock or real donor information is included.

Use `npm.cmd run local -- --preview` for an independent session at http://127.0.0.1:5175 with DynamoDB Local on 18545. Add `--empty` to keep only the original roles, duty assignment and one O+ donor. Stopping a session discards its changes.

After npm ci, run `npm.cmd run local` from the repository root. The launcher uses the Java runtime and DynamoDB Local installation in the Windows temporary folder ffi-assess-ddb-1217 when available. On another machine or after temporary files are cleaned, install Java 21 and DynamoDB Local and set `DYNAMODB_LOCAL_HOME` to the folder containing DynamoDBLocal.jar and DynamoDBLocal_lib. Put java on PATH.

1. Open http://127.0.0.1:5174 in two tabs. Choose Admin in one and Amit in the other. Separate Bloodline and Winter coordinator roles are also available.
2. As Admin register an O+ case with synthetic information. As Amit open Notifications, accept the case, claim the demo donor and record an agreed outcome. In Admin verify the donation. Refresh if the polling interval has not elapsed.
3. For Winter add a community and blanket stock. Submit and approve a requirement, reserve items, then assign the demo volunteer. Accept and deliver some items as Volunteer. Complete the task and verify it as Admin.
4. Sign out to switch roles. Ctrl+C ends the server. A restart creates fresh synthetic fixtures.

This command uses a local Vite server, the API Lambda handler, in-memory DynamoDB Local on port 18544 and in-process escalation timers. The local role picker replaces Cognito. AWS mail, Cognito provisioning, EventBridge delivery and API Gateway behavior require separate integration tests. Only use synthetic data. The web server binds to loopback. DynamoDB Local can listen on all interfaces, so keep port 18544 blocked from other devices and use a trusted network. The automated backend suite uses a different database on port 18543.

Do not substitute the ordinary Vite dev command for the sandbox. It can read the deployed API from CDK outputs.

## Backend

Start a fresh in-memory DynamoDB Local instance for each suite run. In the directory containing DynamoDBLocal.jar run the following in another terminal.

```powershell
java "-Djava.library.path=./DynamoDBLocal_lib" -jar DynamoDBLocal.jar -inMemory -sharedDb -port 18543
```

Run npm.cmd test from the repository root. Vitest creates SahayogTest and both indexes on loopback with dummy credentials. A preexisting table causes setup to fail. Stop the local process after the run. No AWS table cleanup is needed.

## Chrome

The integration harness requires Chrome, playwright-core available to Node, a fresh local database on the same port, ignored CDK outputs and enrolled synthetic demo identities. Run the production build, then run the following command.

```powershell
node_modules/.bin/tsx.cmd scripts/browser.ts
```

The harness starts a localhost preview on port 5173. Only Cognito and GET /me use AWS. Playwright routes operational requests to the real Lambda handler with local fixtures and simulated gateway claims. Scheduler and email effects are disabled. Tests cover desktop admin and mobile volunteer sessions. Do not use this harness as evidence of live operational API behavior.

Keep passwords, authentication factors, private data, browser traces and tokens out of Git. Tests use the existing enrolled accounts and do not create or reset credentials.

## Live browser release gate

Before accepting a release, send OPTIONS to /me and /cases using the real Amplify origin, Access-Control-Request-Method and Access-Control-Request-Headers set to authorization,content-type. Require a successful status and matching origin. GET /me without a token must still return 401. Use the hosted page in a fresh browser context with no route interception to test the complete login and session refresh. A passing local handler test cannot prove that the gateway allows browser preflights.

## Sydney SES self-test

This separate command uses live SES. The local sandbox never sends emails. Set SAHAYOG_TEST_EMAIL in the current shell to one verified address you control. Keep it out of source control. Run `node_modules/.bin/tsx.cmd scripts/test-email.ts` to check verification. Append `--send` only to request one synthetic email from that address to itself. Check the inbox for delivery. This does not enable automatic email or process any pending volunteer notifications.
