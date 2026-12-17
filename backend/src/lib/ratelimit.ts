import { updateItem } from './db';
import { now } from './clock';
import { AppError } from './errors';
/** Fixed-window per-user limiter backed by an atomic DynamoDB counter. */
export async function rateLimit(userId: string, bucket: string, max: number, windowSec = 60) {
  const w = Math.floor(now() / 1000 / windowSec);
  try { await updateItem({ PK: `RL#${userId}#${bucket}`, SK: String(w) }, 'ADD hits :one SET #t = :ttl', { '#t': 'ttl' }, { ':one': 1, ':ttl': (w + 2) * windowSec, ':max': max }, 'attribute_not_exists(hits) OR hits < :max'); }
  catch (e: any) { if (e?.name === 'ConditionalCheckFailedException') throw new AppError(429, 'RATE_LIMITED', 'Too many requests, please slow down'); throw e; }
}
