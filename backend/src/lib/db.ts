import { DynamoDBClient, TransactionCanceledException } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand, QueryCommand, TransactWriteCommand, UpdateCommand, DeleteCommand, BatchGetCommand } from '@aws-sdk/lib-dynamodb';

export const table = () => process.env.TABLE_NAME!;
const localPort = process.env.VITEST ? 18543 : process.env.SAHAYOG_LOCAL === 'team' ? 18546 : process.env.SAHAYOG_LOCAL === 'preview' ? 18545 : process.env.SAHAYOG_LOCAL === '1' ? 18544 : undefined;
const client = new DynamoDBClient({
  region: process.env.REGION ?? 'ap-southeast-2',
  ...(localPort && {
    endpoint: 'http://127.0.0.1:' + localPort,
    credentials: { accessKeyId: 'localtest', secretAccessKey: 'localtest' },
  }),
});
export const doc = DynamoDBDocumentClient.from(client, { marshallOptions: { removeUndefinedValues: true } });
export type Item = Record<string, any>;
export type Key = { PK: string; SK: string };

export async function getItem<T = Item>(key: Key, consistent = true): Promise<T | undefined> {
  const r = await doc.send(new GetCommand({ TableName: table(), Key: key, ConsistentRead: consistent }));
  return r.Item as T | undefined;
}
export async function batchGet<T = Item>(keys: Key[]): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < keys.length; i += 100) {
    let req: any = { [table()]: { Keys: keys.slice(i, i + 100), ConsistentRead: true } };
    for (let a = 0; a < 5 && req && Object.keys(req).length; a++) {
      const r = await doc.send(new BatchGetCommand({ RequestItems: req }));
      out.push(...((r.Responses?.[table()] ?? []) as T[]));
      req = r.UnprocessedKeys && Object.keys(r.UnprocessedKeys).length ? r.UnprocessedKeys : undefined; // handle unprocessed keys
    }
  }
  return out;
}
export async function putItem(item: Item, cond?: { expr: string; names?: Record<string, string>; values?: Record<string, any> }) {
  await doc.send(new PutCommand({ TableName: table(), Item: item, ConditionExpression: cond?.expr, ExpressionAttributeNames: cond?.names, ExpressionAttributeValues: cond?.values }));
}
export async function updateItem(key: Key, expr: string, names?: Record<string, string>, values?: Record<string, any>, cond?: string) {
  await doc.send(new UpdateCommand({ TableName: table(), Key: key, UpdateExpression: expr, ConditionExpression: cond, ExpressionAttributeNames: names, ExpressionAttributeValues: values }));
}
export async function deleteItem(key: Key, cond?: string, names?: Record<string, string>, values?: Record<string, any>) {
  await doc.send(new DeleteCommand({ TableName: table(), Key: key, ConditionExpression: cond, ExpressionAttributeNames: names, ExpressionAttributeValues: values }));
}
export const isCondFail = (e: any) => e?.name === 'ConditionalCheckFailedException';

export interface QueryOpts { index?: 'GSI1' | 'GSI2'; pk: string; skBegins?: string; skLte?: string; skBetween?: [string, string]; limit?: number; cursor?: string; forward?: boolean; consistent?: boolean; filter?: { expr: string; names?: Record<string, string>; values?: Record<string, any> } }
export async function query<T = Item>(o: QueryOpts): Promise<{ items: T[]; cursor?: string }> {
  const pkn = o.index ? `${o.index}PK` : 'PK', skn = o.index ? `${o.index}SK` : 'SK';
  let kce = `#pk = :pk`; const names: Record<string, string> = { '#pk': pkn }; const values: Record<string, any> = { ':pk': o.pk };
  if (o.skBegins !== undefined) { kce += ` AND begins_with(#sk, :sk)`; names['#sk'] = skn; values[':sk'] = o.skBegins; }
  if (o.skLte !== undefined) { kce += ` AND #sk <= :sk`; names['#sk'] = skn; values[':sk'] = o.skLte; }
  if (o.skBetween) { kce += ` AND #sk BETWEEN :a AND :b`; names['#sk'] = skn; values[':a'] = o.skBetween[0]; values[':b'] = o.skBetween[1]; }
  if (o.filter) { Object.assign(names, o.filter.names); Object.assign(values, o.filter.values); }
  const items: T[] = []; let start = o.cursor ? JSON.parse(Buffer.from(o.cursor, 'base64url').toString()) : undefined;
  const want = o.limit ?? 100;
  // Loop: filters can return short pages; always follow LastEvaluatedKey until we have enough
  do {
    const r = await doc.send(new QueryCommand({ TableName: table(), IndexName: o.index, KeyConditionExpression: kce, FilterExpression: o.filter?.expr, ExpressionAttributeNames: names, ExpressionAttributeValues: values, ScanIndexForward: o.forward ?? true, Limit: want, ExclusiveStartKey: start, ConsistentRead: o.index ? undefined : o.consistent }));
    items.push(...((r.Items ?? []) as T[])); start = r.LastEvaluatedKey;
  } while (start && items.length < want);
  return { items, cursor: start ? Buffer.from(JSON.stringify(start)).toString('base64url') : undefined };
}
export async function queryAll<T = Item>(o: Omit<QueryOpts, 'cursor' | 'limit'>, max = 1000): Promise<T[]> {
  const out: T[] = []; let cursor: string | undefined;
  do { const r = await query<T>({ ...o, cursor, limit: 100 }); out.push(...r.items); cursor = r.cursor; } while (cursor && out.length < max);
  return out;
}

// ---- Transactions ----
export type TxOp = { Put?: any; Update?: any; Delete?: any; ConditionCheck?: any };
export const tPut = (item: Item, cond?: string, names?: Record<string, string>, values?: Record<string, any>): TxOp => ({ Put: { TableName: table(), Item: item, ConditionExpression: cond, ExpressionAttributeNames: names, ExpressionAttributeValues: values } });
export const tUpdate = (key: Key, expr: string, cond?: string, names?: Record<string, string>, values?: Record<string, any>): TxOp => ({ Update: { TableName: table(), Key: key, UpdateExpression: expr, ConditionExpression: cond, ExpressionAttributeNames: names, ExpressionAttributeValues: values } });
export const tDelete = (key: Key, cond?: string, names?: Record<string, string>, values?: Record<string, any>): TxOp => ({ Delete: { TableName: table(), Key: key, ConditionExpression: cond, ExpressionAttributeNames: names, ExpressionAttributeValues: values } });
export const tCheck = (key: Key, cond: string, names?: Record<string, string>, values?: Record<string, any>): TxOp => ({ ConditionCheck: { TableName: table(), Key: key, ConditionExpression: cond, ExpressionAttributeNames: names, ExpressionAttributeValues: values } });

export type TxResult = { ok: true } | { ok: false; failed: number[]; conflict: boolean };
/** Executes a transaction. Retries transient TransactionConflicts; reports which op indexes failed their condition. */
export async function transact(ops: TxOp[]): Promise<TxResult> {
  for (let attempt = 0; ; attempt++) {
    try { await doc.send(new TransactWriteCommand({ TransactItems: ops as any })); return { ok: true }; }
    catch (e: any) {
      if (!(e instanceof TransactionCanceledException) && e?.name !== 'TransactionCanceledException') throw e;
      const reasons: { Code?: string }[] = e.CancellationReasons ?? [];
      const conflict = reasons.some((r) => r.Code === 'TransactionConflict' || r.Code === 'ThrottlingError');
      if (conflict && attempt < 4) { await new Promise((r) => setTimeout(r, 30 * 2 ** attempt + Math.random() * 30)); continue; }
      return { ok: false, failed: reasons.map((r, i) => (r.Code === 'ConditionalCheckFailed' ? i : -1)).filter((i) => i >= 0), conflict };
    }
  }
}
