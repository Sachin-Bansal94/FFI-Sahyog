import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { ZodError, z } from 'zod';
import * as S from '@sahayog/shared';
import { AppError, badRequest, notFound, forbidden } from '../lib/errors';
import { log } from '../lib/log';
import { getItem, queryAll, query } from '../lib/db';
import { K } from '../lib/keys';
import { getActor, requireModule, requireAdmin, isCoordinator, isAdmin, type Actor, auditOp } from '../services/common';
import { rateLimit } from '../lib/ratelimit';
import * as users from '../services/users';
import * as duty from '../services/duty';
import * as donors from '../services/donors';
import * as cases from '../services/cases';
import * as res from '../services/reservations';
import * as camps from '../services/camps';
import * as winter from '../services/winter';
import * as an from '../services/analytics';
import { getSettings, DEFAULT_SETTINGS } from '../services/settings';
import { putItem } from '../lib/db';
import { istDate } from '../lib/clock';

type Ctx = { actor: Actor; params: Record<string, string>; q: Record<string, string | undefined>; body: any; event: APIGatewayProxyEventV2 };
type Handler = (c: Ctx) => Promise<unknown>;
const routes: { method: string; re: RegExp; keys: string[]; h: Handler }[] = [];
const add = (method: string, path: string, h: Handler) => { const keys: string[] = []; const re = new RegExp('^' + path.replace(/\{(\w+)\}/g, (_, k) => (keys.push(k), '([^/]+)')) + '$'); routes.push({ method, re, keys, h }); };
const parse = <T extends z.ZodTypeAny>(schema: T, v: unknown): z.infer<T> => schema.parse(v);

add('GET', '/me', async ({ actor }) => ({ id: actor.id, name: actor.name, email: actor.email, role: actor.role, modules: actor.modules, demoMode: process.env.DEMO_MODE === 'true', synthetic: true }));
// Users (admin)
add('GET', '/users', ({ actor }) => users.listUsers(actor));
add('POST', '/users', async ({ actor, body }) => { await rateLimit(actor.id, 'user-create', 20); return users.createUser(actor, parse(S.createUserInput, body)); });
add('PATCH', '/users/{id}', ({ actor, params, body }) => users.updateUser(actor, params.id!, parse(S.updateUserInput, body)));
add('POST', '/users/{id}/deactivate', ({ actor, params }) => users.setUserActive(actor, params.id!, false));
add('POST', '/users/{id}/reactivate', ({ actor, params }) => users.setUserActive(actor, params.id!, true));
add('GET', '/volunteers', async ({ actor }) => { if (actor.role === 'VOLUNTEER') throw forbidden(); return (await users.listUsers(actor)).filter((u) => u.status === 'ACTIVE').map((u) => ({ id: u.id, name: u.name, role: u.role })); });
// Settings & audit
add('GET', '/settings', async ({ actor }) => { requireAdmin(actor); return { ...(await getSettings()), demoMode: process.env.DEMO_MODE === 'true' }; });
add('PUT', '/settings', async ({ actor, body }) => { requireAdmin(actor); const v = parse(z.object({ escalationMinutes: z.number().int().min(60).max(240), leaseMinutes: z.number().int().min(1).max(60), donationIntervalDays: z.number().int().min(30).max(365), declinedCooldownDays: z.number().int().min(0).max(365) }).partial(), body); const cur = await getSettings(); await putItem({ PK: 'ORG', SK: 'SETTINGS', values: { ...cur, ...v } }); return { ...cur, ...v }; });
add('GET', '/audit', async ({ actor }) => { requireAdmin(actor); return (await query<any>({ pk: `AUDIT#${new Date().toISOString().slice(0, 7)}`, forward: false, limit: 100 })).items.map((a) => ({ at: a.at, actor: a.actorName, action: a.action, target: a.target })); });
// Duty
add('GET', '/duty', async ({ actor, q }) => { if (actor.role === 'VOLUNTEER' && !actor.modules.includes('BLOODLINE')) throw forbidden(); return duty.listDuty(q.from ?? istDate(), Math.min(21, Number(q.days ?? 14))); });
add('POST', '/duty', ({ actor, body }) => duty.assignDuty(actor, parse(S.dutyInput, body)));
add('DELETE', '/duty/{date}/{period}/{userId}', async ({ actor, params }) => { await duty.removeDuty(actor, params.date!, params.period!, params.userId!); return { removed: true }; });
add('POST', '/duty/availability', async ({ actor, body }) => { await duty.declareAvailability(actor, parse(S.availabilityDeclInput, body)); return { saved: true }; });
// Donors
add('GET', '/donors', ({ actor, q }) => donors.searchDonors(actor, { bloodGroup: q.bloodGroup, category: q.category, availability: q.availability, text: q.text, cursor: q.cursor }));
add('POST', '/donors', ({ actor, body }) => donors.createDonor(actor, parse(S.donorInput, body)));
add('GET', '/donors/{id}', ({ actor, params }) => donors.getDonor(actor, params.id!));
add('PATCH', '/donors/{id}', ({ actor, params, body }) => donors.updateDonor(actor, params.id!, parse(S.donorUpdateInput, body)));
add('POST', '/donors/{id}/approve-registry', ({ actor, params }) => res.approveExternalForRegistry(actor, params.id!));
add('GET', '/review', ({ actor }) => camps.listReview(actor));
// Cases
add('GET', '/cases', ({ actor, q }) => cases.listCases(actor, q.status ?? 'ACTIVE', { cursor: q.cursor, escalatedOnly: q.escalated === 'true' }));
add('GET', '/cases/mine', ({ actor }) => cases.myCases(actor));
add('GET', '/cases/escalated', ({ actor }) => cases.listEscalated(actor));
add('POST', '/cases', ({ actor, body }) => cases.registerCase(actor, parse(S.caseInput.extend({ accelerated: z.boolean().optional() }), body)));
add('GET', '/cases/{id}', async ({ actor, params }) => {
  S.MODULES; const c = await getItem(K.case(params.id!)); if (!c) throw notFound('Case not found');
  if (!actor.modules.includes('BLOODLINE') && !isAdmin(actor)) throw forbidden();
  const priv = await cases.canViewPrivate(actor, c);
  const myResponse = (await getItem(K.resp(c.id, actor.id)))?.status ?? null;
  if (!priv && !myResponse) throw forbidden();
  const base: any = { case: cases.caseSummary(c), canViewPrivate: priv, myResponse, isCoordinator: isCoordinator(actor, 'BLOODLINE') };
  if (priv) { base.private = cases.casePrivate(c); if (base.isCoordinator || myResponse === 'ACCEPTED') base.workspace = await res.workspace(actor, c.id, c); }
  return base;
});
add('POST', '/cases/{id}/accept', ({ actor, params }) => cases.acceptCase(actor, params.id!));
add('POST', '/cases/{id}/decline', ({ actor, params }) => cases.declineCase(actor, params.id!));
add('POST', '/cases/{id}/withdraw', ({ actor, params }) => cases.withdrawFromCase(actor, params.id!));
add('POST', '/cases/{id}/assign', ({ actor, params, body }) => cases.assignVolunteer(actor, params.id!, parse(z.object({ userId: z.string() }), body).userId));
add('POST', '/cases/{id}/escalate', async ({ actor, params }) => { if (!isCoordinator(actor, 'BLOODLINE')) throw forbidden(); return cases.escalateCase(params.id!, 'COORDINATOR_REQUEST', actor); });
add('POST', '/cases/{id}/close', ({ actor, params, body }) => cases.closeCase(actor, params.id!, parse(z.object({ resolution: z.string().min(1).max(300) }), body).resolution));
add('POST', '/cases/{id}/cancel', ({ actor, params, body }) => cases.cancelCase(actor, params.id!, parse(z.object({ reason: z.string().min(1).max(300) }), body).reason));
add('GET', '/cases/{id}/recommendations', async ({ actor, params }) => { const c = await getItem(K.case(params.id!)); if (!c) throw notFound(); return res.recommendations(actor, c); });
add('POST', '/cases/{id}/donors/{donorId}/claim', async ({ actor, params }) => { await rateLimit(actor.id, 'claim', 40); return res.claimDonor(actor, params.id!, params.donorId!); });
add('POST', '/cases/{id}/donors/{donorId}/outcome', ({ actor, params, body }) => res.recordOutcome(actor, params.id!, params.donorId!, parse(S.outcomeInput, body)));
add('POST', '/cases/{id}/donors/{donorId}/release', ({ actor, params, body }) => res.releaseDonor(actor, params.id!, params.donorId!, parse(z.object({ reason: z.string().min(1).max(200) }), body).reason));
add('POST', '/cases/{id}/donors/{donorId}/verify', ({ actor, params, body }) => res.verifyDonation(actor, params.id!, params.donorId!, parse(z.object({ claimId: z.string() }), body).claimId));
add('POST', '/cases/{id}/external-donors', async ({ actor, params, body }) => { await rateLimit(actor.id, 'external', 20); return res.registerExternalDonor(actor, params.id!, parse(S.externalDonorInput, body)); });
add('POST', '/cases/{id}/bank-contacts', ({ actor, params, body }) => camps.contactBloodBank(actor, params.id!, parse(S.bloodBankContactInput, body)));
add('GET', '/cases/{id}/share', async ({ actor, params }) => {
  const c = await getItem(K.case(params.id!)); if (!c) throw notFound(); await cases.requireResponder(actor, c.id);
  const when = new Date(c.requiredByMs).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
  // Privacy-conscious: no patient/attendant identity, hospital area only.
  return { message: `🩸 Blood needed (${c.urgency})\nGroup: ${c.bloodGroup}${c.acceptableGroups.length > 1 ? ' (also acceptable: ' + c.acceptableGroups.filter((g: string) => g !== c.bloodGroup).join(', ') + ')' : ''}\nUnits: ${c.units}\nArea: ${c.hospitalArea}, Dhanbad\nNeeded by: ${when} IST\n\nIf you can donate, please reply to ${actor.name} (FFI Bloodline volunteer) who shared this. Please share only with people who may help. Thank you.` };
});
// Blood banks / camps
add('GET', '/blood-banks', ({ actor }) => camps.listBloodBanks(actor));
add('POST', '/blood-banks', ({ actor, body }) => camps.createBloodBank(actor, parse(S.bloodBankInput, body)));
add('GET', '/camps', ({ actor }) => camps.listCamps(actor));
add('POST', '/camps', ({ actor, body }) => camps.createCamp(actor, parse(S.campInput, body)));
add('POST', '/camps/{id}/import', async ({ actor, params, body, q }) => { await rateLimit(actor.id, 'import', 10); return camps.importCampCsv(actor, params.id!, parse(z.object({ csv: z.string().max(1_500_000) }), body).csv, q.dryRun !== 'false'); });
// Notifications
add('GET', '/notifications', ({ actor }) => camps.listNotifications(actor));
add('POST', '/notifications/{id}/read', async ({ actor, params }) => { await camps.markRead(actor, params.id!); return { ok: true }; });
// Analytics
add('GET', '/analytics/overview', ({ actor }) => an.overview(actor));
add('GET', '/analytics/bloodline', ({ actor }) => an.bloodline(actor));
add('GET', '/analytics/readiness', ({ actor }) => an.readiness(actor));
add('GET', '/analytics/winter', ({ actor }) => an.winterDash(actor));
add('GET', '/analytics/impact', ({ actor, q }) => { const to = parse(z.string().date(), q.to ?? istDate()); const from = parse(z.string().date(), q.from ?? new Date(Date.parse(to) - 29 * 86400000).toISOString().slice(0, 10)); if (from > to) throw badRequest('Invalid date range'); return an.impact(actor, from, to); });
add('GET', '/analytics/personal', ({ actor }) => an.personal(actor));
// Winter
add('GET', '/winter/communities', ({ actor }) => winter.listCommunities(actor));
add('POST', '/winter/communities', ({ actor, body }) => winter.createCommunity(actor, parse(S.communityInput, body)));
add('GET', '/winter/requirements', ({ actor, q }) => winter.listRequirements(actor, q.status));
add('POST', '/winter/requirements', ({ actor, body }) => winter.registerRequirement(actor, parse(S.requirementInput, body)));
add('POST', '/winter/requirements/{communityId}/{id}/approve', ({ actor, params, body }) => winter.approveRequirement(actor, params.communityId!, params.id!, body?.approved));
add('GET', '/winter/inventory', ({ actor }) => winter.listInventory(actor));
add('POST', '/winter/inventory', ({ actor, body }) => winter.addStock(actor, parse(S.inventoryInput, body)));
add('POST', '/winter/inventory/damaged', ({ actor, body }) => { const b = parse(z.object({ category: z.enum(S.ITEM_CATEGORIES), size: z.enum(S.SIZES), condition: z.enum(['NEW', 'GOOD']), quantity: z.number().int().min(1), reason: z.string().min(1) }), body); return winter.markDamaged(actor, b.category, b.size, b.condition, b.quantity, b.reason); });
add('GET', '/winter/shortages', ({ actor }) => winter.shortageAnalysis(actor));
add('GET', '/winter/recommend', ({ actor, q }) => winter.recommendAllocation(actor, q.category ?? '', q.size ?? 'NA', q.condition ?? 'GOOD'));
add('POST', '/winter/reserve', ({ actor, body }) => winter.reserveStock(actor, parse(S.reserveInput.extend({ lineId: z.string() }), body)));
add('GET', '/winter/tasks', ({ actor }) => winter.listTasks(actor));
add('POST', '/winter/tasks/{id}/assign', ({ actor, params, body }) => winter.assignTask(actor, params.id!, parse(z.object({ assigneeId: z.string() }), body).assigneeId));
add('POST', '/winter/tasks/{id}/accept', ({ actor, params }) => winter.acceptTask(actor, params.id!));
add('POST', '/winter/tasks/{id}/distribute', ({ actor, params, body }) => winter.recordDistribution(actor, params.id!, parse(z.object({ quantity: z.number().int().min(1) }), body).quantity));
add('POST', '/winter/tasks/{id}/complete', ({ actor, params }) => winter.completeTask(actor, params.id!));
add('POST', '/winter/tasks/{id}/cancel', ({ actor, params, body }) => winter.cancelTask(actor, params.id!, parse(z.object({ reason: z.string().min(1) }), body).reason));
add('POST', '/winter/tasks/{id}/verify', ({ actor, params }) => winter.verifyTask(actor, params.id!));

/** Authorization runs BEFORE body validation so unauthorised callers learn nothing about request shapes. */
const COORD_BLOOD = [/^POST \/donors$/, /^PATCH \/donors\/[^/]+$/, /^POST \/donors\/[^/]+\/approve-registry$/, /^POST \/duty$/, /^DELETE \/duty\//, /^POST \/camps/, /^POST \/blood-banks$/, /^POST \/cases\/[^/]+\/bank-contacts$/, /^POST \/cases\/[^/]+\/assign$/, /^POST \/cases\/[^/]+\/close$/, /^POST \/cases\/[^/]+\/donors\/[^/]+\/verify$/];
const COORD_WINTER = [/^POST \/winter\/(communities|inventory|reserve)/, /^POST \/winter\/requirements\/[^/]+\/[^/]+\/approve$/, /^POST \/winter\/tasks\/[^/]+\/(assign|cancel|verify)$/];
function precheck(actor: Actor, method: string, path: string) {
  const k = `${method} ${path}`;
  if (/^\/(cases|duty|donors|review|blood-banks|camps)(\/|$)/.test(path)) requireModule(actor, 'BLOODLINE');
  if (path.startsWith('/winter/')) requireModule(actor, 'WINTER');
  if (k === 'GET /users') requireAdmin(actor);
  if (actor.role === 'VOLUNTEER' && (k === 'GET /cases' || k === 'GET /cases/escalated')) throw forbidden();
  if (/^(POST|PATCH) \/users/.test(k) || /^(GET|PUT) \/(settings|audit)$/.test(k)) requireAdmin(actor);
  if (COORD_BLOOD.some((r) => r.test(k)) && !isCoordinator(actor, 'BLOODLINE')) throw forbidden('Coordinator permission required');
  if (COORD_WINTER.some((r) => r.test(k)) && !isCoordinator(actor, 'WINTER')) throw forbidden('Coordinator permission required');
}

const json = (status: number, body: unknown): APIGatewayProxyResultV2 => ({ statusCode: status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }, body: JSON.stringify(body) });

export const handler = async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
  const method = event.requestContext.http.method;
  // Both report URLs must use the same handler, permission checks and rate-limit bucket.
  const path = event.rawPath.replace(/^\/reports\//, '/analytics/').replace(/\/+$/, '') || '/';
  try {
    if (method === 'OPTIONS') return { statusCode: 204, body: '' };
    if (path === '/health') return json(200, { ok: true, service: 'sahayog-api', demoMode: process.env.DEMO_MODE === 'true' });
    const route = routes.find((r) => r.method === method && r.re.test(path));
    if (!route) throw notFound('Route not found');
    const m = path.match(route.re)!; const params = Object.fromEntries(route.keys.map((k, i) => [k, decodeURIComponent(m[i + 1]!)]));
    const actor = await getActor((event.requestContext as any).authorizer?.jwt?.claims?.sub as string | undefined);
    precheck(actor, method, path);
    if (method !== 'GET') await rateLimit(actor.id, 'writes', 120);
    if (path.startsWith('/analytics/')) await rateLimit(actor.id, 'analytics', 60);
    let body: any; if (event.body) { try { body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString() : event.body); } catch { throw badRequest('Invalid JSON body'); } }
    const data = await route.h({ actor, params, q: event.queryStringParameters ?? {}, body, event });
    return json(200, { data });
  } catch (e: any) {
    if (e instanceof ZodError) return json(400, { error: { code: 'VALIDATION', message: 'Invalid input', details: e.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) } });
    if (e instanceof AppError) { if (e.status >= 500) log.error('app error', { code: e.code }); return json(e.status, { error: { code: e.code, message: e.message, details: e.details } }); }
    log.error('unhandled', { method, path, err: e?.name, code: e?.code });
    return json(500, { error: { code: 'INTERNAL', message: 'Something went wrong' } });
  }
};
void queryAll; void auditOp; void DEFAULT_SETTINGS;
