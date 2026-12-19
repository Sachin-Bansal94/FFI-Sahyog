import { CreateTableCommand, DynamoDBClient } from '@aws-sdk/client-dynamodb';
export default async function setup() {
  await createLocalTable();
}
export async function createLocalTable(mode: 'test' | 'sandbox' | 'preview' | 'team' = 'test') {
  const client = new DynamoDBClient({
    region: 'ap-southeast-2',
    endpoint: mode === 'test' ? 'http://127.0.0.1:18543' : mode === 'team' ? 'http://127.0.0.1:18546' : mode === 'preview' ? 'http://127.0.0.1:18545' : 'http://127.0.0.1:18544',
    credentials: { accessKeyId: 'localtest', secretAccessKey: 'localtest' },
  });
  const keys = (prefix: string) => [
    { AttributeName: prefix + 'PK', KeyType: 'HASH' as const },
    { AttributeName: prefix + 'SK', KeyType: 'RANGE' as const },
  ];
  // Never scan or wipe an existing table. Start a fresh in-memory instance for each run.
  await client.send(
    new CreateTableCommand({
      TableName: mode === 'test' ? 'SahayogTest' : 'SahayogLocal',
      BillingMode: 'PAY_PER_REQUEST',
      KeySchema: keys(''),
      AttributeDefinitions: ['', 'GSI1', 'GSI2']
        .flatMap(keys)
        .map(({ AttributeName }) => ({ AttributeName, AttributeType: 'S' })),
      GlobalSecondaryIndexes: ['GSI1', 'GSI2'].map((IndexName) => ({
        IndexName,
        KeySchema: keys(IndexName),
        Projection: { ProjectionType: 'ALL' },
      })),
    }),
  );
}
