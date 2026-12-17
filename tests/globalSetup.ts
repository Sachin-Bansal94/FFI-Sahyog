// Wipes the dedicated SAHAYOG TEST table before a run (never touches the production table).
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, ScanCommand, BatchWriteCommand } from '@aws-sdk/lib-dynamodb';
export default async function setup() {
  const TABLE = 'SahayogTest';
  if (process.env.TABLE_NAME && process.env.TABLE_NAME !== TABLE) throw new Error('Refusing to wipe a non-test table');
  const doc = DynamoDBDocumentClient.from(new DynamoDBClient({ region: 'ap-southeast-2' }));
  let start: any;
  do {
    const r = await doc.send(new ScanCommand({ TableName: TABLE, ProjectionExpression: 'PK, SK', ExclusiveStartKey: start }));
    const items = r.Items ?? [];
    for (let i = 0; i < items.length; i += 25) {
      let req: any = { [TABLE]: items.slice(i, i + 25).map((k) => ({ DeleteRequest: { Key: { PK: k.PK, SK: k.SK } } })) };
      for (let a = 0; a < 6 && Object.keys(req).length; a++) { const w = await doc.send(new BatchWriteCommand({ RequestItems: req })); req = w.UnprocessedItems && Object.keys(w.UnprocessedItems).length ? w.UnprocessedItems : {}; }
    }
    start = r.LastEvaluatedKey;
  } while (start);
}
