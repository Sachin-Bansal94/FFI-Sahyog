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
  for (const [fn, actor] of [
    [analytics.readiness, winter],
    [analytics.winterDash, blood],
    [analytics.bloodline, winter],
    [analytics.overview, volunteer],
    [analytics.readiness, volunteer],
    [analytics.winterDash, volunteer],
  ] as const) {
    await expect(fn(actor)).rejects.toMatchObject({ status: 403 });
  }
});
it('atomically limits concurrent attempts per actor and bucket', async () => {
  const attempts = await Promise.allSettled(Array.from({ length: 6 }, () => rateLimit('one', 'claim', 2, 86400)));
  expect(attempts.filter((a) => a.status === 'fulfilled')).toHaveLength(2);
  for (const a of attempts) if (a.status === 'rejected') expect(a.reason.status).toBe(429);
  await rateLimit('two', 'claim', 2);
  await rateLimit('one', 'import', 2);
});

it('guards HTTP routes even with a valid identity and a known case ID', async () => {
  const { handler } = await import('../backend/src/handlers/api');
  const { mkCase } = await import('./helpers');
  const admin = await mkUser('ADMIN');
  const volunteer = await mkUser('VOLUNTEER', ['BLOODLINE']);
  const winter = await mkUser('COORDINATOR', ['WINTER']);
  const c = await mkCase(admin);
  const request = (sub: string, rawPath: string) =>
    handler({
      rawPath,
      requestContext: { http: { method: 'GET' }, authorizer: { jwt: { claims: { sub } } } },
    } as any);
  for (const p of ['/users', '/duty', '/cases/mine', '/analytics/readiness', '/cases/' + c.id]) {
    await expect(request(winter.id, p)).resolves.toMatchObject({ statusCode: 403 });
  }
  for (const p of ['/cases', '/cases/escalated', '/winter/inventory', '/analytics/overview', '/audit']) {
    await expect(request(volunteer.id, p)).resolves.toMatchObject({ statusCode: 403 });
  }
  await expect(request(admin.id, '/cases/' + c.id)).resolves.toMatchObject({ statusCode: 200 });
});

it('does not convert emergency willingness into registry consent', async () => {
  const { mkDonor } = await import('./helpers');
  const { approveExternalForRegistry } = await import('../backend/src/services/reservations');
  const admin = await mkUser('ADMIN');
  const d = await mkDonor({ registryStatus: 'CASE_ONLY', consent: true });
  await expect(approveExternalForRegistry(admin, d.id)).rejects.toMatchObject({ status: 403 });
});

it('prevents a case-only referral from being claimed on a different case', async () => {
  const { mkCase, mkDonor, accepted } = await import('./helpers');
  const { claimDonor } = await import('../backend/src/services/reservations');
  const coordinator = await mkUser('COORDINATOR');
  const c = await mkCase(coordinator);
  await accepted(coordinator, c.id);
  const d = await mkDonor({ registryStatus: 'CASE_ONLY' });
  await expect(claimDonor(coordinator, c.id, d.id)).rejects.toMatchObject({ code: 'DONOR_NOT_CONTACTABLE' });
});

it('rejects malformed, unsigned, tampered, and wrong-scope pagination cursors with 400', async () => {
  const { handler } = await import('../backend/src/handlers/api');
  const { encodeCursor } = await import('../backend/src/lib/db');
  const coord = await mkUser('COORDINATOR', ['BLOODLINE']);
  const req = (query: Record<string, string>) =>
    handler({
      rawPath: '/donors',
      queryStringParameters: query,
      requestContext: { http: { method: 'GET' }, authorizer: { jwt: { claims: { sub: coord.id } } } },
    } as any);

  const unsigned = Buffer.from(JSON.stringify({ PK: 'DONOR#1', SK: 'PROFILE', GSI1PK: 'BG#O+', GSI1SK: 'AVAILABLE#1' })).toString('base64url');
  const validForA = await encodeCursor({ PK: 'DONOR#1', SK: 'PROFILE', GSI1PK: 'BG#A+', GSI1SK: 'AVAILABLE#1' }, 'GSI1:BG#A+:true');
  const tampered = validForA.slice(0, -1) + (validForA.endsWith('a') ? 'b' : 'a');

  for (const cursor of ['not-a-cursor', unsigned, tampered, validForA]) {
    await expect(req({ bloodGroup: 'O+', cursor })).resolves.toMatchObject({ statusCode: 400 });
  }
});

it('rejects donor pagination cursors reused with mismatched secondary filters', async () => {
  const { handler } = await import('../backend/src/handlers/api');
  const { encodeCursor } = await import('../backend/src/lib/db');
  const coord = await mkUser('COORDINATOR', ['BLOODLINE']);
  const req = (query: Record<string, string>) =>
    handler({
      rawPath: '/donors',
      queryStringParameters: query,
      requestContext: { http: { method: 'GET' }, authorizer: { jwt: { claims: { sub: coord.id } } } },
    } as any);

  const cursor = await encodeCursor(
    { PK: 'DONOR#1', SK: 'PROFILE', GSI1PK: 'BG#O+', GSI1SK: 'AVAILABLE#1' },
    'GSI1:BG#O+:true:bg=O+:cat=STUDENT:av=AVAILABLE:q=asha',
  );
  await expect(req({ bloodGroup: 'O+', category: 'LOCAL', availability: 'AVAILABLE', text: 'asha', cursor })).resolves.toMatchObject({ statusCode: 400 });
  await expect(req({ bloodGroup: 'O+', category: 'STUDENT', availability: 'UNKNOWN', text: 'asha', cursor })).resolves.toMatchObject({ statusCode: 400 });
  await expect(req({ bloodGroup: 'O+', category: 'STUDENT', availability: 'AVAILABLE', text: 'bilal', cursor })).resolves.toMatchObject({ statusCode: 400 });
  // Normalized equivalent (different casing/whitespace on text) succeeds
  await expect(req({ bloodGroup: 'O+', category: 'STUDENT', availability: 'AVAILABLE', text: '  Asha  ', cursor })).resolves.toMatchObject({ statusCode: 200 });
});
