import { describe, it, expect } from 'vitest';
import { setUserActive, updateUser } from '../backend/src/services/users';
import { getActor } from '../backend/src/services/common';
import { updateItem, getItem } from '../backend/src/lib/db';
import { K } from '../backend/src/lib/keys';
import { mkUser, toggled } from './helpers';

describe('Scenario L: deactivated users are refused immediately', () => {
  it('existing token holder fails the authoritative check; Cognito disabled', async () => {
    const admin = await mkUser('ADMIN', ['BLOODLINE'], 'adm', true); const second = await mkUser('ADMIN', ['BLOODLINE'], 'adm2', true);
    const v = await mkUser('VOLUNTEER');
    await expect(getActor(v.id)).resolves.toMatchObject({ id: v.id });
    await setUserActive(admin, v.id, false);
    await expect(getActor(v.id)).rejects.toMatchObject({ status: 403 });
    expect(toggled.some((t) => t.email === v.email && t.enabled === false)).toBe(true);
    await setUserActive(admin, v.id, true);
    await expect(getActor(v.id)).resolves.toBeTruthy();
    void second;
  });
  it('role changes take effect on the next request', async () => {
    const admin = await mkUser('ADMIN', ['BLOODLINE'], 'adm', true); const v = await mkUser('VOLUNTEER');
    await updateUser(admin, v.id, { role: 'COORDINATOR' });
    expect((await getActor(v.id)).role).toBe('COORDINATOR');
  });
});

describe('Last active administrator is protected, even under concurrency', () => {
  it('two admins demoting/deactivating each other concurrently leave exactly one', async () => {
    await updateItem(K.adminCount, 'SET activeAdmins = :z', undefined, { ':z': 0 });
    const a = await mkUser('ADMIN', ['BLOODLINE'], 'a', true); const b = await mkUser('ADMIN', ['BLOODLINE'], 'b', true);
    const rs = await Promise.allSettled([setUserActive(a, b.id, false), setUserActive(b, a.id, false)]);
    expect(rs.filter((r) => r.status === 'fulfilled').length).toBe(1);
    expect((await getItem(K.adminCount))?.activeAdmins).toBe(1);
    const survivor = rs[0]!.status === 'fulfilled' ? a : b;
    await expect(updateUser(survivor, survivor.id, { role: 'VOLUNTEER' })).rejects.toMatchObject({ code: 'LAST_ADMIN' });
  });
});
