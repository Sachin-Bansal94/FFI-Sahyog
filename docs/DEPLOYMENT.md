# Deployment | Sydney

Use the existing ap-southeast-2 stacks. Never bootstrap or create replacement resources as part of a routine application release.

1. Confirm the target account and region, obtain current ignored cdk-outputs.json and follow TESTING.md. The Vite configuration reads SahayogApp.ApiUrl, UserPoolId and ClientId. Check any VITE_API_URL, VITE_USER_POOL_ID and VITE_CLIENT_ID environment overrides before building.
2. Run the read-only comparison below. Review the complete resource diff and obtain approval for live changes. Stop if replacement, permission expansion or unrelated resources appear.
3. After approval, deploy only the reviewed application stack. Preserve the existing CDK context and the complete local outputs file. Do not replace it with partial outputs.
4. Verify the API health response and CORS. Zip the contents of frontend/dist with index.html at archive root. Use the existing SahayogFrontend app and main branch for manual Amplify deployment. Wait for success and check a direct nested URL.
5. Verify MFA, session restoration, roles, notifications and operational workflows with synthetic data within the approved scope. Check escalation scheduling separately. SES delivery requires a configured sender and verified sandbox recipients. An in-app notification alone does not prove email delivery.
6. Keep the previous release artifact and record deployment job IDs. Review rollback scope before changing live resources.

```powershell
npm.cmd run cdk -- diff --all --method=template --no-color
```

The script guard verifies the Sydney Lambda configuration, expected account, table ARN, pool, client and demo mode. Bootstrap and seeding are separate privileged actions. Do not run them for a normal release. Seed refuses a second or interrupted run. The retired wipe and partial cleanup commands refuse all writes.

## Current deployment

The active environment is [Amplify main](https://main.d2nb65wgdmcf2d.amplifyapp.com) in ap-southeast-2. Manual ZIP uploads must have forward-slash entry paths and index.html at the root. Verify the served asset content against the release and repeat the OPTIONS preflight test in TESTING.md. See RELEASE.md for the December 17 checks.
