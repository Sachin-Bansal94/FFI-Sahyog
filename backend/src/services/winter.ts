import type { z } from 'zod';
import { communityInput, requirementInput, inventoryInput, reserveInput } from '@sahayog/shared';
import { getItem, putItem, queryAll, transact, tPut, tUpdate, tCheck, batchGet, updateItem } from '../lib/db';
import { K, padTs } from '../lib/keys';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors';
import { newId } from '../lib/ids';
import { iso, now } from '../lib/clock';
import { auditOp, isCoordinator, requireCoordinator, requireModule, type Actor } from './common';
import { allocate, type AllocReq } from '../domain/allocation';

const invKey = (cat: string, size: string, cond: string) => ({ PK: `INV#${cat}#${size}#${cond}`, SK: 'STOCK' });
const mov = (key: string, type: string, qty: number, by: string, ref?: string) => tPut({ PK: key, SK: `MOV#${padTs(now())}#${newId()}`, kind: 'INVMOVE', type, qty, by, ref, at: iso() });

export async function createCommunity(actor: Actor, input: z.infer<typeof communityInput>) {
  requireCoordinator(actor, 'WINTER');
  const id = newId();
  const item = { PK: `COMM#${id}`, SK: 'META', kind: 'COMMUNITY', id, ...input, createdAt: iso(), createdBy: actor.id, GSI1PK: 'COMMS', GSI1SK: input.name.toLowerCase() };
  await putItem(item); return item;
}
export async function listCommunities(actor: Actor) { requireModule(actor, 'WINTER'); return (await queryAll<any>({ index: 'GSI1', pk: 'COMMS' })).map((c) => ({ id: c.id, name: c.name, locality: c.locality, families: c.families, children: c.children, lastSurveyDate: c.lastSurveyDate, observations: c.observations })); }

/** Registers a survey-based requirement: header + one item per line so each line has its own atomic counters. */
export async function registerRequirement(actor: Actor, input: z.infer<typeof requirementInput>) {
  requireModule(actor, 'WINTER');
  const comm = await getItem({ PK: `COMM#${input.communityId}`, SK: 'META' });
  if (!comm) throw notFound('Community not found');
  const id = newId(); const t = iso();
  const header = { PK: `COMM#${input.communityId}`, SK: `REQ#${id}`, kind: 'REQUIREMENT', id, communityId: input.communityId, communityName: comm.name, urgency: input.urgency, requiredBy: input.requiredBy, notes: input.notes, status: 'SUBMITTED', registeredBy: actor.id, registeredByName: actor.name, createdAt: t, GSI1PK: 'REQSTATUS#SUBMITTED', GSI1SK: `${input.requiredBy}#${id}`, lineCount: input.items.length };
  const lines = input.items.map((it, i) => ({ PK: `COMM#${input.communityId}`, SK: `RLINE#${id}#${i}`, kind: 'REQLINE', requirementId: id, communityId: input.communityId, communityName: comm.name, lineId: `${id}#${i}`, category: it.category, size: it.size, requestedQty: it.quantity, approvedQty: 0, outstanding: 0, reservedQty: 0, distributedQty: 0, urgency: input.urgency, requiredBy: input.requiredBy, status: 'SUBMITTED' }));
  const r = await transact([tPut(header), ...lines.map((l) => tPut(l)), auditOp(actor, 'REQUIREMENT_REGISTERED', `REQ#${id}`, {})]);
  if (!r.ok) throw conflict('CONFLICT', 'Could not register requirement');
  return { id, lines: lines.length };
}
export async function approveRequirement(actor: Actor, communityId: string, requirementId: string, approved?: Record<string, number>) {
  requireCoordinator(actor, 'WINTER');
  const lines = await queryAll<any>({ pk: `COMM#${communityId}`, skBegins: `RLINE#${requirementId}#`, consistent: true });
  if (!lines.length) throw notFound('Requirement not found');
  const ops = [tUpdate({ PK: `COMM#${communityId}`, SK: `REQ#${requirementId}` }, 'SET #s = :a, GSI1PK = :g, approvedBy = :by', '#s = :sub', { '#s': 'status' }, { ':a': 'APPROVED', ':sub': 'SUBMITTED', ':g': 'REQSTATUS#APPROVED', ':by': actor.id })];
  for (const l of lines) {
    const q = Math.max(0, Math.min(approved?.[l.lineId] ?? l.requestedQty, l.requestedQty));
    ops.push(tUpdate({ PK: l.PK, SK: l.SK }, 'SET approvedQty = :q, outstanding = :q, #s = :a, GSI1PK = :g, GSI1SK = :gs', '#s = :sub', { '#s': 'status' }, { ':q': q, ':a': 'APPROVED', ':sub': 'SUBMITTED', ':g': `REQLINE#${l.category}#${l.size}`, ':gs': `${l.requiredBy}#${l.lineId}` }));
  }
  ops.push(auditOp(actor, 'REQUIREMENT_APPROVED', `REQ#${requirementId}`, {}));
  const r = await transact(ops);
  if (!r.ok) throw conflict('ALREADY_DECIDED', 'Requirement is not awaiting approval');
  return { approved: true };
}
export async function listRequirements(actor: Actor, status?: string) {
  requireModule(actor, 'WINTER');
  const out: any[] = [];
  for (const s of status ? [status] : ['SUBMITTED', 'APPROVED']) out.push(...(await queryAll<any>({ index: 'GSI1', pk: `REQSTATUS#${s}` })));
  const lines = await Promise.all(out.map((h) => queryAll<any>({ pk: h.PK, skBegins: `RLINE#${h.id}#`, consistent: true })));
  return out.map((h, i) => ({ id: h.id, communityId: h.communityId, communityName: h.communityName, urgency: h.urgency, requiredBy: h.requiredBy, status: h.status, notes: h.notes, lines: lines[i]!.map((l) => ({ lineId: l.lineId, category: l.category, size: l.size, requestedQty: l.requestedQty, approvedQty: l.approvedQty, outstanding: l.outstanding, reservedQty: l.reservedQty, distributedQty: l.distributedQty })) }));
}

// ---------- Inventory ----------
export async function addStock(actor: Actor, input: z.infer<typeof inventoryInput>) {
  requireCoordinator(actor, 'WINTER');
  const key = invKey(input.category, input.size, input.condition);
  const r = await transact([tUpdate(key, 'SET kind = :k, category = :c, #sz = :sz, #cond = :cd, GSI1PK = :g, GSI1SK = :gs, reserved = if_not_exists(reserved, :z), distributed = if_not_exists(distributed, :z), damaged = if_not_exists(damaged, :z), collected = if_not_exists(collected, :z) + :q ADD available :q', undefined, { '#cond': 'condition', '#sz': 'size' }, { ':k': 'STOCK', ':c': input.category, ':sz': input.size, ':cd': input.condition, ':g': 'INVS', ':gs': key.PK, ':z': 0, ':q': input.quantity }),
    mov(key.PK, 'ADD', input.quantity, actor.id, input.reason), auditOp(actor, 'STOCK_ADDED', key.PK, { qty: input.quantity })]);
  if (!r.ok) throw conflict('CONFLICT', 'Could not add stock');
  return { added: input.quantity };
}
export async function markDamaged(actor: Actor, category: string, size: string, condition: string, qty: number, reason: string) {
  requireCoordinator(actor, 'WINTER');
  const key = invKey(category, size, condition);
  const r = await transact([tUpdate(key, 'SET available = available - :q, damaged = damaged + :q', 'available >= :q', undefined, { ':q': qty }), mov(key.PK, 'DAMAGED', qty, actor.id, reason)]);
  if (!r.ok) throw conflict('INSUFFICIENT_STOCK', 'Not enough available stock'); // never negative
  return { damaged: qty };
}
export async function listInventory(actor: Actor) { requireModule(actor, 'WINTER'); return (await queryAll<any>({ index: 'GSI1', pk: 'INVS' })).map((i) => ({ category: i.category, size: i.size, condition: i.condition, available: i.available, reserved: i.reserved, distributed: i.distributed, damaged: i.damaged, collected: i.collected })); }

// ---------- Demand / shortage ----------
async function approvedLines() {
  const out: any[] = [];
  for (const c of ['BLANKET', 'SWEATER', 'JACKET', 'NOTEBOOK', 'STATIONERY_KIT']) for (const s of ['NA', 'KIDS', 'S', 'M', 'L', 'XL']) out.push(...(await queryAll<any>({ index: 'GSI1', pk: `REQLINE#${c}#${s}` })));
  const fresh = await batchGet<any>(out.map((l) => ({ PK: l.PK, SK: l.SK })));
  return fresh.filter((l) => l.status === 'APPROVED');
}
export async function shortageAnalysis(actor: Actor) {
  requireModule(actor, 'WINTER');
  const [lines, inv] = await Promise.all([approvedLines(), listInventory(actor)]);
  const by = new Map<string, any>();
  const row = (c: string, s: string) => { const k = `${c}#${s}`; if (!by.has(k)) by.set(k, { category: c, size: s, totalDemand: 0, available: 0, reserved: 0, distributed: 0, outstanding: 0 }); return by.get(k); };
  for (const l of lines) { const r = row(l.category, l.size); r.totalDemand += l.approvedQty; r.outstanding += l.outstanding; r.reserved += l.reservedQty; r.distributed += l.distributedQty; }
  for (const i of inv) { const r = row(i.category, i.size); r.available += i.available; }
  return [...by.values()].map((r) => ({ ...r, shortage: Math.max(0, r.outstanding - r.available), fulfilmentPct: r.totalDemand ? Math.round(((r.reserved + r.distributed) / r.totalDemand) * 100) : 0 }));
}

/** Deterministic recommendation only; nothing is reserved until a coordinator approves via reserveStock. */
export async function recommendAllocation(actor: Actor, category: string, size: string, condition: string) {
  requireCoordinator(actor, 'WINTER');
  const [stock, lines] = await Promise.all([getItem(invKey(category, size, condition)), approvedLines()]);
  const mine = lines.filter((l) => l.category === category && l.size === size && l.outstanding > 0);
  const prev = new Map<string, number>(); for (const l of lines.filter((x) => x.category === category)) prev.set(l.communityId, (prev.get(l.communityId) ?? 0) + l.distributedQty);
  const reqs: AllocReq[] = mine.map((l) => ({ requirementId: l.lineId, communityId: l.communityId, communityName: l.communityName, urgency: l.urgency, outstanding: l.outstanding, previouslyDistributed: prev.get(l.communityId) ?? 0, requiredBy: l.requiredBy }));
  const res = allocate(stock?.available ?? 0, reqs);
  return { available: stock?.available ?? 0, ...res, algorithm: 'Priority-weighted proportional share (urgency × coverage), integer remainder to highest weight; deterministic; requires coordinator approval' };
}

async function requireWinterAssignee(assigneeId: string) {
  const u = await getItem(K.user(assigneeId), true);
  if (!u || u.status !== 'ACTIVE') throw notFound('Volunteer not found');
  if (u.role !== 'ADMIN' && !(u.modules ?? []).includes('WINTER')) {
    throw badRequest('Assignee does not have Winter Essentials access');
  }
  return u;
}
const assigneeCheck = (assigneeId: string) =>
  tCheck(
    K.user(assigneeId),
    '#s = :act AND (#r = :adm OR contains(#m, :win))',
    { '#s': 'status', '#r': 'role', '#m': 'modules' },
    { ':act': 'ACTIVE', ':adm': 'ADMIN', ':win': 'WINTER' },
  );

/** Atomic: stock moves available→reserved, requirement line outstanding→reserved, and the distribution task is created — one transaction. */
export async function reserveStock(actor: Actor, input: z.infer<typeof reserveInput> & { lineId: string }) {
  requireCoordinator(actor, 'WINTER');
  const lineKey = { PK: `COMM#${input.communityId}`, SK: `RLINE#${input.lineId}` };
  const line = await getItem(lineKey);
  if (!line || line.status !== 'APPROVED') throw badRequest('Requirement line is not approved');
  if (line.category !== input.category || line.size !== input.size) throw badRequest('Item does not match requirement (size/category)');
  if (input.assigneeId) await requireWinterAssignee(input.assigneeId);
  const key = invKey(input.category, input.size, input.condition); const taskId = newId(); const q = input.quantity;
  const task = { PK: `TASK#${taskId}`, SK: 'META', kind: 'TASK', id: taskId, communityId: input.communityId, communityName: line.communityName, lineId: input.lineId, category: input.category, size: input.size, condition: input.condition, reservedQty: q, remainingQty: q, distributedQty: 0, returnedQty: 0, status: input.assigneeId ? 'ASSIGNED' : 'UNASSIGNED', assigneeId: input.assigneeId, createdBy: actor.id, createdAt: iso(), GSI1PK: `TSTATUS#${input.assigneeId ? 'ASSIGNED' : 'UNASSIGNED'}`, GSI1SK: taskId, ...(input.assigneeId ? { GSI2PK: `USER#${input.assigneeId}`, GSI2SK: `TASK#${taskId}` } : {}) };
  const ops = [
    tUpdate(key, 'SET available = available - :q, reserved = reserved + :q', 'available >= :q', undefined, { ':q': q }),
    tUpdate(lineKey, 'SET outstanding = outstanding - :q, reservedQty = reservedQty + :q', 'outstanding >= :q', undefined, { ':q': q }),
    tPut(task), mov(key.PK, 'RESERVE', q, actor.id, taskId), auditOp(actor, 'STOCK_RESERVED', `TASK#${taskId}`, { qty: q })];
  if (input.assigneeId) ops.push(assigneeCheck(input.assigneeId));
  const r = await transact(ops);
  if (!r.ok) {
    if (r.failed.includes(0)) throw conflict('INSUFFICIENT_STOCK', 'Not enough available stock — another reservation may have taken it');
    if (input.assigneeId && r.failed.includes(ops.length - 1)) throw conflict('INVALID_ASSIGNEE', 'Assignee is no longer active or eligible for Winter Essentials');
    throw conflict('EXCEEDS_REQUIREMENT', 'Quantity exceeds the outstanding approved requirement');
  }
  return { taskId, reserved: q };
}

const OPEN_TASK = ['UNASSIGNED', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'];
function taskAuth(actor: Actor, t: any) { if (!isCoordinator(actor, 'WINTER') && t.assigneeId !== actor.id) throw forbidden('This task is not assigned to you'); }

export async function assignTask(actor: Actor, taskId: string, assigneeId: string) {
  requireCoordinator(actor, 'WINTER');
  await requireWinterAssignee(assigneeId);
  const r = await transact([
    tUpdate({ PK: `TASK#${taskId}`, SK: 'META' }, 'SET assigneeId = :a, #s = :as, GSI1PK = :g, GSI2PK = :g2, GSI2SK = :g2s', '#s IN (:un, :as)', { '#s': 'status' }, { ':a': assigneeId, ':as': 'ASSIGNED', ':un': 'UNASSIGNED', ':g': 'TSTATUS#ASSIGNED', ':g2': `USER#${assigneeId}`, ':g2s': `TASK#${taskId}` }),
    assigneeCheck(assigneeId),
  ]);
  if (!r.ok) {
    if (r.failed.includes(1)) throw conflict('INVALID_ASSIGNEE', 'Assignee is no longer active or eligible for Winter Essentials');
    throw conflict('CONFLICT', 'Task cannot be (re)assigned in its current state');
  }
  return { assigned: true };
}
export async function acceptTask(actor: Actor, taskId: string) {
  const t = await getItem({ PK: `TASK#${taskId}`, SK: 'META' }); if (!t) throw notFound('Task not found'); taskAuth(actor, t);
  const r = await transact([tUpdate({ PK: `TASK#${taskId}`, SK: 'META' }, 'SET #s = :a, GSI1PK = :g', '#s = :as', { '#s': 'status' }, { ':a': 'ACCEPTED', ':as': 'ASSIGNED', ':g': 'TSTATUS#ACCEPTED' })]);
  if (!r.ok) throw conflict('CONFLICT', 'Task is not awaiting acceptance'); return { accepted: true };
}
/** Records a distributed quantity (partial allowed). reserved→distributed on stock and requirement line, atomically. */
export async function recordDistribution(actor: Actor, taskId: string, qty: number) {
  const t = await getItem({ PK: `TASK#${taskId}`, SK: 'META' }); if (!t) throw notFound('Task not found'); taskAuth(actor, t);
  if (!Number.isInteger(qty) || qty < 1) throw badRequest('Quantity must be a positive whole number');
  const key = invKey(t.category, t.size, t.condition); const lineKey = { PK: `COMM#${t.communityId}`, SK: `RLINE#${t.lineId}` };
  const r = await transact([
    tUpdate({ PK: t.PK, SK: t.SK }, 'SET remainingQty = remainingQty - :q, distributedQty = distributedQty + :q, #s = :ip, GSI1PK = :g', 'remainingQty >= :q AND #s IN (:a, :ac, :ip)', { '#s': 'status' }, { ':q': qty, ':ip': 'IN_PROGRESS', ':a': 'ASSIGNED', ':ac': 'ACCEPTED', ':g': 'TSTATUS#IN_PROGRESS' }),
    tUpdate(key, 'SET reserved = reserved - :q, distributed = distributed + :q', 'reserved >= :q', undefined, { ':q': qty }),
    tUpdate(lineKey, 'SET reservedQty = reservedQty - :q, distributedQty = distributedQty + :q', 'reservedQty >= :q', undefined, { ':q': qty }),
    mov(key.PK, 'DISTRIBUTE', qty, actor.id, taskId)]);
  if (!r.ok) throw conflict('EXCEEDS_RESERVED', 'Cannot distribute more than the remaining reserved quantity'); return { distributed: qty };
}
/** Volunteer finishes: unused reserved stock returns to available and to the requirement's outstanding. */
export async function completeTask(actor: Actor, taskId: string) {
  for (let i = 0; i < 3; i++) {
    const t = await getItem({ PK: `TASK#${taskId}`, SK: 'META' }); if (!t) throw notFound('Task not found'); taskAuth(actor, t);
    if (!OPEN_TASK.includes(t.status)) return { already: true };
    const rem = t.remainingQty; const key = invKey(t.category, t.size, t.condition); const lineKey = { PK: `COMM#${t.communityId}`, SK: `RLINE#${t.lineId}` };
    const ops = [tUpdate({ PK: t.PK, SK: t.SK }, 'SET #s = :c, remainingQty = :z, returnedQty = :rem, completedAt = :t, GSI1PK = :g', 'remainingQty = :rem AND #s IN (:u, :a, :ac, :ip)', { '#s': 'status' }, { ':c': 'COMPLETED', ':z': 0, ':rem': rem, ':t': iso(), ':g': 'TSTATUS#COMPLETED', ':u': 'UNASSIGNED', ':a': 'ASSIGNED', ':ac': 'ACCEPTED', ':ip': 'IN_PROGRESS' }), auditOp(actor, 'TASK_COMPLETED', `TASK#${taskId}`, { returned: rem })];
    if (rem > 0) ops.push(tUpdate(key, 'SET reserved = reserved - :q, available = available + :q', 'reserved >= :q', undefined, { ':q': rem }), tUpdate(lineKey, 'SET reservedQty = reservedQty - :q, outstanding = outstanding + :q', 'reservedQty >= :q', undefined, { ':q': rem }), mov(key.PK, 'RETURN', rem, actor.id, taskId));
    const r = await transact(ops); if (r.ok) return { completed: true, returned: rem };
  }
  throw conflict('CONFLICT', 'Concurrent update, retry');
}
/** Cancels a reservation: every still-reserved unit goes back to stock and to the requirement. */
export async function cancelTask(actor: Actor, taskId: string, reason: string) {
  requireCoordinator(actor, 'WINTER');
  for (let i = 0; i < 3; i++) {
    const t = await getItem({ PK: `TASK#${taskId}`, SK: 'META' }); if (!t) throw notFound('Task not found');
    if (!OPEN_TASK.includes(t.status)) throw conflict('CONFLICT', 'Task is already finished');
    const rem = t.remainingQty; const key = invKey(t.category, t.size, t.condition); const lineKey = { PK: `COMM#${t.communityId}`, SK: `RLINE#${t.lineId}` };
    const ops = [tUpdate({ PK: t.PK, SK: t.SK }, 'SET #s = :c, remainingQty = :z, returnedQty = :rem, cancelReason = :r, GSI1PK = :g', 'remainingQty = :rem AND #s IN (:u, :a, :ac, :ip)', { '#s': 'status' }, { ':c': 'CANCELLED', ':z': 0, ':rem': rem, ':r': reason, ':g': 'TSTATUS#CANCELLED', ':u': 'UNASSIGNED', ':a': 'ASSIGNED', ':ac': 'ACCEPTED', ':ip': 'IN_PROGRESS' }), auditOp(actor, 'RESERVATION_CANCELLED', `TASK#${taskId}`, { returned: rem })];
    if (rem > 0) ops.push(tUpdate(key, 'SET reserved = reserved - :q, available = available + :q', 'reserved >= :q', undefined, { ':q': rem }), tUpdate(lineKey, 'SET reservedQty = reservedQty - :q, outstanding = outstanding + :q', 'reservedQty >= :q', undefined, { ':q': rem }), mov(key.PK, 'RELEASE', rem, actor.id, taskId));
    const r = await transact(ops); if (r.ok) return { cancelled: true, returned: rem };
  }
  throw conflict('CONFLICT', 'Concurrent update, retry');
}
export async function verifyTask(actor: Actor, taskId: string) {
  requireCoordinator(actor, 'WINTER');
  const r = await transact([tUpdate({ PK: `TASK#${taskId}`, SK: 'META' }, 'SET #s = :v, verifiedBy = :by, verifiedAt = :t, GSI1PK = :g', '#s = :c', { '#s': 'status' }, { ':v': 'VERIFIED', ':c': 'COMPLETED', ':by': actor.id, ':t': iso(), ':g': 'TSTATUS#VERIFIED' })]);
  if (!r.ok) throw conflict('CONFLICT', 'Only completed tasks can be verified'); return { verified: true };
}
export async function listTasks(actor: Actor) {
  requireModule(actor, 'WINTER');
  let tasks: any[] = [];
  if (isCoordinator(actor, 'WINTER')) for (const s of ['UNASSIGNED', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'VERIFIED', 'CANCELLED']) tasks.push(...(await queryAll<any>({ index: 'GSI1', pk: `TSTATUS#${s}` })));
  else tasks = await queryAll<any>({ index: 'GSI2', pk: `USER#${actor.id}`, skBegins: 'TASK#' });
  const fresh = await batchGet<any>(tasks.map((t) => ({ PK: t.PK, SK: t.SK })));
  return fresh.map((t) => ({ id: t.id, communityName: t.communityName, category: t.category, size: t.size, condition: t.condition, reservedQty: t.reservedQty, remainingQty: t.remainingQty, distributedQty: t.distributedQty, returnedQty: t.returnedQty, status: t.status, assigneeId: t.assigneeId, createdAt: t.createdAt })).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
