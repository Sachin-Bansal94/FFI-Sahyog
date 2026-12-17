import { expect, it } from 'vitest';
import { mkUser } from './helpers';
import * as analytics from '../backend/src/services/analytics';
import { rateLimit } from '../backend/src/lib/ratelimit';

it('isolates warm dashboard caches and rejects cross-module reads', async () => {
  const admin = await mkUser('ADMIN');
  const blood = await mkUser('COORDINATOR', ['BLOODLINE']);
  const winter = await mkUser('COORDINATOR', ['WINTER']);
  const volunteer = await mkUser('VOLUNTEER', ['WINTER', 'BLOODLINE']);
  await analytics.overview(admin);
  expect((await analytics.overview(blood)).winter).toBeUndefined();
  expect((await analytics.overview(winter)).bloodline).toBeUndefined();
  expect((await analytics.overview(blood)).recent).toEqual([]);
  expect((await analytics.impact(winter, '2026-12-01', '2026-12-17')).current).not.toHaveProperty('verifiedUnits');
  for (const [fn, actor] of [[analytics.readiness, winter], [analytics.winterDash, blood],
    [analytics.bloodline, winter], [analytics.overview, volunteer], [analytics.readiness, volunteer],
    [analytics.winterDash, volunteer]] as const) {
    await expect(fn(actor)).rejects.toMatchObject({status: 403});
  }
});
it('atomically limits concurrent attempts per actor and bucket', async () => {
  const attempts = await Promise.allSettled(Array.from({length: 6}, () => rateLimit('one','claim',2,86400)));
  expect(attempts.filter(a => a.status === 'fulfilled')).toHaveLength(2);
  for (const a of attempts) if (a.status === 'rejected') expect(a.reason.status).toBe(429);
  await rateLimit('two','claim',2);
  await rateLimit('one','import',2);
});
