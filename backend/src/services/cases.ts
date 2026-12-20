import type { z } from 'zod';
import { caseInput } from '@sahayog/shared';
import { getItem, query, queryAll, transact, tPut, tUpdate, tCheck, putItem, updateItem, isCondFail, batchGet, deleteItem } from '../lib/db';
import { K, padTs } from '../lib/keys';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors';
import { newId } from '../lib/ids';
import { now, iso, istDate, istPeriod, MIN } from '../lib/clock';
import { phoneLast4 } from '../lib/phone';
import { normalizePhone } from '../lib/phone';
import { auditOp, effects, hasModule, isAdmin, isCoordinator, notify, requireCoordinator, requireModule, type Actor } from './common';
import { getSettings } from './settings';
import { dutyVolunteers } from './duty';
import { ACTIVE_STATUSES, isActive } from '../domain/caseState';
import { log } from '../lib/log';

const ACTIVE = ACTIVE_STATUSES;
export const activityOp = (caseId: string, kind: string, text: string, actorId?: string, extra: Record<string, any> = {}) =>
  tPut({ PK: `CASE#${caseId}`, SK: `ACT#${padTs(now())}#${newId()}`, kind: 'ACTIVITY', type: kind, text, actorId, at: iso(), ...extra });

/** Non-identifying summary: safe for notifications and for volunteers who have not accepted. */
export const caseSummary = (c: any) => ({ id: c.id, bloodGroup: c.bloodGroup, acceptableGroups: c.acceptableGroups, component: c.component, units: c.units, hospitalArea: c.hospitalArea, urgency: c.urgency, requiredBy: c.requiredBy, status: c.status, confirmedCount: c.confirmedCount, verifiedCount: c.verifiedCount, remaining: c.remainingCapacity ?? Math.max(0, c.units - c.verifiedCount - c.confirmedCount), acceptedCount: c.acceptedCount, escalated: !!c.escalated, escalatedAt: c.escalatedAt, escalationReason: c.escalationReason, deadlineAt: c.deadlineAt, accelerated: !!c.accelerated, createdAt: c.createdAt, registeredBy: c.registeredBy });
export const casePrivate = (c: any) => ({ hospital: c.hospital, attendantName: c.attendantName, attendantPhone: c.attendantPhone, hospitalRequirements: c.hospitalRequirements, notes: c.notes, patientName: c.patientName });

export async function canViewPrivate(actor: Actor, c: any): Promise<boolean> {
  if (isCoordinator(actor, 'BLOODLINE')) return true;
  if (c.registeredBy === actor.id) return true;
  const r = await getItem(K.resp(c.id, actor.id), true);
  return r?.status === 'ACCEPTED';
}
export async function requireResponder(actor: Actor, caseId: string) {
  if (isCoordinator(actor, 'BLOODLINE')) return;
  const r = await getItem(K.resp(caseId, actor.id), true);
  if (r?.status !== 'ACCEPTED') throw forbidden('Accept this case to access its details');
}

export async function registerCase(actor: Actor, input: z.infer<typeof caseInput> & { accelerated?: boolean }) {
  requireModule(actor, 'BLOODLINE');
  const settings = await getSettings();
  const t = now(); const id = newId();
  const demo = process.env.DEMO_MODE === 'true';
  const accelerated = !!input.accelerated && demo && isAdmin(actor);
  if (input.accelerated && !accelerated) throw forbidden('Accelerated escalation timers are restricted to administrators in the demo environment');
  const minutes = accelerated ? settings.demoEscalationMinutes : settings.escalationMinutes;
  const deadlineAt = t + minutes * MIN;
  const groups = [...new Set([input.bloodGroup, ...(input.acceptableGroups ?? [])])];
  const phone = normalizePhone(input.attendantPhone);
  const item = { ...K.case(id), kind: 'CASE', id, bloodGroup: input.bloodGroup, acceptableGroups: groups, component: input.component, units: input.units, hospital: input.hospital, hospitalArea: input.hospitalArea, urgency: input.urgency, requiredBy: input.requiredBy, requiredByMs: Date.parse(input.requiredBy), attendantName: input.attendantName, attendantPhone: phone, hospitalRequirements: input.hospitalRequirements, notes: input.notes, patientName: input.patientName,
    status: 'AWAITING_RESPONSE', confirmedCount: 0, verifiedCount: 0, remainingCapacity: input.units, acceptedCount: 0, escalated: false, accelerated, escalationMinutes: minutes, deadlineAt, registeredBy: actor.id, registeredByName: actor.name, createdAt: iso(t),
    GSI1PK: 'CSTATUS#AWAITING_RESPONSE', GSI1SK: padTs(Date.parse(input.requiredBy)) + id, GSI2PK: 'ESCWATCH', GSI2SK: padTs(deadlineAt) + id };
  const r = await transact([tPut(item, 'attribute_not_exists(PK)'), activityOp(id, 'REGISTERED', `Case registered${accelerated ? ' (accelerated demo timer: ' + minutes + ' min)' : ''}`, actor.id), auditOp(actor, 'CASE_REGISTERED', `CASE#${id}`, { urgency: input.urgency })]);
  if (!r.ok) throw conflict('CONFLICT', 'Could not register case');
  await notifyDutyVolunteers(id);
  return caseSummary(item);
}

/** Idempotent: safe to re-run from reconciliation. Also (re)creates the escalation schedule. */
export async function notifyDutyVolunteers(caseId: string) {
  const c = await getItem(K.case(caseId));
  if (!c || !isActive(c.status)) return;
  const t = now();
  const vols = await dutyVolunteers(istDate(t), istPeriod(t));
  for (const v of vols) {
    try {
      await putItem({ ...K.resp(caseId, v.id), kind: 'RESPONDER', caseId, userId: v.id, userName: v.name, status: 'PENDING', notifiedAt: iso(t), GSI1PK: `USER#${v.id}`, GSI1SK: `RESP#${caseId}` }, { expr: 'attribute_not_exists(PK)' });
    } catch (e) { if (!isCondFail(e)) throw e; }
    await notify({ userId: v.id, eventId: `case:${caseId}:notify`, type: 'CASE_NOTIFIED', title: `${c.urgency} blood requirement: ${c.units}× ${c.bloodGroup}`, body: `${c.units} unit(s) of ${c.bloodGroup} needed near ${c.hospitalArea}. Required by ${c.requiredBy}. You are on duty — please accept or decline within ${c.escalationMinutes} minutes.`, caseId });
  }
  await updateItem(K.case(caseId), 'SET notifiedAt = if_not_exists(notifiedAt, :t), notifiedCount = :n', undefined, { ':t': iso(t), ':n': vols.length });
  if (!c.scheduleCreatedAt) {
    try {
      if (c.deadlineAt > now() + 30_000) { await effects.createSchedule(caseId, c.deadlineAt); await updateItem(K.case(caseId), 'SET scheduleCreatedAt = :t', undefined, { ':t': iso() }); }
    } catch (e) { log.error('schedule creation failed; reconciliation will cover', { caseId, err: String(e) }); }
  }
  await effects.invokeMailer().catch(() => undefined);
  if (!vols.length) await escalateCase(caseId, 'NO_VOLUNTEERS');
}

export async function acceptCase(actor: Actor, caseId: string) {
  requireModule(actor, 'BLOODLINE');
  for (let i = 0; i < 3; i++) {
    const [c, resp] = await Promise.all([getItem(K.case(caseId)), getItem(K.resp(caseId, actor.id))]);
    if (!c) throw notFound('Case not found');
    if (!isActive(c.status)) throw conflict('CASE_CLOSED', 'This case is no longer open');
    if (!resp && !isCoordinator(actor, 'BLOODLINE')) throw forbidden('You were not notified for this case; ask a coordinator to assign you');
    if (resp?.status === 'ACCEPTED') return { alreadyAccepted: true };
    const respPut = tPut({ ...K.resp(caseId, actor.id), kind: 'RESPONDER', caseId, userId: actor.id, userName: actor.name, status: 'ACCEPTED', notifiedAt: resp?.notifiedAt ?? iso(), respondedAt: iso(), GSI1PK: `USER#${actor.id}`, GSI1SK: `RESP#${caseId}` },
      resp ? '#s <> :acc' : 'attribute_not_exists(PK)', resp ? { '#s': 'status' } : undefined, resp ? { ':acc': 'ACCEPTED' } : undefined);
    const r = await transact([respPut,
      tUpdate(K.case(caseId), 'SET acceptedCount = acceptedCount + :one, #s = :active, GSI1PK = :g1', '#s IN (:aw, :active)', { '#s': 'status' }, { ':one': 1, ':active': 'ACTIVE', ':aw': 'AWAITING_RESPONSE', ':g1': 'CSTATUS#ACTIVE' }),
      activityOp(caseId, 'ACCEPTED', `${actor.name} accepted the case`, actor.id)]);
    if (r.ok) return { accepted: true };
    if (r.failed.includes(1)) throw conflict('CASE_CLOSED', 'This case is no longer open');
  }
  throw conflict('CONFLICT', 'Please retry');
}

export async function declineCase(actor: Actor, caseId: string) {
  const resp = await getItem(K.resp(caseId, actor.id));
  if (!resp || resp.status !== 'PENDING') throw badRequest('Nothing to decline');
  const r = await transact([tUpdate(K.resp(caseId, actor.id), 'SET #s = :d, respondedAt = :t', '#s = :p', { '#s': 'status' }, { ':d': 'DECLINED', ':p': 'PENDING', ':t': iso() }), activityOp(caseId, 'DECLINED', `${actor.name} declined`, actor.id)]);
  if (!r.ok) throw conflict('CONFLICT', 'Already responded');
  const all = await queryAll<any>({ pk: `CASE#${caseId}`, skBegins: 'RESP#', consistent: true });
  if (all.length && all.every((x) => x.status === 'DECLINED' || x.status === 'WITHDRAWN')) await escalateCase(caseId, 'ALL_DECLINED');
  return { declined: true };
}

export async function withdrawFromCase(actor: Actor, caseId: string) {
  const r = await transact([tUpdate(K.resp(caseId, actor.id), 'SET #s = :w, withdrawnAt = :t', '#s = :a', { '#s': 'status' }, { ':w': 'WITHDRAWN', ':a': 'ACCEPTED', ':t': iso() }),
    tUpdate(K.case(caseId), 'SET acceptedCount = acceptedCount - :one', 'acceptedCount >= :one', undefined, { ':one': 1 }), activityOp(caseId, 'WITHDRAWN', `${actor.name} withdrew`, actor.id)]);
  if (!r.ok) throw badRequest('You have not accepted this case');
  return { withdrawn: true };
}

export async function assignVolunteer(actor: Actor, caseId: string, userId: string) {
  requireCoordinator(actor, 'BLOODLINE');
  const [c, u, existing] = await Promise.all([getItem(K.case(caseId)), getItem(K.user(userId)), getItem(K.resp(caseId, userId), true)]);
  if (!c || !isActive(c.status)) throw conflict('CASE_CLOSED', 'Case is not open');
  if (!u || u.status !== 'ACTIVE') throw notFound('Volunteer not found');
  if (existing && (existing.status === 'PENDING' || existing.status === 'ACCEPTED')) {
    return { assigned: false, alreadyAssigned: true };
  }
  const hasSeq = typeof existing?.assignSeq === 'number';
  const prevSeq = hasSeq ? existing.assignSeq : existing ? 1 : 0;
  const nextSeq = prevSeq + 1;
  const cond = existing
    ? `#s IN (:d, :w) AND ${hasSeq ? 'assignSeq = :prevSeq' : 'attribute_not_exists(assignSeq)'}`
    : 'attribute_not_exists(PK)';
  const vals = existing
    ? { ':d': 'DECLINED', ':w': 'WITHDRAWN', ...(hasSeq ? { ':prevSeq': prevSeq } : {}) }
    : undefined;
  const r = await transact([
    tPut(
      { ...K.resp(caseId, userId), kind: 'RESPONDER', caseId, userId, userName: u.name, status: 'PENDING', assignSeq: nextSeq, notifiedAt: iso(), assignedBy: actor.id, GSI1PK: `USER#${userId}`, GSI1SK: `RESP#${caseId}` },
      cond,
      existing ? { '#s': 'status' } : undefined,
      vals,
    ),
    activityOp(caseId, 'ASSIGNED', `${actor.name} assigned ${u.name}`, actor.id),
  ]);
  if (!r.ok) {
    if (r.failed.includes(0)) {
      const latest = await getItem(K.resp(caseId, userId), true);
      if (latest?.status === 'PENDING' || latest?.status === 'ACCEPTED') return { assigned: false, alreadyAssigned: true };
    }
    throw conflict('CONFLICT', 'Could not assign volunteer, please retry');
  }
  const eventId = nextSeq === 1 ? `case:${caseId}:assign:${userId}` : `case:${caseId}:assign:${userId}:v${nextSeq}`;
  await notify({ userId, eventId, type: 'CASE_ASSIGNED', title: `Assigned: ${c.units}× ${c.bloodGroup} blood case`, body: `A coordinator asked you to help with a ${c.urgency} case near ${c.hospitalArea}.`, caseId });
  return { assigned: true };
}

// ---------- Escalation ----------
export type EscReason = 'TIMEOUT' | 'NO_VOLUNTEERS' | 'ALL_DECLINED' | 'COORDINATOR_REQUEST' | 'URGENT';
/** Idempotent, race-safe. Escalation is an independent flag; acceptance concurrently wins via the conditional update. */
export async function escalateCase(caseId: string, reason: EscReason, requestedBy?: Actor): Promise<{ escalated: boolean; already?: boolean; skipped?: string }> {
  const c = await getItem(K.case(caseId));
  if (!c) return { escalated: false, skipped: 'NOT_FOUND' };
  if (!isActive(c.status)) return { escalated: false, skipped: 'TERMINAL' };
  const timeout = reason === 'TIMEOUT';
  const noEsc = '(attribute_not_exists(escalated) OR escalated = :f)';
  const cond = timeout ? `#s = :aw AND acceptedCount = :zero AND deadlineAt <= :now AND ${noEsc}` : `#s IN (:aw, :active) AND ${noEsc}`;
  const t = now();
  const r = await transact([
    tPut({ ...K.idemp(`esc:${caseId}`), kind: 'IDEMP', createdAt: iso(t), ttl: Math.floor(t / 1000) + 30 * 86400 }, 'attribute_not_exists(PK)'),
    tUpdate(K.case(caseId), 'SET escalated = :true, escalatedAt = :t, escalationReason = :reason, GSI2PK = :g2, GSI2SK = :g2s', cond, { '#s': 'status' }, { ':true': true, ':f': false, ':t': iso(t), ':reason': reason, ':g2': 'ESCNOTIFY', ':g2s': padTs(t) + caseId, ':aw': 'AWAITING_RESPONSE', ...(timeout ? { ':zero': 0, ':now': t } : { ':active': 'ACTIVE' }) }),
    activityOp(caseId, 'ESCALATED', `Escalated to coordinators (${reason.replace(/_/g, ' ').toLowerCase()})`, requestedBy?.id),
    auditOp(requestedBy ?? { id: 'system', name: 'system' }, 'CASE_ESCALATED', `CASE#${caseId}`, { reason }),
  ]);
  if (!r.ok) {
    const idem = await getItem(K.idemp(`esc:${caseId}`));
    if (idem) { await finishEscalationNotifications(caseId); return { escalated: true, already: true }; }
    return { escalated: false, skipped: 'CONDITION' }; // e.g. a volunteer accepted first
  }
  await finishEscalationNotifications(caseId);
  return { escalated: true };
}

export async function finishEscalationNotifications(caseId: string) {
  const c = await getItem(K.case(caseId));
  if (!c) return;
  let targets = (await queryAll<any>({ index: 'GSI1', pk: 'ROLE#COORDINATOR' })).filter((u) => u.status === 'ACTIVE' && (u.modules ?? []).includes('BLOODLINE'));
  if (!targets.length) targets = (await queryAll<any>({ index: 'GSI1', pk: 'ROLE#ADMIN' })).filter((u) => u.status === 'ACTIVE');
  for (const u of targets) await notify({ userId: u.id, eventId: `esc:${caseId}`, type: 'CASE_ESCALATED', title: `ESCALATED: ${c.units}× ${c.bloodGroup} near ${c.hospitalArea}`, body: `No volunteer has taken this ${c.urgency} case. Please contact the attendant, verify the requirement and take coordination. Required by ${c.requiredBy}.`, caseId });
  await updateItem(K.case(caseId), 'REMOVE GSI2PK, GSI2SK', undefined, { ':n': 'ESCNOTIFY' }, 'GSI2PK = :n').catch((e) => { if (!isCondFail(e)) throw e; });
  await effects.invokeMailer().catch(() => undefined);
}

// ---------- Queries ----------
export async function listCases(actor: Actor, status: string, opts: { escalatedOnly?: boolean; cursor?: string } = {}) {
  requireModule(actor, 'BLOODLINE');
  const r = await query<any>({ index: 'GSI1', pk: `CSTATUS#${status}`, limit: 50, cursor: opts.cursor, forward: status === 'AWAITING_RESPONSE' || status === 'ACTIVE' });
  let items = r.items; if (opts.escalatedOnly) items = items.filter((c) => c.escalated);
  return { items: items.map(caseSummary), cursor: r.cursor };
}
export async function listEscalated(actor: Actor) {
  requireCoordinator(actor, 'BLOODLINE');
  const out: any[] = [];
  for (const s of ['AWAITING_RESPONSE', 'ACTIVE']) out.push(...(await queryAll<any>({ index: 'GSI1', pk: `CSTATUS#${s}` })).filter((c) => c.escalated));
  return out.map(caseSummary);
}
export async function myCases(actor: Actor) {
  const rows = await queryAll<any>({ index: 'GSI1', pk: `USER#${actor.id}`, skBegins: 'RESP#' });
  const cases = await batchGet<any>(rows.map((r) => K.case(r.caseId)));
  const m = new Map(cases.map((c) => [c.id, c]));
  return rows.filter((r) => m.has(r.caseId)).map((r) => ({ ...caseSummary(m.get(r.caseId)), myStatus: r.status }));
}

export async function closeCase(actor: Actor, caseId: string, resolution: string) {
  requireCoordinator(actor, 'BLOODLINE');
  return terminate(actor, caseId, 'CLOSED', resolution);
}
export async function cancelCase(actor: Actor, caseId: string, reason: string) {
  const c = await getItem(K.case(caseId));
  if (!c) throw notFound('Case not found');
  if (!isCoordinator(actor, 'BLOODLINE') && c.registeredBy !== actor.id) throw forbidden();
  return terminate(actor, caseId, 'CANCELLED', reason);
}
async function terminate(actor: Actor, caseId: string, to: 'CLOSED' | 'CANCELLED', note: string) {
  const t = now();
  const r = await transact([tUpdate(K.case(caseId), 'SET #s = :to, closedAt = :t, resolution = :n, GSI1PK = :g1, GSI2PK = :c, GSI2SK = :cs', '#s IN (:aw, :ac)', { '#s': 'status' }, { ':to': to, ':t': iso(t), ':n': note, ':g1': `CSTATUS#${to}`, ':c': 'CLEANUP', ':cs': padTs(t) + caseId, ':aw': 'AWAITING_RESPONSE', ':ac': 'ACTIVE' }),
    activityOp(caseId, to, `${to === 'CLOSED' ? 'Closed' : 'Cancelled'} by ${actor.name}: ${note}`, actor.id), auditOp(actor, `CASE_${to}`, `CASE#${caseId}`, {})]);
  if (!r.ok) throw conflict('CASE_CLOSED', 'Case is already finished');
  await cleanupCase(caseId);
  return { status: to };
}

/** Releases every donor lock belonging to a finished case. Retry-safe; reconciliation re-runs it from the GSI2 CLEANUP partition. */
export async function cleanupCase(caseId: string) {
  const locks = await queryAll<any>({ index: 'GSI1', pk: `LOCKCASE#${caseId}` });
  for (const l of locks) {
    try { await deleteItem(K.lock(l.donorId), 'claimId = :c', undefined, { ':c': l.claimId }); } catch (e) { if (!isCondFail(e)) throw e; }
  }
  const left = await queryAll<any>({ index: 'GSI1', pk: `LOCKCASE#${caseId}` });
  if (!left.length) await updateItem(K.case(caseId), 'REMOVE GSI2PK, GSI2SK', undefined, { ':c': 'CLEANUP' }, 'GSI2PK = :c').catch((e) => { if (!isCondFail(e)) throw e; });
}
