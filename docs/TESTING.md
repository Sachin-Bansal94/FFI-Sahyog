# Testing

Use PowerShell from the repository root after npm ci. Use npm.cmd run typecheck and npm.cmd run build. The production bundle is frontend/dist.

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
