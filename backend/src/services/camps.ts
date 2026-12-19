import type { z } from 'zod';
import { campInput, bloodBankInput, bloodBankContactInput, BLOOD_GROUPS, DONOR_CATEGORIES } from '@sahayog/shared';
import { QueryCommand } from '@aws-sdk/lib-dynamodb';
import { doc, table, getItem, putItem, queryAll, query, tPut } from '../lib/db';
import { K, padTs } from '../lib/keys';
import { badRequest, notFound, conflict } from '../lib/errors';
import { newId } from '../lib/ids';
import { iso, now } from '../lib/clock';
import { normalizePhone, normName, maskPhone } from '../lib/phone';
import { auditOp, requireCoordinator, requireModule, type Actor } from './common';
import { createDonorRecord, resolveIdentity, recordHistoricalDonation } from './donors';
import { readCampCsv } from '@sahayog/shared';
import { activityOp, requireResponder } from './cases';

export async function createCamp(actor: Actor, input: z.infer<typeof campInput>) {
  requireCoordinator(actor, 'BLOODLINE');
  const id = newId();
  const item = { PK: `CAMP#${id}`, SK: 'META', kind: 'CAMP', id, ...input, importedDonors: 0, createdAt: iso(), createdBy: actor.id, GSI1PK: 'CAMPS', GSI1SK: input.date + id };
  await putItem(item);
  return item;
}
// Each indexed donation is unique per camp and donor. Legacy camp headers have stale counts.
async function campDonationCount(id: string) {
  let total = 0;
  let start: Record<string, any> | undefined;
  do {
    const page = await doc.send(new QueryCommand({
      TableName: table(), IndexName: 'GSI1', Select: 'COUNT',
      KeyConditionExpression: 'GSI1PK = :camp',
      ExpressionAttributeValues: { ':camp': 'CAMP#' + id },
      ExclusiveStartKey: start,
    }));
    total += page.Count ?? 0;
    start = page.LastEvaluatedKey;
  } while (start);
  return total;
}

export async function listCamps(actor: Actor) {
  requireModule(actor, 'BLOODLINE');
  const rows = await queryAll<any>({ index: 'GSI1', pk: 'CAMPS', forward: false });
  return Promise.all(rows.map(async c => ({
    id: c.id, name: c.name, date: c.date, venue: c.venue, bloodBank: c.bloodBank,
    verifiedUnits: c.verifiedUnits, importedDonors: await campDonationCount(c.id),
  })));
}

export async function createBloodBank(actor: Actor, input: z.infer<typeof bloodBankInput>) {
  requireCoordinator(actor, 'BLOODLINE');
  const id = newId();
  const item = { PK: `BBANK#${id}`, SK: 'META', kind: 'BBANK', id, name: input.name, area: input.area, phone: normalizePhone(input.phone), notes: input.notes, GSI1PK: 'BBANKS', GSI1SK: input.name.toLowerCase() };
  await putItem(item); return { id, name: item.name, area: item.area };
}
export async function listBloodBanks(actor: Actor) { requireModule(actor, 'BLOODLINE'); const rows = await queryAll<any>({ index: 'GSI1', pk: 'BBANKS' }); return rows.map((b) => ({ id: b.id, name: b.name, area: b.area, phone: b.phone, notes: b.notes })); }
export async function contactBloodBank(actor: Actor, caseId: string, input: z.infer<typeof bloodBankContactInput>) {
  requireCoordinator(actor, 'BLOODLINE');
  const bank = await getItem({ PK: `BBANK#${input.bankId}`, SK: 'META' });
  if (!bank) throw notFound('Blood bank not found');
  const t = now();
  await putItem({ PK: `CASE#${caseId}`, SK: `BB#${padTs(t)}#${input.bankId}`, kind: 'BBCONTACT', bankId: input.bankId, bankName: bank.name, response: input.response, availability: input.availability, followUp: input.followUp, contactedBy: actor.name, at: iso(t) });
  await putItem({ PK: `CASE#${caseId}`, SK: `ACT#${padTs(t)}#${newId()}`, kind: 'ACTIVITY', type: 'BLOOD_BANK', text: `${actor.name} contacted ${bank.name}: ${input.availability.toLowerCase().replace('_', ' ')}`, at: iso(t) });
  return { recorded: true };
}

// ---------------- CSV import ----------------
export interface ImportSummary { rows: number; created: number; matched: number; donationsRecorded: number; donationsAlreadyRecorded: number; ambiguous: number; invalid: { row: number; error: string }[]; dryRun: boolean }
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Historical camp CSV import. Idempotent: donation history key is `camp:<campId>` per donor, so re-importing the same file
 * (or overlapping files for the same camp) never duplicates donations or inflates counts. Ambiguous identities go to review, never auto-merge.
 */
export async function importCampCsv(actor: Actor, campId: string, csv: string, dryRun: boolean): Promise<ImportSummary> {
  requireCoordinator(actor, 'BLOODLINE');
  const camp = await getItem({ PK: `CAMP#${campId}`, SK: 'META' });
  if (!camp) throw notFound('Camp not found');
  let data;
  try { data = readCampCsv(csv); }
  catch (error) { throw badRequest((error as Error).message); }
  const { rows, header } = data;
  const col = (r: string[], n: string) => (r[header.indexOf(n)] ?? '').trim();
  const sum: ImportSummary = { rows: rows.length - 1, created: 0, matched: 0, donationsRecorded: 0, donationsAlreadyRecorded: 0, ambiguous: 0, invalid: [], dryRun };
  const campTs = Date.parse(camp.date + 'T00:00:00Z');
  const seen = new Map<string, string>();
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i]!; const rn = i + 1;
    try {
      if (r.length !== header.length) throw Error('Column count differs from header');
      const name = col(r, 'name'); const bg = col(r, 'blood_group').toUpperCase();
      if (!name) throw new Error('name is required');
      if (!(BLOOD_GROUPS as readonly string[]).includes(bg)) throw new Error('invalid blood_group');
      let phone: string; try { phone = normalizePhone(col(r, 'phone')); } catch { throw new Error('invalid phone'); }
      const dd = col(r, 'donation_date'); let at = campTs;
      if (dd) { if (!DATE.test(dd) || Number.isNaN(Date.parse(dd)) || iso(Date.parse(dd)).slice(0,10) !== dd) throw new Error('donation_date must be YYYY-MM-DD'); at = Date.parse(dd + 'T00:00:00Z'); if (at > now()) throw new Error('donation_date is in the future'); }
      const catRaw = (col(r, 'category') || 'STUDENT').toUpperCase(); if (!(DONOR_CATEGORIES as readonly string[]).includes(catRaw)) throw Error('Invalid donor category');
      const category = catRaw;
      if (!['','yes','true','1','y','no','false','0','n'].includes(col(r,'consent').toLowerCase())) throw Error('Use yes or no for consent');
      const consent = ['yes', 'true', '1', 'y'].includes(col(r, 'consent').toLowerCase());
      const key = phone + '|' + normName(name);
      const fingerprint = JSON.stringify([bg, at, category, col(r,'locality'), consent]);
      if (seen.has(key)) {
        if (seen.get(key) !== fingerprint) throw Error('Conflicting rows for this donor');
        sum.matched++; sum.donationsAlreadyRecorded++; continue;
      }
      const ident = await resolveIdentity(phone, name);
      let donorId: string | undefined;
      if (ident.kind === 'AMBIGUOUS') {
        sum.ambiguous++;
        if (!dryRun) { const rid = newId(); await putItem({ PK: 'REVIEW', SK: `${padTs(now())}#${rid}`, kind: 'REVIEW', id: rid, campId, row: rn, name, phone: maskPhone(phone), candidateDonorIds: ident.donorIds, status: 'OPEN', createdAt: iso() }); }
        continue;
      }
      if (ident.kind === 'MATCH') { donorId = ident.donorId; sum.matched++; }
      else {
        if (dryRun) { seen.set(key, fingerprint); sum.created++; sum.donationsRecorded++; continue; }
        try { donorId = (await createDonorRecord(actor, { name, phone, bloodGroup: bg, category, locality: col(r, 'locality') || undefined, consent, source: `camp-import:${campId}`, availability: 'UNKNOWN' }, { registryStatus: 'PERMANENT' })).id; sum.created++; }
        catch (e: any) { if (e?.code !== 'DUPLICATE_DONOR') throw e; const again = await resolveIdentity(phone, name); if (again.kind !== 'MATCH') throw new Error('identity conflict'); donorId = again.donorId; sum.matched++; }
      }
      const d = await getItem(K.donor(donorId!));
      if (d && d.bloodGroup !== bg) { sum.invalid.push({ row: rn, error: 'blood group differs from registry — needs review' }); continue; }
      seen.set(key, fingerprint);
      if (dryRun) { const had = await getItem(K.donation(donorId!, `camp:${campId}`)); if (had) sum.donationsAlreadyRecorded++; else sum.donationsRecorded++; continue; }
      (await recordHistoricalDonation(actor, donorId!, `camp:${campId}`, at, { campId, type: 'CAMP' })) ? sum.donationsRecorded++ : sum.donationsAlreadyRecorded++;
    } catch (e: any) { sum.invalid.push({ row: rn, error: e.message }); }
  }
  if (!dryRun) await putItem({ PK: `CAMP#${campId}`, SK: `IMPORT#${padTs(now())}`, kind: 'IMPORT', summary: sum, by: actor.id, at: iso() });
  return sum;
}
export async function listReview(actor: Actor) { requireCoordinator(actor, 'BLOODLINE'); return (await query<any>({ pk: 'REVIEW', limit: 100 })).items; }

// ---------------- Notifications ----------------
export async function listNotifications(actor: Actor) {
  const r = await query<any>({ pk: `USER#${actor.id}`, skBegins: 'NOTIF#', limit: 100 });
  return r.items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50).map((n) => ({ id: n.eventId, type: n.type, title: n.title, body: n.body, caseId: n.caseId, read: n.read, createdAt: n.createdAt }));
}
export async function markRead(actor: Actor, eventId: string) {
  const { updateItem } = await import('../lib/db');
  await updateItem(K.notif(actor.id, eventId), 'SET #r = :t', { '#r': 'read' }, { ':t': true }, 'attribute_exists(PK)').catch(() => undefined);
}
