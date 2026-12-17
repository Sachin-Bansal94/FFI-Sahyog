import { checkFixture } from './lib/fixtures';
/** Seeds SYNTHETIC demo data into the deployed table. Phone numbers use the non-routable +91000000xxxx range. Run once (marker item guards re-runs including partial runs). */
import { ENV, loadSecrets } from './env';
import { getItem, putItem, queryAll, updateItem } from '../backend/src/lib/db';
import { K } from '../backend/src/lib/keys';
import { setNow, istDate } from '../backend/src/lib/clock';
import { setEffects, getActor, isCoordinator, type Actor } from '../backend/src/services/common';
import { createBloodBank, createCamp, importCampCsv } from '../backend/src/services/camps';
import { createDonor } from '../backend/src/services/donors';
import { assignDuty } from '../backend/src/services/duty';
import { registerCase, acceptCase } from '../backend/src/services/cases';
import { claimDonor, recordOutcome, verifyDonation } from '../backend/src/services/reservations';
import * as W from '../backend/src/services/winter';
void ENV;
setEffects({ createSchedule: async () => undefined, cognitoCreate: async () => 'x', cognitoSetEnabled: async () => undefined, invokeMailer: async () => undefined });

const sec = loadSecrets();
const keys = ['admin', 'coordBlood', 'coordWinter', 'vol1', 'vol2', 'vol3'];
const [admin, cb, cw, v1, v2, v3] = await Promise.all(keys.map(async k => {
  const fixture = sec[k];
  checkFixture(k,fixture);
  const actor = await getActor(fixture.sub);
  if (actor.email !== fixture.email || actor.role !== fixture.role) throw new Error('Demo profile mismatch');
  return actor;
}));
if (new Set(keys.map(k => sec[k].sub)).size !== keys.length || admin.role !== 'ADMIN' ||
    !isCoordinator(cb, 'BLOODLINE') || !isCoordinator(cw, 'WINTER')) throw new Error('Invalid demo team');
// Fail closed on previous or concurrent runs, including a partially completed seed.
await putItem({PK:'ORG', SK:'SEEDED', synthetic:true, state:'STARTED', at:new Date().toISOString()},
  {expr:'attribute_not_exists(PK)'});
let seq = 1000; const phone = () => `+91000000${String(seq++).padStart(4, '0')}`;
const FIRST = ['Aarav', 'Vivaan', 'Aditya', 'Sai', 'Arjun', 'Krish', 'Ishaan', 'Rohan', 'Kabir', 'Dev', 'Ananya', 'Diya', 'Meera', 'Isha', 'Kavya', 'Riya', 'Saanvi', 'Tara', 'Nisha', 'Pooja', 'Imran', 'Farhan', 'Zoya', 'Harpreet', 'Joseph'];
const LAST = ['Sharma', 'Verma', 'Singh', 'Kumar', 'Gupta', 'Mishra', 'Das', 'Roy', 'Patel', 'Khan', 'Nair', 'Reddy', 'Yadav', 'Thakur', 'Sinha', 'Mahato'];
const GROUPS = ['O+', 'O+', 'O+', 'B+', 'B+', 'A+', 'A+', 'AB+', 'O-', 'B-', 'A-', 'AB-'];
const HOSTELS = ['Hostel 1', 'Hostel 3', 'Hostel 5', 'Hostel 7', 'Hirapur', 'Bartand', 'Saraidhela', 'Bank More'];
const pick = <T,>(a: T[], i: number) => a[i % a.length]!;
const name = (i: number) => `${pick(FIRST, i * 7 + 3)} ${pick(LAST, i * 5 + 1)}`;

// ---- Blood banks ----
for (const b of [['Synthetic District Blood Bank', 'Dhanbad Central'], ['Synthetic Medical College Blood Centre', 'Hirapur'], ['Synthetic Rotary Blood Bank', 'Bank More']] as const) await createBloodBank(cb, { name: b[0], area: b[1], phone: phone(), notes: 'Synthetic placeholder' } as any);
console.log('banks ok');

// ---- Camps imported via the real CSV pipeline (createdAt reflects camp dates for the growth chart) ----
const camps = [{ name: 'Winter Blood Camp 2025', date: '2025-12-05', n: 36, units: 31 }, { name: 'Spring Blood Camp 2026', date: '2026-03-14', n: 42, units: 38 }, { name: 'Monsoon Blood Camp 2026', date: '2026-08-30', n: 40, units: 35 }];
const people = Array.from({ length: 70 }, (_, i) => ({ name: name(i), phone: phone(), group: pick(GROUPS, i), cat: i % 9 === 0 ? 'ALUMNI' : i % 11 === 0 ? 'STAFF' : i % 13 === 0 ? 'LOCAL' : 'STUDENT', loc: pick(HOSTELS, i), consent: i % 10 < 8 }));
let off = 0;
for (const c of camps) {
  setNow(Date.parse(c.date + 'T12:00:00Z') + 3600_000 * 6);
  const camp = await createCamp(cb, { name: c.name, date: c.date, venue: 'IIT (ISM) Gymkhana — synthetic', bloodBank: 'Synthetic District Blood Bank', verifiedUnits: c.units } as any);
  const slice = Array.from({ length: c.n }, (_, i) => people[(off + i * 2) % people.length]!); off += 9;
  const uniq = [...new Map(slice.map((p) => [p.phone, p])).values()];
  const csv = 'name,phone,blood_group,donation_date,category,locality,consent\n' + uniq.map((p) => [p.name, p.phone, p.group, c.date, p.cat, p.loc, p.consent ? 'yes' : 'no'].join(',')).join('\n');
  const s = await importCampCsv(cb, camp.id, csv, false); console.log('camp', c.name, JSON.stringify({ created: s.created, matched: s.matched, rec: s.donationsRecorded }));
  await updateItem({ PK: `CAMP#${camp.id}`, SK: 'META' }, 'SET importedDonors = :n', undefined, { ':n': uniq.length });
}
setNow(null);

// ---- Registry donors: local / external / faculty with winter availability ----
const donorSpecs = Array.from({ length: 45 }, (_, i) => ({ name: name(i + 100), phone: phone(), bloodGroup: pick(GROUPS, i + 3) as any, category: pick(['LOCAL', 'LOCAL', 'EXTERNAL', 'FACULTY', 'ALUMNI', 'STUDENT'], i) as any, locality: pick(HOSTELS, i + 2), i }));
for (const d of donorSpecs) {
  const away = d.category === 'STUDENT' || d.i % 5 === 0;
  await createDonor(cb, { name: d.name, phone: d.phone, bloodGroup: d.bloodGroup, category: d.category, locality: d.locality, city: away ? 'Home town' : 'Dhanbad', availability: away ? (d.i % 3 === 0 ? 'AWAY' : 'UNKNOWN') : (d.i % 4 === 0 ? 'UNKNOWN' : 'AVAILABLE'), departureDate: away ? '2026-12-1' + (d.i % 9) : undefined, expectedReturnDate: away ? '2027-01-1' + (d.i % 9) : undefined, consent: d.i % 12 !== 0, source: 'coordinator-added' } as any).catch((e) => console.warn('donor skip', e.code));
}
console.log('registry ok');
// Some imported donors are known available in Dhanbad (declared availability)
for (const g of ['O+', 'B+', 'A+', 'AB+', 'O-']) for (const d of (await queryAll<any>({ index: 'GSI1', pk: `BG#${g}` })).slice(0, 4)) if (d.consent) await updateItem(K.donor(d.id), 'SET availability = :a, city = :c, GSI1SK = :g', undefined, { ':a': 'AVAILABLE', ':c': 'Dhanbad', ':g': `AVAILABLE#${d.id}` });

// ---- Duty roster: today and next 14 days, with realistic winter gaps ----
const day = (n: number) => new Date(Date.parse(istDate() + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
for (let n = 0; n < 14; n++) for (const [p, who, backup] of [['MORNING', v1, false], ['EVENING', n % 2 ? v2 : v1, false], ['NIGHT', v2, false], ['NIGHT', v3, true], ['MORNING', v3, true]] as const) {
  if (n >= 6 && n <= 9 && p === 'NIGHT' && !backup) continue; // winter-break coverage gap
  if (n >= 8 && p === 'EVENING') continue;
  await assignDuty(cb, { date: day(n), period: p, userId: who.id, backup } as any);
}
console.log('duty ok');

// ---- Past emergency cases (fulfilled through the real workflow) ----
const pool: any[] = []; for (const g of ['O+', 'B+', 'A+', 'AB+', 'O-', 'B-', 'A-', 'AB-']) pool.push(...(await queryAll<any>({ index: 'GSI1', pk: `BG#${g}` })));
// donors with no recorded donation yet (so the donation-interval rule does not apply to the historical replay)
const donors = pool.filter((d) => d.consent && !d.optOut && !d.lastDonationAt && d.availability !== 'AWAY');
const past = [-70, -62, -55, -41, -33, -26, -19, -12, -6];
for (const [i, n] of past.entries()) {
  const date = day(n); const t = Date.parse(date + 'T04:30:00Z'); // 10:00 IST → MORNING
  setNow(t);
  await assignDuty(cb, { date, period: 'MORNING', userId: v1.id, backup: false } as any).catch(() => undefined);
  const d = donors[i * 2]!;
  const c = await registerCase(v1, { bloodGroup: d.bloodGroup, units: 1 + (i % 2), hospital: 'Synthetic City Hospital', hospitalArea: pick(['Hirapur', 'Bank More', 'Saraidhela'], i), urgency: pick(['HIGH', 'NORMAL', 'CRITICAL'], i), requiredBy: new Date(t + 5 * 3600_000).toISOString(), attendantName: 'Synthetic Attendant', attendantPhone: phone(), component: 'WHOLE_BLOOD' } as any);
  setNow(t + (4 + i) * 60_000); await acceptCase(v1, c.id);
  for (let u = 0; u < 1 + (i % 2); u++) {
    const dd = donors[i * 2 + u]!; setNow(t + (12 + u * 7) * 60_000);
    const cl = await claimDonor(v1, c.id, dd.id); await recordOutcome(v1, c.id, dd.id, { claimId: cl.claimId, outcome: 'AGREED' } as any);
    setNow(t + (95 + u * 20) * 60_000); await verifyDonation(cb, c.id, dd.id, cl.claimId);
  }
}
setNow(null); console.log('past cases ok');
// mark historical notifications read
for (const u of [v1, v2, v3, cb]) for (const n of await queryAll<any>({ pk: `USER#${u.id}`, skBegins: 'NOTIF#' })) await updateItem({ PK: n.PK, SK: n.SK }, 'SET #r = :t', { '#r': 'read' }, { ':t': true });

// ---- Winter Essentials ----
const comms = [] as any[];
for (const c of [['Basti Hirapur Colony', 'Hirapur', 42, 55], ['Bartand Railway Basti', 'Bartand', 30, 41], ['Saraidhela Slum Cluster', 'Saraidhela', 25, 33], ['Bank More Footpath Families', 'Bank More', 18, 20]] as const) comms.push(await W.createCommunity(cw, { name: c[0], locality: c[1], families: c[2], children: c[3], lastSurveyDate: day(-9), observations: 'Synthetic survey record' } as any));
const mkReq = async (ci: number, urg: string, items: any[], approve: boolean) => { const r = await W.registerRequirement(v1, { communityId: comms[ci].id, urgency: urg, requiredBy: day(10), items, notes: 'Synthetic field survey' } as any); if (approve) await W.approveRequirement(cw, comms[ci].id, r.id); return r; };
await mkReq(0, 'CRITICAL', [{ category: 'BLANKET', size: 'NA', quantity: 60 }, { category: 'SWEATER', size: 'KIDS', quantity: 30 }], true);
await mkReq(1, 'HIGH', [{ category: 'BLANKET', size: 'NA', quantity: 45 }, { category: 'JACKET', size: 'L', quantity: 12 }], true);
await mkReq(2, 'NORMAL', [{ category: 'BLANKET', size: 'NA', quantity: 35 }, { category: 'NOTEBOOK', size: 'NA', quantity: 100 }, { category: 'STATIONERY_KIT', size: 'NA', quantity: 40 }], true);
await mkReq(3, 'HIGH', [{ category: 'BLANKET', size: 'NA', quantity: 20 }], false); // awaiting approval (demo)
for (const s of [{ category: 'BLANKET', size: 'NA', quantity: 80 }, { category: 'SWEATER', size: 'KIDS', quantity: 18 }, { category: 'JACKET', size: 'L', quantity: 10 }, { category: 'NOTEBOOK', size: 'NA', quantity: 120 }, { category: 'STATIONERY_KIT', size: 'NA', quantity: 25 }]) await W.addStock(cw, { ...s, condition: 'GOOD', reason: 'Synthetic collection drive' } as any);
// one completed past distribution so impact has Winter history
const line = (await W.listRequirements(cw, 'APPROVED'))[2]!.lines[1]!; // notebooks
const { taskId } = await W.reserveStock(cw, { requirementId: '', communityId: comms[2].id, lineId: line.lineId, category: 'NOTEBOOK', size: 'NA', condition: 'GOOD', quantity: 60, assigneeId: v3.id } as any);
await W.acceptTask(v3, taskId); await W.recordDistribution(v3, taskId, 60); await W.completeTask(v3, taskId); await W.verifyTask(cw, taskId);
await putItem({ PK: 'ORG', SK: 'SEEDED', state: 'COMPLETE', at: new Date().toISOString(), synthetic: true });
console.log('SEED COMPLETE'); void admin;
