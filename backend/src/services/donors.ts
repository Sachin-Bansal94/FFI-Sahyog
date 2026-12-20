import type { z } from 'zod';
import { donorInput, donorUpdateInput } from '@sahayog/shared';
import { getItem, putItem, query, queryAll, transact, tPut, tUpdate, batchGet, encodeCursor, decodeCursor } from '../lib/db';
import { K, padTs } from '../lib/keys';
import { badRequest, conflict, notFound } from '../lib/errors';
import { newId } from '../lib/ids';
import { normalizePhone, phoneHmac, phoneLast4, maskPhone, normName } from '../lib/phone';
import { now, iso, DAY } from '../lib/clock';
import { auditOp, requireCoordinator, type Actor } from './common';
import { getSettings } from './settings';

export type IdentityResult = { kind: 'NONE' } | { kind: 'MATCH'; donorId: string } | { kind: 'AMBIGUOUS'; donorIds: string[] };

/** Phone HMAC lookup. Same phone + same normalized name ⇒ MATCH; same phone but different name ⇒ AMBIGUOUS (coordinator review, never auto-merged). */
export async function resolveIdentity(phoneE164: string, name: string): Promise<IdentityResult> {
  const h = await phoneHmac(phoneE164);
  const maps = await queryAll<any>({ pk: `IDENT#${h}`, consistent: true });
  if (!maps.length) return { kind: 'NONE' };
  const donors = (await batchGet<any>(maps.map((m) => K.donor(m.donorId)))).filter(Boolean);
  const same = donors.filter((d) => normName(d.name) === normName(name));
  if (same.length === 1 && donors.length === 1) return { kind: 'MATCH', donorId: same[0].id };
  return { kind: 'AMBIGUOUS', donorIds: donors.map((d) => d.id) };
}

export const toMs = (s?: string) => (s ? Date.parse(s) : undefined);
function gsi(d: { bloodGroup: string; availability: string; id: string; category: string; registryStatus: string }) {
  return d.registryStatus === 'PERMANENT' ? { GSI1PK: `BG#${d.bloodGroup}`, GSI1SK: `${d.availability}#${d.id}`, GSI2PK: `CAT#${d.category}`, GSI2SK: d.id } : {};
}

export async function createDonorRecord(actor: { id: string }, input: { name: string; phone: string; bloodGroup: string; category: string; locality?: string; city?: string; availability?: string; consent?: boolean; source?: string; departureDate?: string; expectedReturnDate?: string }, opts: { registryStatus: 'PERMANENT' | 'CASE_ONLY'; referralCaseId?: string; futureConsent?: boolean; skipIdentityCheck?: boolean; synthetic?: boolean }) {
  const phone = normalizePhone(input.phone);
  const hmac = await phoneHmac(phone);
  const id = newId(); const t = now();
  const item: any = { ...K.donor(id), kind: 'DONOR', id, name: input.name, phone, phoneLast4: phoneLast4(phone), phoneHmac: hmac, bloodGroup: input.bloodGroup, category: input.category, sources: input.source ? [input.source] : [], locality: input.locality, city: input.city ?? 'Dhanbad', availability: input.availability ?? 'UNKNOWN', availabilityUpdatedAt: iso(t), departureDate: input.departureDate, expectedReturnDate: input.expectedReturnDate, consent: input.consent ?? false, futureConsent: opts.futureConsent, referralCaseId: opts.referralCaseId, optOut: false, totalDonations: 0, recentContacts: [], registryStatus: opts.registryStatus, createdBy: actor.id, updatedBy: actor.id, createdAt: iso(t), updatedAt: iso(t), synthetic: opts.synthetic ?? true };
  Object.assign(item, gsi(item));
  // IDKEY guard: concurrent creations of the same person (same phone + same name) cannot both succeed
  const r = await transact([tPut(item, 'attribute_not_exists(PK)'), tPut({ ...K.ident(hmac, id), kind: 'IDENT', donorId: id }, 'attribute_not_exists(PK)'), tPut({ PK: `IDKEY#${hmac}:${normName(input.name)}`, SK: 'v1', kind: 'IDKEY', donorId: id }, 'attribute_not_exists(PK)'), auditOp(actor, 'DONOR_CREATED', `DONOR#${id}`, { registryStatus: opts.registryStatus })]);
  if (!r.ok) throw conflict('DUPLICATE_DONOR', 'A donor with this identity was created concurrently');
  return item;
}

export const donorView = (d: any, reveal = false) => ({
  id: d.id, name: d.name, bloodGroup: d.bloodGroup, category: d.category, locality: d.locality, city: d.city, availability: d.availability, availabilityUpdatedAt: d.availabilityUpdatedAt,
  departureDate: d.departureDate, expectedReturnDate: d.expectedReturnDate, lastDonationAt: d.lastDonationAt ? iso(d.lastDonationAt) : undefined, totalDonations: d.totalDonations ?? 0,
  consent: d.consent, optOut: d.optOut, registryStatus: d.registryStatus, sources: d.sources, phone: reveal ? d.phone : maskPhone(d.phone),
});

export async function createDonor(actor: Actor, input: z.infer<typeof donorInput>) {
  requireCoordinator(actor, 'BLOODLINE');
  const phone = normalizePhone(input.phone);
  const id = await resolveIdentity(phone, input.name);
  if (id.kind === 'MATCH') throw conflict('DUPLICATE_DONOR', 'A donor with this phone and name already exists', { donorId: id.donorId });
  if (id.kind === 'AMBIGUOUS') {
    const rid = newId();
    await putItem({ PK: 'REVIEW', SK: `${padTs(now())}#${rid}`, kind: 'REVIEW', id: rid, phone: maskPhone(phone), name: input.name, candidateDonorIds: id.donorIds, status: 'OPEN', createdAt: iso() });
    throw conflict('AMBIGUOUS_IDENTITY', 'This phone number is already used by a donor with a different name; queued for identity review', { donorIds: id.donorIds });
  }
  const d = await createDonorRecord(actor, input, { registryStatus: 'PERMANENT' });
  return donorView(d);
}

export async function getDonor(actor: Actor, id: string) {
  requireCoordinator(actor, 'BLOODLINE');
  const d = await getItem(K.donor(id));
  if (!d) throw notFound('Donor not found');
  return donorView(d, true);
}

export async function updateDonor(actor: Actor, id: string, input: z.infer<typeof donorUpdateInput>) {
  requireCoordinator(actor, 'BLOODLINE');
  const d = await getItem(K.donor(id));
  if (!d) throw notFound('Donor not found');
  if (input.phone && normalizePhone(input.phone) !== d.phone) throw badRequest('Changing a phone number requires re-registration to keep identity mapping consistent');
  const n = { ...d, ...Object.fromEntries(Object.entries(input).filter(([k, v]) => v !== undefined && k !== 'phone')), updatedBy: actor.id, updatedAt: iso() } as any;
  if (input.availability && input.availability !== d.availability) n.availabilityUpdatedAt = iso();
  delete n.GSI1PK; delete n.GSI1SK; delete n.GSI2PK; delete n.GSI2SK; Object.assign(n, gsi(n));
  // optimistic guard on updatedAt prevents lost updates
  const r = await transact([tPut(n, 'updatedAt = :u', undefined, { ':u': d.updatedAt }), auditOp(actor, input.optOut !== undefined ? 'DONOR_OPTOUT_CHANGED' : 'DONOR_UPDATED', `DONOR#${id}`, { fields: Object.keys(input) })]);
  if (!r.ok) throw conflict('CONFLICT', 'Donor was modified concurrently');
  return donorView(n, true);
}

export async function searchDonors(actor: Actor, q: { bloodGroup?: string; category?: string; availability?: string; text?: string; cursor?: string; limit?: number }) {
  requireCoordinator(actor, 'BLOODLINE');
  if (!q.bloodGroup && !q.category) throw badRequest('Provide bloodGroup or category to search (no full-registry listing)');
  const want = Math.max(1, Math.min(100, q.limit ?? 50));
  const useGsi1 = !!q.bloodGroup;
  const index = useGsi1 ? 'GSI1' as const : 'GSI2' as const;
  const pk = useGsi1 ? `BG#${q.bloodGroup}` : `CAT#${q.category}`;
  const skBegins = useGsi1 && q.availability ? `${q.availability}#` : undefined;
  const filters: string[] = [];
  const names: Record<string, string> = {};
  const values: Record<string, any> = {};
  if (!useGsi1 && q.availability) { filters.push('availability = :av'); values[':av'] = q.availability; }
  if (useGsi1 && q.category) { filters.push('category = :cat'); values[':cat'] = q.category; }
  const filter = filters.length ? { expr: filters.join(' AND '), ...(Object.keys(names).length ? { names } : {}), values } : undefined;
  const needle = q.text?.trim().toLowerCase();
  const scope = [
    index,
    pk,
    'true',
    `bg=${q.bloodGroup ?? ''}`,
    `cat=${q.category ?? ''}`,
    `av=${q.availability ?? ''}`,
    `q=${needle ?? ''}`,
  ].join(':');

  if (!needle) {
    const r = await query<any>({ index, pk, skBegins, limit: want, cursor: q.cursor, filter, scope });
    return { items: r.items.map((d) => donorView(d)), cursor: r.cursor };
  }

  // Case-insensitive text filter: collect exactly `want` matching items and cursor past the last returned item
  // (using a lookahead of +1 so we never return a trailing empty page or skip a matching donor).
  const matched: any[] = [];
  let cursor = q.cursor;
  if (cursor) await decodeCursor(cursor, scope, index);
  const toKey = (d: any) => ({ PK: d.PK, SK: d.SK, [`${index}PK`]: d[`${index}PK`], [`${index}SK`]: d[`${index}SK`] });
  let hasMore = false;
  do {
    const r = await query<any>({ index, pk, skBegins, limit: 100, cursor, filter, scope });
    for (const d of r.items) {
      if (d.name.toLowerCase().includes(needle) || (d.locality ?? '').toLowerCase().includes(needle)) {
        if (matched.length < want) {
          matched.push(d);
        } else {
          hasMore = true;
          break;
        }
      }
    }
    cursor = hasMore ? undefined : r.cursor;
  } while (cursor && !hasMore);
  const nextCursor = hasMore && matched.length ? await encodeCursor(toKey(matched[matched.length - 1]!), scope) : undefined;
  return { items: matched.map((d) => donorView(d)), cursor: nextCursor };
}

/** Records a verified donation (idempotent by sourceKey) and updates donor history. Used by CSV import. Returns true if newly recorded. */
export async function recordHistoricalDonation(actor: { id: string; name?: string }, donorId: string, sourceKey: string, donatedAt: number, extra: Record<string, any> = {}): Promise<boolean> {
  const settings = await getSettings();
  for (let i = 0; i < 4; i++) {
    const d = await getItem(K.donor(donorId));
    if (!d) throw notFound('Donor not found');
    const newer = !d.lastDonationAt || donatedAt > d.lastDonationAt;
    const set = ['totalDonations = if_not_exists(totalDonations, :z) + :one', 'updatedAt = :u'];
    const vals: any = { ':z': 0, ':one': 1, ':u': iso(), ':seen': d.lastDonationAt ?? -1 };
    if (newer) { set.push('lastDonationAt = :ld', 'eligibleFrom = :ef'); vals[':ld'] = donatedAt; vals[':ef'] = donatedAt + settings.donationIntervalDays * DAY; }
    const r = await transact([
      tPut({ ...K.donation(donorId, sourceKey), kind: 'DONATION', donorId, sourceKey, donatedAt, units: 1, verified: true, recordedBy: actor.id, createdAt: iso(), ...(extra.campId ? { GSI1PK: `CAMP#${extra.campId}`, GSI1SK: donorId } : {}), ...extra }, 'attribute_not_exists(PK)'),
      tUpdate(K.donor(donorId), 'SET ' + set.join(', '), 'attribute_not_exists(lastDonationAt) AND :seen = :neg OR lastDonationAt = :seen', undefined, { ...vals, ':neg': -1 }),
    ]);
    if (r.ok) return true;
    if (r.failed.includes(0)) return false; // already recorded → idempotent no-op
  }
  throw conflict('CONFLICT', 'Concurrent donor update');
}
