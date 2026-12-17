import { App } from 'aws-cdk-lib';
import { DataStack } from '../lib/data-stack';
import { AuthStack } from '../lib/auth-stack';
import { FrontendStack } from '../lib/frontend-stack';
import { AppStack } from '../lib/app-stack';

const app = new App();
const env = { account: process.env.CDK_DEFAULT_ACCOUNT, region: 'ap-southeast-2' };
const demoMode = app.node.tryGetContext('demoMode') !== 'false';

const data = new DataStack(app, 'SahayogData', { env });
const auth = new AuthStack(app, 'SahayogAuth', { env });
const frontend = new FrontendStack(app, 'SahayogFrontend', { env });
new AppStack(app, 'SahayogApp', {
  env, table: data.table, userPool: auth.userPool, userPoolClient: auth.client,
  frontendOrigin: frontend.origin, demoMode,
});
