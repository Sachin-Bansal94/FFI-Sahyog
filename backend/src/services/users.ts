import type { z } from 'zod';
import { createUserInput, updateUserInput } from '@sahayog/shared';
import { getItem, query, transact, tPut, tUpdate, tCheck, queryAll } from '../lib/db';
import { K } from '../lib/keys';
import { conflict, forbidden, notFound } from '../lib/errors';
import { now, iso } from '../lib/clock';
import { auditOp, effects, requireAdmin, type Actor } from './common';
import { log } from '../lib/log';

export const publicUser = (u: any) => ({ id: u.id, email: u.email, name: u.name, role: u.role, modules: u.modules, status: u.status, createdAt: u.createdAt });

export async function createUser(actor: Actor, input: z.infer<typeof createUserInput>) {
  requireAdmin(actor);
  const sub = await effects.cognitoCreate(input.email, input.name);
  const t = iso();
  const item = { ...K.user(sub), kind: 'USER', id: sub, email: input.email, name: input.name, role: input.role, modules: input.modules, status: 'ACTIVE', version: 1, createdAt: t, createdBy: actor.id, GSI1PK: `ROLE#${input.role}`, GSI1SK: input.name.toLowerCase() };
  const ops = [tPut(item, 'attribute_not_exists(PK)'), auditOp(actor, 'USER_CREATED', `USER#${sub}`, { role: input.role })];
  if (input.role === 'ADMIN') ops.push(tUpdate(K.adminCount, 'ADD activeAdmins :one', undefined, undefined, { ':one': 1 }));
  const r = await transact(ops);
  if (!r.ok) throw conflict('USER_EXISTS', 'User already exists');
  return publicUser(item);
}

export async function listUsers(actor: Actor) {
  if (actor.role === 'VOLUNTEER') throw forbidden();
  const out: any[] = [];
  for (const role of ['ADMIN', 'COORDINATOR', 'VOLUNTEER']) out.push(...(await queryAll({ index: 'GSI1', pk: `ROLE#${role}` })));
  return out.map(publicUser);
}

/** Core guard: demoting/deactivating an active ADMIN decrements the admin counter with condition activeAdmins >= 2. */
async function mutateUser(actor: Actor, id: string, change: { role?: string; modules?: string[]; name?: string; status?: 'ACTIVE' | 'INACTIVE' }, action: string) {
  requireAdmin(actor);
  for (let attempt = 0; attempt < 4; attempt++) {
    const u = await getItem(K.user(id), true);
    if (!u) throw notFound('User not found');
    const newRole = change.role ?? u.role, newStatus = change.status ?? u.status;
    const wasActiveAdmin = u.role === 'ADMIN' && u.status === 'ACTIVE', willBeActiveAdmin = newRole === 'ADMIN' && newStatus === 'ACTIVE';
    const sets = ['version = version + :one', '#r = :role', '#s = :status', 'modules = :modules', '#n = :name', 'GSI1PK = :g1', 'GSI1SK = :g1s'];
    const ops = [tUpdate(K.user(id), 'SET ' + sets.join(', '), 'version = :v', { '#r': 'role', '#s': 'status', '#n': 'name' },
      { ':one': 1, ':role': newRole, ':status': newStatus, ':modules': change.modules ?? u.modules, ':name': change.name ?? u.name, ':g1': `ROLE#${newRole}`, ':g1s': (change.name ?? u.name).toLowerCase(), ':v': u.version }),
      auditOp(actor, action, `USER#${id}`, { from: { role: u.role, status: u.status }, to: { role: newRole, status: newStatus } })];
    if (wasActiveAdmin && !willBeActiveAdmin) ops.push(tUpdate(K.adminCount, 'ADD activeAdmins :neg', 'activeAdmins >= :two', undefined, { ':neg': -1, ':two': 2 }));
    if (!wasActiveAdmin && willBeActiveAdmin) ops.push(tUpdate(K.adminCount, 'ADD activeAdmins :one', undefined, undefined, { ':one': 1 }));
    const r = await transact(ops);
    if (r.ok) return u;
    if (r.failed.includes(2) && wasActiveAdmin && !willBeActiveAdmin) throw conflict('LAST_ADMIN', 'Cannot remove or deactivate the last active administrator');
    // version conflict → retry with fresh read
  }
  throw conflict('CONFLICT', 'Concurrent modification, please retry');
}

export async function updateUser(actor: Actor, id: string, input: z.infer<typeof updateUserInput>) {
  await mutateUser(actor, id, input, 'USER_UPDATED');
  return publicUser(await getItem(K.user(id)));
}
export async function setUserActive(actor: Actor, id: string, active: boolean) {
  if (!active && id === actor.id) throw forbidden('You cannot deactivate your own account');
  const u = await mutateUser(actor, id, { status: active ? 'ACTIVE' : 'INACTIVE' }, active ? 'USER_REACTIVATED' : 'USER_DEACTIVATED');
  // App-level status is already authoritative (consistent read every request). Now disable Cognito + revoke sessions.
  try { await effects.cognitoSetEnabled(u.email, active); } catch (e) { log.error('cognito toggle failed', { userId: id, err: String(e) }); }
  return publicUser(await getItem(K.user(id)));
}
export async function bootstrapAdmin(sub: string, email: string, name: string) {
  const item = { ...K.user(sub), kind: 'USER', id: sub, email, name, role: 'ADMIN', modules: ['BLOODLINE', 'WINTER'], status: 'ACTIVE', version: 1, createdAt: iso(), createdBy: 'bootstrap', GSI1PK: 'ROLE#ADMIN', GSI1SK: name.toLowerCase() };
  const r = await transact([tPut(item, 'attribute_not_exists(PK)'), tUpdate(K.adminCount, 'ADD activeAdmins :one', undefined, undefined, { ':one': 1 })]);
  return r.ok;
}
