import { Stack, StackProps, CfnOutput } from 'aws-cdk-lib';
import { Construct } from 'constructs';
import { CfnApp, CfnBranch } from 'aws-cdk-lib/aws-amplify';

/** Amplify Hosting app for manual (zip) deployments of frontend/dist. No Git connection needed. */
export class FrontendStack extends Stack {
  readonly origin: string;
  constructor(scope: Construct, id: string, props: StackProps) {
    super(scope, id, props);
    const app = new CfnApp(this, 'App', {
      name: 'ffi-sahayog',
      customRules: [{ source: '</^[^.]+$|\\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp)$)([^.]+$)/>', target: '/index.html', status: '200' }],
      customHeaders: 'customHeaders:\n  - pattern: "**"\n    headers:\n      - key: Strict-Transport-Security\n        value: max-age=31536000; includeSubDomains\n      - key: X-Content-Type-Options\n        value: nosniff\n      - key: X-Frame-Options\n        value: DENY\n      - key: Referrer-Policy\n        value: no-referrer\n',
    });
    const branch = new CfnBranch(this, 'Main', { appId: app.attrAppId, branchName: 'main', stage: 'PRODUCTION', enableAutoBuild: false });
    this.origin = `https://main.${app.attrDefaultDomain}`;
    new CfnOutput(this, 'AppId', { value: app.attrAppId });
    new CfnOutput(this, 'Origin', { value: this.origin });
    branch.node.addDependency(app);
  }
}
