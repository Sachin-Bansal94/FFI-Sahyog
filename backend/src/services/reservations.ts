import type { z } from 'zod';
import { outcomeInput, externalDonorInput } from '@sahayog/shared';
import { getItem, queryAll, transact, tPut, tUpdate, tCheck, tDelete, batchGet, putItem, updateItem } from '../lib/db';
import { K, padTs } from '../lib/keys';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors';
import { newId } from '../lib/ids';
import { now, iso, MIN, DAY, HOUR } from '../lib/clock';
import { auditOp, isCoordinator, requireModule, type Actor } from './common';
import { activityOp, requireResponder, cleanupCase } from './cases';
import { getSettings } from './settings';
import { rank } from '../domain/ranking';
import { createDonorRecord, resolveIdentity, donorView } from './donors';
import { normalizePhone } from '../lib/phone';
import { isActive } from '../domain/caseState';

const ACTIVE_COND = '#s IN (:aw, :ac)';
const ACTIVE_VALS = { ':aw': 'AWAITING_RESPONSE', ':ac': 'ACTIVE' };

/** Claim reasons derived from which transaction condition failed (indexes match the op order below). */
const CLAIM_REASONS = ['This case is no longer open', 'You must accept the case before claiming donors', 'Donor cannot be contacted right now (opt-out, no permission, cooldown, deferral, interval or unavailable)', 'Donor is already reserved or being contacted for another request'];

/**
 * Temporary call claim on a donor — GLOBAL lock keyed by canonical donor id (not by case).
 * Takeover is allowed only when the existing lock is a CALL_LEASE whose lease has expired (compared by timestamp, never TTL).
 * A CONFIRMED lock can never be taken over. Each claim gets a fresh claimId used to fence stale owners.
 */
export async function claimDonor(actor: Actor, caseId: string, donorId: string) {
  requireModule(actor, 'BLOODLINE');
  const settings = await getSettings();
  const t = now(); const claimId = newId(); const leaseExpiresAt = t + settings.leaseMinutes * MIN;
  // Idempotent re-claim by the same owner on a live lease
  const existing = await getItem(K.lock(donorId));
  if (existing && existing.state === 'CALL_LEASE' && existing.volunteerId === actor.id && existing.caseId === caseId && existing.leaseExpiresAt > t) {
    const d = await getItem(K.donor(donorId));
    return { claimId: existing.claimId, leaseExpiresAt: existing.leaseExpiresAt, donor: donorView(d, true), reused: true };
  }
  const ops = [
    tCheck(K.case(caseId), ACTIVE_COND, { '#s': 'status' }, ACTIVE_VALS),
    isCoordinator(actor, 'BLOODLINE') ? tCheck(K.user(actor.id), '#s = :act', { '#s': 'status' }, { ':act': 'ACTIVE' }) : tCheck(K.resp(caseId, actor.id), '#s = :acc', { '#s': 'status' }, { ':acc': 'ACCEPTED' }),
    tCheck(K.donor(donorId), 'attribute_exists(PK) AND (registryStatus = :permanent OR referralCaseId = :referral) AND consent = :true AND optOut = :false AND NOT (availability IN (:away, :temp)) AND (attribute_not_exists(cooldownUntil) OR cooldownUntil <= :now) AND (attribute_not_exists(deferredUntil) OR deferredUntil <= :now) AND (attribute_not_exists(eligibleFrom) OR eligibleFrom <= :now)', undefined,
      { ':permanent': 'PERMANENT', ':referral': caseId, ':true': true, ':false': false, ':away': 'AWAY', ':temp': 'TEMPORARILY_UNAVAILABLE', ':now': t }),
    tPut({ ...K.lock(donorId), kind: 'DLOCK', donorId, caseId, volunteerId: actor.id, volunteerName: actor.name, claimId, state: 'CALL_LEASE', leaseExpiresAt, version: (existing?.version ?? 0) + 1, createdAt: iso(t), GSI1PK: `LOCKCASE#${caseId}`, GSI1SK: donorId },
      'attribute_not_exists(PK) OR (#st = :lease AND leaseExpiresAt < :now)', { '#st': 'state' }, { ':lease': 'CALL_LEASE', ':now': t }),
    tPut({ ...K.claim(caseId, donorId, claimId), kind: 'CLAIM', caseId, donorId, claimId, volunteerId: actor.id, volunteerName: actor.name, state: 'CALLING', createdAt: iso(t), source: 'REGISTRY' }),
    activityOp(caseId, 'CLAIMED', `${actor.name} claimed a donor to call`, actor.id),
  ];
  const r = await transact(ops);
  if (!r.ok) {
    const i = r.failed.find((f) => f <= 3);
    if (i === undefined) throw conflict('CONFLICT', 'Please retry');
    const [caseOk] = [i !== 0];
    await recordBlocked(caseId, donorId, actor, i);
    throw conflict(['CASE_CLOSED', 'NOT_RESPONDER', 'DONOR_NOT_CONTACTABLE', 'DONOR_RESERVED'][i]!, CLAIM_REASONS[i]!);
  }
  const d = await getItem(K.donor(donorId));
  return { claimId, leaseExpiresAt, donor: donorView(d, true) };
}

/** Counter of blocked claim attempts (conflicts), for the dashboard. Not equated with proven duplicate calls prevented. */
async function recordBlocked(caseId: string, donorId: string, actor: Actor, reasonIdx: number) {
  if (reasonIdx !== 3) return;
  const day = iso().slice(0, 10);
  await updateItem({ PK: 'STATS', SK: `BLOCKED#${day}` }, 'ADD #c :one', { '#c': 'count' }, { ':one': 1 }).catch(() => undefined);
}

const COOLDOWNS = (s: Awaited<ReturnType<typeof getSettings>>, t: number): Record<string, { cooldownUntil?: number; deferredUntil?: number }> => ({
  DECLINED: { cooldownUntil: t + s.declinedCooldownDays * DAY }, NO_ANSWER: { cooldownUntil: t + s.noAnswerCooldownHours * HOUR }, TEMPORARILY_UNAVAILABLE: { cooldownUntil: t + 24 * HOUR },
  FOLLOW_UP: { cooldownUntil: t + 2 * HOUR }, REFERRED: { cooldownUntil: t + 7 * DAY }, SCREENING_RESTRICTION: { deferredUntil: t + s.screeningDeferralDays * DAY },
});

/** Record a call outcome. Only the current claim owner (matching claimId) may do so — stale owners are fenced out. */
export async function recordOutcome(actor: Actor, caseId: string, donorId: string, input: z.infer<typeof outcomeInput>) {
  requireModule(actor, 'BLOODLINE');
  const settings = await getSettings(); const t = now();
  const lock = await getItem(K.lock(donorId));
  const claim = await getItem(K.claim(caseId, donorId, input.claimId));
  if (!claim) throw notFound('Claim not found');
  if (claim.volunteerId !== actor.id) throw forbidden('This claim belongs to another volunteer');
  if (!lock || lock.claimId !== input.claimId) throw conflict('CLAIM_LOST', 'Your claim on this donor is no longer valid (lease expired and another volunteer took over, or it was released)');
  const donorPatch = (set: string[], vals: any) => tUpdate(K.donor(donorId), `SET ${set.join(', ')}`, 'attribute_exists(PK)', undefined, vals);
  const contactSet = ['lastContactedAt = :t', 'recentContacts = :rc'];
  const donor = await getItem(K.donor(donorId));
  const recent = [...(donor?.recentContacts ?? []).filter((x: number) => t - x < 30 * DAY), t].slice(-10);
  const base = { ':t': t, ':rc': recent };
  const act = activityOp(caseId, 'CALL_OUTCOME', `${actor.name} recorded: ${input.outcome.replace(/_/g, ' ').toLowerCase()}`, actor.id, { outcome: input.outcome });
  const claimUpd = tUpdate(K.claim(caseId, donorId, input.claimId), 'SET outcome = :o, notes = :n, #cs = :st, outcomeAt = :at', undefined, { '#cs': 'state' }, { ':o': input.outcome, ':n': input.notes ?? '', ':st': input.outcome === 'AGREED' ? 'AGREED' : 'RELEASED', ':at': iso(t) });

  if (input.outcome === 'AGREED') {
    if (lock.state === 'CONFIRMED') return { confirmed: true, already: true };
    const r = await transact([
      tUpdate(K.lock(donorId), 'SET #st = :conf, version = version + :one, confirmedAt = :at REMOVE leaseExpiresAt', 'claimId = :c AND #st = :lease', { '#st': 'state' }, { ':conf': 'CONFIRMED', ':one': 1, ':at': iso(t), ':c': input.claimId, ':lease': 'CALL_LEASE' }),
      // invariant verified + confirmed <= units  <=>  remainingCapacity (= units - verified - confirmed) >= 0, enforced atomically on the case item
      tUpdate(K.case(caseId), 'SET confirmedCount = confirmedCount + :one, remainingCapacity = remainingCapacity - :one', '#s IN (:aw, :ac) AND remainingCapacity >= :one', { '#s': 'status' }, { ...ACTIVE_VALS, ':one': 1 }),
      donorPatch(contactSet, base), claimUpd, act]);
    if (!r.ok) {
      if (r.failed.includes(1)) throw conflict('UNITS_COVERED', 'All required units are already covered by confirmed donors or the case is closed');
      throw conflict('CLAIM_LOST', 'Your claim on this donor is no longer valid');
    }
    return { confirmed: true };
  }
  const extra = COOLDOWNS(settings, t)[input.outcome] ?? {};
  const set = [...contactSet]; const vals: any = { ...base };
  if (extra.cooldownUntil) { set.push('cooldownUntil = :cd'); vals[':cd'] = extra.cooldownUntil; }
  if (extra.deferredUntil) { set.push('deferredUntil = :df'); vals[':df'] = extra.deferredUntil; }
  const r = await transact([tDelete(K.lock(donorId), 'claimId = :c AND #st = :lease', { '#st': 'state' }, { ':c': input.claimId, ':lease': 'CALL_LEASE' }), donorPatch(set, vals), claimUpd, act]);
  if (!r.ok) throw conflict('CLAIM_LOST', 'Your claim on this donor is no longer valid');
  return { released: true };
}

/** Withdraw/replace: releases a confirmed (or leased) reservation. Owner or coordinator. Decrements confirmedCount atomically if it was confirmed. */
export async function releaseDonor(actor: Actor, caseId: string, donorId: string, reason: string) {
  requireModule(actor, 'BLOODLINE');
  const lock = await getItem(K.lock(donorId));
  if (!lock || lock.caseId !== caseId) throw notFound('No active reservation for this donor on this case');
  if (lock.volunteerId !== actor.id && !isCoordinator(actor, 'BLOODLINE')) throw forbidden();
  const ops = [tDelete(K.lock(donorId), 'claimId = :c AND #st = :s', { '#st': 'state' }, { ':c': lock.claimId, ':s': lock.state }),
    tUpdate(K.claim(caseId, donorId, lock.claimId), 'SET #st = :w, releasedAt = :t, releaseReason = :r', undefined, { '#st': 'state' }, { ':w': 'WITHDRAWN', ':t': iso(), ':r': reason }),
    activityOp(caseId, 'DONOR_RELEASED', `${actor.name} released a ${lock.state === 'CONFIRMED' ? 'confirmed' : 'called'} donor: ${reason}`, actor.id), auditOp(actor, 'DONOR_RELEASED', `CASE#${caseId}`, { donorId })];
  if (lock.state === 'CONFIRMED') ops.push(tUpdate(K.case(caseId), 'SET confirmedCount = confirmedCount - :one, remainingCapacity = remainingCapacity + :one', 'confirmedCount >= :one', undefined, { ':one': 1 }));
  const r = await transact(ops);
  if (!r.ok) throw conflict('CONFLICT', 'Reservation changed; refresh and retry');
  return { released: true };
}

/**
 * Coordinator-verified donation. Idempotent via IDEMP#verify:<claimId> + donation key. Everything is one transaction:
 * lock released, confirmed→verified, history written, donor updated, case possibly FULFILLED.
 */
export async function verifyDonation(actor: Actor, caseId: string, donorId: string, claimId: string) {
  if (!isCoordinator(actor, 'BLOODLINE')) throw forbidden('Only coordinators can verify completed donations');
  const settings = await getSettings();
  for (let i = 0; i < 4; i++) {
    const [c, lock] = await Promise.all([getItem(K.case(caseId)), getItem(K.lock(donorId))]);
    if (!c) throw notFound('Case not found');
    const done = await getItem(K.idemp(`verify:${claimId}`));
    if (done) return { verified: true, already: true };
    if (!isActive(c.status)) throw conflict('CASE_CLOSED', 'Case is not open');
    if (!lock || lock.claimId !== claimId || lock.state !== 'CONFIRMED' || lock.caseId !== caseId) throw conflict('NOT_RESERVED', 'No confirmed reservation matches this claim');
    const t = now(); const fulfilled = c.verifiedCount + 1 >= c.units;
    const r = await transact([
      tPut({ ...K.idemp(`verify:${claimId}`), kind: 'IDEMP', createdAt: iso(t), ttl: Math.floor(t / 1000) + 30 * 86400 }, 'attribute_not_exists(PK)'),
      tDelete(K.lock(donorId), 'claimId = :c AND #st = :conf', { '#st': 'state' }, { ':c': claimId, ':conf': 'CONFIRMED' }),
      tPut({ ...K.donation(donorId, `case:${claimId}`), kind: 'DONATION', donorId, sourceKey: `case:${claimId}`, caseId, type: 'EMERGENCY', donatedAt: t, units: 1, verified: true, verifiedBy: actor.id, createdAt: iso(t) }, 'attribute_not_exists(PK)'),
      tUpdate(K.case(caseId), fulfilled ? 'SET confirmedCount = confirmedCount - :one, verifiedCount = verifiedCount + :one, #s = :ful, GSI1PK = :g1, closedAt = :at, GSI2PK = :cl, GSI2SK = :cls' : 'SET confirmedCount = confirmedCount - :one, verifiedCount = verifiedCount + :one',
        'confirmedCount >= :one AND verifiedCount = :vc AND ' + ACTIVE_COND, { '#s': 'status' }, fulfilled ? { ':one': 1, ':vc': c.verifiedCount, ...ACTIVE_VALS, ':ful': 'FULFILLED', ':g1': 'CSTATUS#FULFILLED', ':at': iso(t), ':cl': 'CLEANUP', ':cls': padTs(t) + caseId } : { ':one': 1, ':vc': c.verifiedCount, ...ACTIVE_VALS }),
      tUpdate(K.donor(donorId), 'SET lastDonationAt = :t, eligibleFrom = :ef, totalDonations = if_not_exists(totalDonations, :z) + :one, updatedAt = :u', 'attribute_exists(PK)', undefined, { ':t': t, ':ef': t + settings.donationIntervalDays * DAY, ':z': 0, ':one': 1, ':u': iso(t) }),
      tUpdate(K.claim(caseId, donorId, claimId), 'SET #st = :v, verifiedAt = :at, verifiedBy = :by', undefined, { '#st': 'state' }, { ':v': 'VERIFIED', ':at': iso(t), ':by': actor.id }),
      activityOp(caseId, 'VERIFIED', `${actor.name} verified a completed donation${fulfilled ? ' — case fulfilled' : ''}`, actor.id),
      auditOp(actor, 'DONATION_VERIFIED', `CASE#${caseId}`, { donorId, claimId }),
    ]);
    if (r.ok) { if (fulfilled) await cleanupCase(caseId); return { verified: true, fulfilled }; }
    if (r.failed.includes(0)) return { verified: true, already: true };
    // otherwise: concurrent counter change → re-read and retry
  }
  throw conflict('CONFLICT', 'Concurrent update, please retry');
}

/** External donor found through personal networks: registered against the case, never auto-added to the permanent registry. */
export async function registerExternalDonor(actor: Actor, caseId: string, input: z.infer<typeof externalDonorInput>) {
  await requireResponder(actor, caseId);
  const c = await getItem(K.case(caseId));
  if (!c || !isActive(c.status)) throw conflict('CASE_CLOSED', 'Case is not open');
  const phone = normalizePhone(input.phone);
  const ident = await resolveIdentity(phone, input.name);
  if (ident.kind === 'AMBIGUOUS') {
    const rid = newId();
    await putItem({ PK: 'REVIEW', SK: `${padTs(now())}#${rid}`, kind: 'REVIEW', id: rid, caseId, name: input.name, candidateDonorIds: ident.donorIds, status: 'OPEN', createdAt: iso() });
    throw conflict('AMBIGUOUS_IDENTITY', 'This phone number matches a different person in the registry; a coordinator must review before this donor can be used', { donorIds: ident.donorIds });
  }
  let donorId: string; let linked = false;
  if (ident.kind === 'MATCH') {
    donorId = ident.donorId; linked = true;
    const existing = await getItem(K.donor(donorId));
    if (existing && existing.bloodGroup !== input.bloodGroup) throw conflict('GROUP_MISMATCH', 'Registry records a different blood group for this person; a coordinator must resolve it');
    // linking an existing registry donor requires their registry consent state to permit contact for this emergency
  } else {
    const d = await createDonorRecord(actor, { name: input.name, phone, bloodGroup: input.bloodGroup, category: 'EXTERNAL', availability: input.available ? 'AVAILABLE' : 'UNKNOWN', consent: input.willing, source: `external:${input.source}` }, { registryStatus: 'CASE_ONLY', referralCaseId: caseId, futureConsent: input.futureConsent });
    donorId = d.id;
    await putItem({ PK: `CASE#${caseId}`, SK: `EXT#${donorId}`, kind: 'EXTERNAL', donorId, caseId, source: input.source, reportedGroup: input.bloodGroup, willing: input.willing, available: input.available, futureConsent: input.futureConsent, registeredBy: actor.id, registeredByName: actor.name, createdAt: iso() });
  }
  if (!input.willing) return { donorId, linked, claimed: false };
  const claim = await claimDonor(actor, caseId, donorId);
  const out = await recordOutcome(actor, caseId, donorId, { claimId: claim.claimId, outcome: 'AGREED', notes: `External donor via ${input.source}` });
  return { donorId, linked, claimed: true, claimId: claim.claimId, ...out };
}

export async function approveExternalForRegistry(actor: Actor, donorId: string) {
  if (!isCoordinator(actor, 'BLOODLINE')) throw forbidden();
  const d = await getItem(K.donor(donorId));
  if (!d || d.registryStatus !== 'CASE_ONLY') throw badRequest('Donor is not a pending external donor');
  if (!d.futureConsent || d.optOut) throw forbidden('Explicit consent for future contact is required');
  await updateItem(K.donor(donorId), 'SET registryStatus = :p, consent = :c, GSI1PK = :g1, GSI1SK = :g1s, GSI2PK = :g2, GSI2SK = :g2s, updatedBy = :by', undefined,
    { ':p': 'PERMANENT', ':c': true, ':g1': `BG#${d.bloodGroup}`, ':g1s': `${d.availability}#${donorId}`, ':g2': 'CAT#EXTERNAL', ':g2s': donorId, ':by': actor.id, ':cur': 'CASE_ONLY' }, 'registryStatus = :cur AND futureConsent = :c AND optOut <> :c');
  return { approved: true };
}

/** Case workspace payload for responders and coordinators. Contact details only for the claimant (or coordinators). */
export async function workspace(actor: Actor, caseId: string, c: any) {
  const [responders, activity, lockRows, banks, ext] = await Promise.all([
    queryAll<any>({ pk: `CASE#${caseId}`, skBegins: 'RESP#', consistent: true }),
    (async () => (await import('../lib/db')).query<any>({ pk: `CASE#${caseId}`, skBegins: 'ACT#', forward: false, limit: 50 }))(),
    queryAll<any>({ index: 'GSI1', pk: `LOCKCASE#${caseId}` }),
    queryAll<any>({ pk: `CASE#${caseId}`, skBegins: 'BB#' }),
    queryAll<any>({ pk: `CASE#${caseId}`, skBegins: 'EXT#' }),
  ]);
  // authoritative lock state (GSI is eventually consistent)
  const locks = (await batchGet<any>(lockRows.map((l) => K.lock(l.donorId)))).filter((l) => l.caseId === caseId);
  const donors = new Map((await batchGet<any>(locks.map((l) => K.donor(l.donorId)))).map((d) => [d.id, d]));
  const coord = isCoordinator(actor, 'BLOODLINE');
  const claims = locks.map((l) => { const d = donors.get(l.donorId); const mine = l.volunteerId === actor.id; return { donorId: l.donorId, claimId: mine || coord ? l.claimId : undefined, state: l.state, volunteerId: l.volunteerId, volunteerName: l.volunteerName, leaseExpiresAt: l.leaseExpiresAt, donor: d ? { name: d.name, bloodGroup: d.bloodGroup, category: d.category, phone: mine || coord ? d.phone : undefined } : undefined, mine }; });
  return { claims, responders: responders.map((r) => ({ userId: r.userId, userName: r.userName, status: r.status, respondedAt: r.respondedAt })), activity: activity.items.map((a: any) => ({ at: a.at, type: a.type, text: a.text })), bankContacts: banks, externalDonors: ext.map((e) => ({ donorId: e.donorId, source: e.source, willing: e.willing, futureConsent: coord && e.futureConsent, registeredByName: e.registeredByName })) };
}

export async function recommendations(actor: Actor, c: any, limit = 25) {
  await requireResponder(actor, c.id);
  const t = now();
  const all: any[] = [];
  for (const g of c.acceptableGroups) all.push(...(await queryAll<any>({ index: 'GSI1', pk: `BG#${g}` }, 600)));
  const locks = await batchGet<any>(all.map((d) => K.lock(d.id)));
  const locked = new Set(locks.filter((l) => l.state === 'CONFIRMED' || l.leaseExpiresAt > t).map((l) => l.donorId));
  const { ranked, excluded } = rank(all.map((d) => ({ ...d, lastDonationAt: d.lastDonationAt })), { bloodGroup: c.bloodGroup, acceptableGroups: c.acceptableGroups, hospitalArea: c.hospitalArea }, t, locked);
  const byId = new Map(all.map((d) => [d.id, d]));
  const first = (n: string) => { const p = n.split(' '); return p.length > 1 ? `${p[0]} ${p[p.length - 1]![0]}.` : n; };
  return { recommendations: ranked.slice(0, limit).map((r) => { const d = byId.get(r.donorId)!; return { donorId: r.donorId, name: first(d.name), bloodGroup: d.bloodGroup, category: d.category, locality: d.locality, availability: d.availability, score: r.score, reasons: r.reasons }; }), excludedCount: excluded.length, excludedReasons: Object.entries(excluded.reduce((m: any, e) => ((m[e.reason] = (m[e.reason] ?? 0) + 1), m), {})).map(([reason, count]) => ({ reason, count })) };
}
