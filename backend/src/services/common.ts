import { SchedulerClient, CreateScheduleCommand } from '@aws-sdk/client-scheduler';
import { CognitoIdentityProviderClient, AdminCreateUserCommand, AdminDisableUserCommand, AdminEnableUserCommand, AdminUserGlobalSignOutCommand } from '@aws-sdk/client-cognito-identity-provider';
import { LambdaClient, InvokeCommand } from '@aws-sdk/client-lambda';
import type { Module, Role } from '@sahayog/shared';
import { forbidden, unauthorized } from '../lib/errors';
import { getItem, putItem, isCondFail, tPut, type Item } from '../lib/db';
import { K } from '../lib/keys';
import { newId } from '../lib/ids';
import { now, iso, padMonth } from '../lib/clock-ext';
import { padTs } from '../lib/keys';
import { log } from '../lib/log';

export interface Actor { id: string; email: string; name: string; role: Role; modules: Module[]; status: string }

/** Authoritative actor: strongly consistent read of the current DynamoDB user record on every request. */
export async function getActor(sub: string | undefined): Promise<Actor> {
  if (!sub) throw unauthorized();
  const u = await getItem(K.user(sub), true);
  if (!u) throw forbidden('No application account for this identity');
  if (u.status !== 'ACTIVE') throw forbidden('Account is deactivated');
  return { id: u.id, email: u.email, name: u.name, role: u.role, modules: u.modules ?? [], status: u.status };
}
export const isAdmin = (a: Actor) => a.role === 'ADMIN';
export const hasModule = (a: Actor, m: Module) => isAdmin(a) || a.modules.includes(m);
export const isCoordinator = (a: Actor, m: Module) => isAdmin(a) || (a.role === 'COORDINATOR' && a.modules.includes(m));
export function requireAdmin(a: Actor) { if (!isAdmin(a)) throw forbidden('Administrator only'); }
export function requireCoordinator(a: Actor, m: Module) { if (!isCoordinator(a, m)) throw forbidden('Coordinator permission required'); }
export function requireModule(a: Actor, m: Module) { if (!hasModule(a, m)) throw forbidden('No access to this module'); }

// ---- Pluggable AWS side effects (stubbed in tests) ----
export interface Effects {
  createSchedule(caseId: string, atMs: number): Promise<void>;
  cognitoCreate(email: string, name: string): Promise<string>;
  cognitoSetEnabled(email: string, enabled: boolean): Promise<void>;
  invokeMailer(): Promise<void>;
}
const region = () => process.env.REGION ?? 'ap-southeast-2';
export const awsEffects: Effects = {
  async createSchedule(caseId, atMs) {
    const at = new Date(atMs).toISOString().slice(0, 19);
    try {
      await new SchedulerClient({ region: region() }).send(new CreateScheduleCommand({
        Name: `esc-${caseId}`, GroupName: process.env.SCHEDULE_GROUP, ScheduleExpression: `at(${at})`, ScheduleExpressionTimezone: 'UTC',
        FlexibleTimeWindow: { Mode: 'OFF' }, ActionAfterCompletion: 'DELETE',
        Target: { Arn: process.env.ESCALATION_ARN!, RoleArn: process.env.SCHEDULER_ROLE_ARN!, Input: JSON.stringify({ caseId }) },
      }));
    } catch (e: any) { if (e?.name !== 'ConflictException') throw e; }
  },
  async cognitoCreate(email, name) {
    const r = await new CognitoIdentityProviderClient({ region: region() }).send(new AdminCreateUserCommand({
      UserPoolId: process.env.USER_POOL_ID, Username: email, DesiredDeliveryMediums: ['EMAIL'],
      UserAttributes: [{ Name: 'email', Value: email }, { Name: 'email_verified', Value: 'true' }, { Name: 'name', Value: name }],
    }));
    return r.User!.Attributes!.find((a) => a.Name === 'sub')!.Value!;
  },
  async cognitoSetEnabled(email, enabled) {
    const c = new CognitoIdentityProviderClient({ region: region() });
    if (enabled) await c.send(new AdminEnableUserCommand({ UserPoolId: process.env.USER_POOL_ID, Username: email }));
    else { await c.send(new AdminDisableUserCommand({ UserPoolId: process.env.USER_POOL_ID, Username: email })); await c.send(new AdminUserGlobalSignOutCommand({ UserPoolId: process.env.USER_POOL_ID, Username: email })); }
  },
  async invokeMailer() {
    if (!process.env.MAILER_ARN) return;
    await new LambdaClient({ region: region() }).send(new InvokeCommand({ FunctionName: process.env.MAILER_ARN, InvocationType: 'Event', Payload: Buffer.from('{}') }));
  },
};
export let effects: Effects = awsEffects;
export const setEffects = (e: Effects) => { effects = e; };

// ---- Audit ----
export function auditOp(actor: { id: string; name?: string }, action: string, target: string, details: Item = {}) {
  const t = now();
  return tPut({ PK: `AUDIT#${padMonth(t)}`, SK: `${padTs(t)}#${newId()}`, kind: 'AUDIT', actorId: actor.id, actorName: actor.name, action, target, details, at: iso(t) });
}

// ---- Notifications (idempotent by deterministic eventId) + email outbox ----
export interface NotifyInput { userId: string; eventId: string; type: string; title: string; body: string; caseId?: string; urgency?: string; email?: boolean }
function notificationItems(n: NotifyInput) {
  const t = now();
  return [{ ...K.notif(n.userId, n.eventId), kind: 'NOTIF', userId: n.userId, eventId: n.eventId, type: n.type, title: n.title, body: n.body, caseId: n.caseId, read: false, createdAt: iso(t), ttl: Math.floor(t / 1000) + 90 * 86400 },
    { ...K.outbox(`${n.eventId}:${n.userId}`), kind: 'OUTBOX', userId: n.userId, type: n.type, caseId: n.caseId, urgency: n.urgency, status: 'PENDING', attempts: 0, createdAt: iso(t), GSI1PK: 'OBX#PENDING', GSI1SK: padTs(t) + n.userId, ttl: Math.floor(t / 1000) + 30 * 86400 }] as const;
}

// Write both channels in the same transaction as the assignment.
export function assignmentAlerts(userId: string, type:'TASK_ASSIGNED'|'DUTY_ASSIGNED', body:string) {
  const title = type === 'TASK_ASSIGNED' ? 'Winter delivery assigned' : 'Duty roster updated';
  return notificationItems({userId, eventId:newId(), type, title, body}).map(item=>tPut(item));
}

export async function notify(n: NotifyInput): Promise<void> {
  const [notification, email] = notificationItems(n);
  try {
    await putItem(notification, { expr: 'attribute_not_exists(PK)' });
  } catch (e) { if (!isCondFail(e)) throw e; }
  if (n.email === false) return;
  try {
    await putItem(email, { expr: 'attribute_not_exists(PK)' });
  } catch (e) { if (!isCondFail(e)) throw e; log.warn('outbox exists'); }
}
