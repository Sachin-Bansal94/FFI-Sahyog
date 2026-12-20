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

it('allows empty browser preflights while protecting application requests', async () => {
  const { handler } = await import('../backend/src/handlers/api');
  const request = (method: string) =>
    handler({ rawPath: '/me', requestContext: { http: { method } } } as any);
  await expect(request('OPTIONS')).resolves.toEqual({ statusCode: 204, body: '' });
  await expect(request('GET')).resolves.toMatchObject({ statusCode: 401 });
});

it('serves operational reports through both paths with identical access controls', async () => {
  const { handler } = await import('../backend/src/handlers/api');
  const volunteer = await mkUser('VOLUNTEER');
  const admin = await mkUser('ADMIN');
  const call = async (sub: string, path: string) => {
    const response = await handler({
      rawPath: path,
      requestContext: { http: { method: 'GET' }, authorizer: { jwt: { claims: { sub } } } },
    } as any);
    if (typeof response === 'string') throw Error('Unexpected response');
    return response;
  };
  for (const prefix of ['/analytics', '/reports']) {
    expect((await call(volunteer.id, prefix + '/overview')).statusCode).toBe(403);
    expect((await call(volunteer.id, prefix + '/personal')).statusCode).toBe(200);
    expect((await call(admin.id, prefix + '/overview')).statusCode).toBe(200);
  }
  expect((await call(admin.id, '/reports/overview')).body).toEqual((await call(admin.id, '/analytics/overview')).body);
});
