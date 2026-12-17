import { DescribeTableCommand, DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { GetFunctionConfigurationCommand, LambdaClient, ListFunctionsCommand } from '@aws-sdk/client-lambda';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
const out = JSON.parse(readFileSync(resolve(import.meta.dirname, '../cdk-outputs.json'), 'utf8'));
export const ENV = {
  region: 'ap-southeast-2',
  userPoolId: out.SahayogApp.UserPoolId as string,
  clientId: out.SahayogApp.ClientId as string,
  apiUrl: out.SahayogApp.ApiUrl as string,
  appId: out.SahayogFrontend?.AppId as string,
  origin: out.SahayogFrontend?.Origin as string,
};

const expected = '570468867597';
const region = ENV.region;
const tableName = 'Sahayog';
const denied = () => new Error('Demo write guard refused target or missing explicit synthetic confirmation');
if (
  process.env.SAHAYOG_CONFIRM !== 'synthetic-only:' + expected + ':' + region + ':' + tableName ||
  (process.env.TABLE_NAME && process.env.TABLE_NAME !== tableName) ||
  (process.env.AWS_REGION && process.env.AWS_REGION !== region) ||
  Object.keys(process.env).some((k) => k.startsWith('AWS_ENDPOINT_URL')) ||
  process.argv.includes('--force')
)
  throw denied();
const config = { region, ignoreConfiguredEndpointUrls: true };
const lambda = new LambdaClient(config);
const functions = await lambda.send(new ListFunctionsCommand({}));
const api = functions.Functions?.find((f) => f.FunctionName?.startsWith('SahayogApp-Api'));
if (!api?.FunctionArn?.startsWith('arn:aws:lambda:' + region + ':' + expected + ':')) throw denied();
const live = (await lambda.send(new GetFunctionConfigurationCommand({ FunctionName: api.FunctionArn })))
  .Environment?.Variables;
const table = (await new DynamoDBClient(config).send(new DescribeTableCommand({ TableName: tableName }))).Table;
if (
  table?.TableArn !== 'arn:aws:dynamodb:' + region + ':' + expected + ':table/' + tableName ||
  live?.DEMO_MODE !== 'true' ||
  live.TABLE_NAME !== tableName ||
  !live.HMAC_SECRET_ARN ||
  live.USER_POOL_ID !== ENV.userPoolId ||
  live.CLIENT_ID !== ENV.clientId ||
  !/^https:\/\/[a-z0-9]+\.execute-api\.ap-southeast-2\.amazonaws\.com\/?$/.test(ENV.apiUrl)
)
  throw denied();
Object.assign(process.env, {
  REGION: region,
  AWS_REGION: region,
  TABLE_NAME: tableName,
  USER_POOL_ID: ENV.userPoolId,
  DEMO_MODE: 'true',
  HMAC_SECRET_ARN: live.HMAC_SECRET_ARN,
  AWS_IGNORE_CONFIGURED_ENDPOINT_URLS: 'true',
});
export const SECRETS_FILE = resolve(import.meta.dirname, '../.demo-secrets.json');
export const loadSecrets = (): Record<string, any> =>
  existsSync(SECRETS_FILE) ? JSON.parse(readFileSync(SECRETS_FILE, 'utf8')) : {};
