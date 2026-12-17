import { DAY } from '../lib/clock';

export interface RankDonor {
  id: string; bloodGroup: string; availability: string; locality?: string; city?: string; consent?: boolean; optOut?: boolean;
  cooldownUntil?: number; eligibleFrom?: number; deferredUntil?: number; lastContactedAt?: number; recentContacts?: number[]; lastDonationAt?: number; category?: string;
}
export interface RankCase { bloodGroup: string; acceptableGroups: string[]; hospitalArea?: string }
export interface Ranked { donorId: string; score: number; reasons: string[] }
export interface Excluded { donorId: string; reason: string }

/** Hard constraints: any failure excludes the donor and states why. Returns undefined when allowed. */
export function hardConstraint(d: RankDonor, c: RankCase, now: number, lockedDonorIds: Set<string>): string | undefined {
  if (!c.acceptableGroups.includes(d.bloodGroup)) return 'Blood group not approved for this case';
  if (d.optOut) return 'Opted out of contact';
  if (!d.consent) return 'No recorded contact permission';
  if (d.availability === 'AWAY' || d.availability === 'TEMPORARILY_UNAVAILABLE') return 'Known to be unavailable';
  if (lockedDonorIds.has(d.id)) return 'Currently reserved or being contacted';
  if (d.deferredUntil && d.deferredUntil > now) return 'Recorded screening deferral';
  if (d.eligibleFrom && d.eligibleFrom > now) return 'Within preliminary donation interval';
  if (d.cooldownUntil && d.cooldownUntil > now) return 'Contact cooldown active';
  return undefined;
}

/** Deterministic, explainable scoring. Max 100. No AI, no medical compatibility inference. */
export function score(d: RankDonor, c: RankCase, now: number): Ranked {
  let s = 0; const reasons: string[] = [];
  if (d.availability === 'AVAILABLE') { s += 40; reasons.push(`Confirmed available${d.city ? ' in ' + d.city : ''}`); }
  else reasons.push('Availability unknown — confirm on call');
  if (d.bloodGroup === c.bloodGroup) { s += 10; reasons.push('Matches requested blood group'); } else reasons.push(`Alternative group ${d.bloodGroup} (hospital-approved)`);
  if (d.locality && c.hospitalArea && d.locality.toLowerCase() === c.hospitalArea.toLowerCase()) { s += 15; reasons.push('Same general locality as hospital'); }
  const sinceContact = d.lastContactedAt ? (now - d.lastContactedAt) / DAY : Infinity;
  if (sinceContact === Infinity) { s += 15; reasons.push('Never contacted before'); }
  else if (sinceContact >= 14) { s += 15; reasons.push('Not contacted recently'); }
  else if (sinceContact >= 3) { s += 7; reasons.push(`Last contacted ${Math.floor(sinceContact)} days ago`); }
  else reasons.push('Contacted very recently');
  const recent = (d.recentContacts ?? []).filter((t) => now - t < 30 * DAY).length;
  s += Math.max(0, 10 - recent * 3); if (recent === 0) reasons.push('No contact in last 30 days'); else reasons.push(`${recent} contact(s) in last 30 days`);
  if (d.lastDonationAt) { const days = (now - d.lastDonationAt) / DAY; if (days >= 180) { s += 10; reasons.push('Meets preliminary recorded donation interval'); } else { s += 5; reasons.push('Meets preliminary recorded donation interval'); } }
  else { s += 5; reasons.push('No donation recorded (eligibility unverified)'); }
  return { donorId: d.id, score: s, reasons };
}

export function rank(donors: RankDonor[], c: RankCase, now: number, locked: Set<string>) {
  const ranked: Ranked[] = []; const excluded: Excluded[] = [];
  for (const d of donors) {
    const why = hardConstraint(d, c, now, locked);
    if (why) excluded.push({ donorId: d.id, reason: why }); else ranked.push(score(d, c, now));
  }
  ranked.sort((a, b) => b.score - a.score || a.donorId.localeCompare(b.donorId));
  return { ranked, excluded };
}
