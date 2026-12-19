import { Stack, StackProps, Duration, CfnOutput, RemovalPolicy } from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
import { ITable } from 'aws-cdk-lib/aws-dynamodb';
import { IUserPool, IUserPoolClient } from 'aws-cdk-lib/aws-cognito';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { Runtime, Architecture } from 'aws-cdk-lib/aws-lambda';
import { HttpApi, HttpMethod, CorsHttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { HttpJwtAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import { CfnScheduleGroup } from 'aws-cdk-lib/aws-scheduler';
import { Role, ServicePrincipal, PolicyStatement, Effect } from 'aws-cdk-lib/aws-iam';
import { Rule, Schedule } from 'aws-cdk-lib/aws-events';
import { LambdaFunction } from 'aws-cdk-lib/aws-events-targets';
import { RetentionDays, LogGroup } from 'aws-cdk-lib/aws-logs';
import { Secret } from 'aws-cdk-lib/aws-secretsmanager';

interface Props extends StackProps {
  table: ITable; userPool: IUserPool; userPoolClient: IUserPoolClient; frontendOrigin: string; demoMode: boolean;
}

export class AppStack extends Stack {
  constructor(scope: Construct, id: string, p: Props) {
    super(scope, id, p);
    const backendDir = path.join(__dirname, '../../backend/src/handlers');
    const lockfile = path.join(__dirname, '../../package-lock.json');
    const hmacSecret = new Secret(this, 'PhoneHmacKey', { description: 'HMAC key for donor phone identity lookup', generateSecretString: { passwordLength: 48, excludePunctuation: true } });
    const group = new CfnScheduleGroup(this, 'EscGroup', { name: 'sahayog-escalations' });

    const common = {
      runtime: Runtime.NODEJS_22_X, architecture: Architecture.ARM_64, depsLockFilePath: lockfile,
      memorySize: 512, timeout: Duration.seconds(20),
      bundling: { minify: true, sourceMap: true, target: 'node22', externalModules: ['@aws-sdk/*'] },
    };
    const mk = (name: string, file: string, extra: Record<string, string> = {}, timeout = 20) => {
      const lg = new LogGroup(this, `${name}Logs`, { retention: RetentionDays.TWO_WEEKS, removalPolicy: RemovalPolicy.DESTROY });
      return new NodejsFunction(this, name, {
        ...common, timeout: Duration.seconds(timeout), entry: path.join(backendDir, file), logGroup: lg,
        environment: {
          TABLE_NAME: p.table.tableName, USER_POOL_ID: p.userPool.userPoolId, CLIENT_ID: p.userPoolClient.userPoolClientId,
          HMAC_SECRET_ARN: hmacSecret.secretArn, SCHEDULE_GROUP: group.name!, DEMO_MODE: String(p.demoMode),
          SES_FROM: this.node.tryGetContext('sesFrom') ?? '', REGION: this.region, ...extra,
        },
      });
    };

    const escalation = mk('Escalation', 'escalation.ts');
    const reconcile = mk('Reconcile', 'reconcile.ts', {}, 60);
    const mailer = mk('Mailer', 'mailer.ts', { FRONTEND_ORIGIN: p.frontendOrigin }, 60);
    const schedulerRole = new Role(this, 'SchedulerRole', { assumedBy: new ServicePrincipal('scheduler.amazonaws.com') });
    escalation.grantInvoke(schedulerRole);
    const api = mk('Api', 'api.ts', { SCHEDULER_ROLE_ARN: schedulerRole.roleArn, ESCALATION_ARN: escalation.functionArn, MAILER_ARN: mailer.functionArn, SCHEDULER_ARN_PLACEHOLDER: '' });

    for (const f of [api, escalation, reconcile, mailer]) { p.table.grantReadWriteData(f); hmacSecret.grantRead(f); }
    mailer.grantInvoke(api); mailer.grantInvoke(reconcile); mailer.grantInvoke(escalation);
    reconcile.addEnvironment('MAILER_ARN', mailer.functionArn); escalation.addEnvironment('MAILER_ARN', mailer.functionArn);
    reconcile.addEnvironment('ESCALATION_ARN', escalation.functionArn); reconcile.addEnvironment('SCHEDULER_ROLE_ARN', schedulerRole.roleArn);
    escalation.grantInvoke(reconcile);
    const schedArn = `arn:${this.partition}:scheduler:${this.region}:${this.account}:schedule/${group.name}/*`;
    for (const f of [api, reconcile, escalation]) {
      f.addToRolePolicy(new PolicyStatement({ actions: ['scheduler:CreateSchedule', 'scheduler:DeleteSchedule', 'scheduler:GetSchedule'], resources: [schedArn] }));
      f.addToRolePolicy(new PolicyStatement({ actions: ['iam:PassRole'], resources: [schedulerRole.roleArn], conditions: { StringEquals: { 'iam:PassedToService': 'scheduler.amazonaws.com' } } }));
    }
    const poolArn = p.userPool.userPoolArn;
    api.addToRolePolicy(new PolicyStatement({ actions: ['cognito-idp:AdminCreateUser', 'cognito-idp:AdminDisableUser', 'cognito-idp:AdminEnableUser', 'cognito-idp:AdminUserGlobalSignOut', 'cognito-idp:AdminGetUser'], resources: [poolArn] }));
    mailer.addToRolePolicy(new PolicyStatement({ actions: ['ses:SendEmail'], resources: ['*'] }));

    new Rule(this, 'ReconcileRule', { schedule: Schedule.rate(Duration.minutes(5)), targets: [new LambdaFunction(reconcile)] });

    const httpApi = new HttpApi(this, 'HttpApi', {
      apiName: 'sahayog-api',
      corsPreflight: {
        allowOrigins: [p.frontendOrigin, 'http://localhost:5173'], allowHeaders: ['authorization', 'content-type'],
        allowMethods: [CorsHttpMethod.GET, CorsHttpMethod.POST, CorsHttpMethod.PUT, CorsHttpMethod.PATCH, CorsHttpMethod.DELETE], maxAge: Duration.hours(1),
      },
    });
    const authorizer = new HttpJwtAuthorizer('Jwt', `https://cognito-idp.${this.region}.amazonaws.com/${p.userPool.userPoolId}`, { jwtAudience: [p.userPoolClient.userPoolClientId] });
    httpApi.addRoutes({ path: '/health', methods: [HttpMethod.GET], integration: new HttpLambdaIntegration('Health', api) });
    httpApi.addRoutes({ path: '/{proxy+}', methods: [HttpMethod.ANY], integration: new HttpLambdaIntegration('Api', api), authorizer });
    // ANY also captures browser preflights. Only OPTIONS may bypass JWT verification.
    httpApi.addRoutes({
      path: '/{proxy+}', methods: [HttpMethod.OPTIONS],
      integration: new HttpLambdaIntegration('Preflight', api),
    });
    const stage = httpApi.defaultStage!.node.defaultChild as import('aws-cdk-lib/aws-apigatewayv2').CfnStage;
    stage.defaultRouteSettings = { throttlingBurstLimit: 50, throttlingRateLimit: 25 };

    new CfnOutput(this, 'ApiUrl', { value: httpApi.apiEndpoint });
    new CfnOutput(this, 'UserPoolId', { value: p.userPool.userPoolId });
    new CfnOutput(this, 'ClientId', { value: p.userPoolClient.userPoolClientId });
  }
}
