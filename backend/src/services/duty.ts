import type { z } from 'zod';
import { dutyInput, availabilityDeclInput } from '@sahayog/shared';
import { batchGet, deleteItem, getItem, putItem, queryAll } from '../lib/db';
import { K } from '../lib/keys';
import { notFound, badRequest } from '../lib/errors';
import { iso } from '../lib/clock';
import { assignmentAlerts, auditOp, requireCoordinator, type Actor } from './common';
import { transact } from '../lib/db';

export async function assignDuty(actor: Actor, input: z.infer<typeof dutyInput>) {
  requireCoordinator(actor, 'BLOODLINE');
  const u = await getItem(K.user(input.userId));
  if (!u || u.status !== 'ACTIVE') throw notFound('Volunteer not found or inactive');
  if (u.role !== 'ADMIN' && !u.modules?.includes('BLOODLINE')) throw badRequest('Choose a member with Bloodline access');
  const item = { ...K.duty(input.date, input.period, input.userId), kind: 'DUTY', date: input.date, period: input.period, userId: input.userId, userName: u.name, backup: input.backup, assignedBy: actor.id, createdAt: iso(), GSI1PK: `USER#${input.userId}`, GSI1SK: `DUTY#${input.date}#${input.period}` };
  const r = await transact([{ Put: { TableName: process.env.TABLE_NAME, Item: item, ConditionExpression: 'attribute_not_exists(PK) OR #b <> :b', ExpressionAttributeNames: {'#b':'backup'}, ExpressionAttributeValues: {':b': input.backup} } }, ...assignmentAlerts(input.userId, 'DUTY_ASSIGNED', [input.date, input.period, input.backup ? 'Backup' : 'Primary'].join(' / ')), auditOp(actor, 'DUTY_ASSIGNED', `DUTY#${input.date}`, { period: input.period, userId: input.userId, backup: input.backup })]);
  if (!r.ok) {
    const current = await getItem(K.duty(input.date, input.period, input.userId), true);
    if (current?.backup !== input.backup) throw badRequest('Could not assign duty');
    return current;
  }
  return item;
}
export async function removeDuty(actor: Actor, date: string, period: string, userId: string) {
  requireCoordinator(actor, 'BLOODLINE');
  await deleteItem(K.duty(date, period, userId));
}
export async function listDuty(from: string, days = 14) {
  const out: any[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(Date.parse(from + 'T00:00:00Z') + i * 86_400_000).toISOString().slice(0, 10);
    out.push(...(await queryAll({ pk: `DUTY#${d}` })));
  }
  return out;
}
export async function declareAvailability(actor: Actor, input: z.infer<typeof availabilityDeclInput>) {
  await putItem({ PK: `USER#${actor.id}`, SK: `AVAIL#${input.date}`, kind: 'AVAIL', date: input.date, available: input.available, updatedAt: iso() });
}
/** Volunteers on duty now. Primary volunteers who declared themselves unavailable are skipped; backups are used only when no primary remains. */
export async function dutyVolunteers(date: string, period: string): Promise<{ id: string; name: string; email: string }[]> {
  const rows = (await queryAll<any>({ pk: `DUTY#${date}`, skBegins: `${period}#` }));
  if (!rows.length) return [];
  const users = await batchGet<any>(rows.map((r) => K.user(r.userId)));
  const avail = await batchGet<any>(rows.map((r) => ({ PK: `USER#${r.userId}`, SK: `AVAIL#${date}` })));
  const notAvail = new Set(avail.filter((a) => a.available === false).map((a) => a.PK.slice(5)));
  const active = new Map(users.filter((u) => u.status === 'ACTIVE').map((u) => [u.id, u]));
  const pick = (backup: boolean) => rows.filter((r) => r.backup === backup && active.has(r.userId) && !notAvail.has(r.userId)).map((r) => ({ id: r.userId, name: active.get(r.userId).name, email: active.get(r.userId).email }));
  const primary = pick(false);
  return primary.length ? primary : pick(true);
}
