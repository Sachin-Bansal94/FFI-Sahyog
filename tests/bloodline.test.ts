import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import { setNow } from '../backend/src/lib/clock';
import { claimDonor, recordOutcome, releaseDonor, verifyDonation } from '../backend/src/services/reservations';
import { escalateCase, acceptCase, assignVolunteer, declineCase, canViewPrivate, cancelCase } from '../backend/src/services/cases';
import { getItem, queryAll } from '../backend/src/lib/db';
import { K } from '../backend/src/lib/keys';
import { mkUser, mkDonor, mkCase, accepted, getCase, notifsFor, setDuty } from './helpers';

afterEach(() => setNow(null));
// default: one volunteer is on duty so cases do not escalate immediately unless a test wants that
beforeEach(async () => { await setDuty([await mkUser('VOLUNTEER')]); });
const ok = (rs: PromiseSettledResult<any>[]) => rs.filter((r) => r.status === 'fulfilled').length;

describe('Scenario B: two volunteers claim the same donor in one case', () => {
  it('exactly one claim succeeds', async () => {
    const coord = await mkUser('COORDINATOR'); const v1 = await mkUser('VOLUNTEER'); const v2 = await mkUser('VOLUNTEER');
    const c = await mkCase(coord); await accepted(v1, c.id); await accepted(v2, c.id);
    const d = await mkDonor();
    const rs = await Promise.allSettled([claimDonor(v1, c.id, d.id), claimDonor(v2, c.id, d.id)]);
    expect(ok(rs)).toBe(1);
    const lock = await getItem(K.lock(d.id));
    expect(lock?.state).toBe('CALL_LEASE');
  });
});

describe('Scenario C: two cases race for the same donor (global reservation)', () => {
  it('only one case obtains the donor, across many racers', async () => {
    const coord = await mkUser('COORDINATOR');
    const vols = await Promise.all(Array.from({ length: 6 }, () => mkUser('VOLUNTEER')));
    const cases = await Promise.all(vols.map(() => mkCase(coord)));
    await Promise.all(vols.map((v, i) => accepted(v, cases[i]!.id)));
    const d = await mkDonor();
    const rs = await Promise.allSettled(vols.map((v, i) => claimDonor(v, cases[i]!.id, d.id)));
    expect(ok(rs)).toBe(1);
    for (const r of rs) if (r.status === 'rejected') expect(r.reason.code).toBe('DONOR_RESERVED');
  });
});

describe('Scenario D: expired call lease takeover and fencing', () => {
  it('another volunteer can take over an expired lease; the old owner is fenced out', async () => {
    const coord = await mkUser('COORDINATOR'); const v1 = await mkUser('VOLUNTEER'); const v2 = await mkUser('VOLUNTEER');
    const c1 = await mkCase(coord); const c2 = await mkCase(coord); await accepted(v1, c1.id); await accepted(v2, c2.id);
    const d = await mkDonor();
    const first = await claimDonor(v1, c1.id, d.id);
    await expect(claimDonor(v2, c2.id, d.id)).rejects.toMatchObject({ code: 'DONOR_RESERVED' }); // lease still live
    setNow(Date.now() + 16 * 60_000); // lease (15 min) expired — compared by timestamp, not TTL
    const second = await claimDonor(v2, c2.id, d.id);
    expect(second.claimId).not.toBe(first.claimId);
    await expect(recordOutcome(v1, c1.id, d.id, { claimId: first.claimId, outcome: 'AGREED' })).rejects.toMatchObject({ code: 'CLAIM_LOST' });
    const lock = await getItem(K.lock(d.id));
    expect(lock?.claimId).toBe(second.claimId); expect(lock?.volunteerId).toBe(v2.id); // newer claim untouched
  });
});

describe('Scenario E: confirmed reservation survives lease expiry', () => {
  it('an agreed donor stays protected after the call lease window', async () => {
    const coord = await mkUser('COORDINATOR'); const v1 = await mkUser('VOLUNTEER'); const v2 = await mkUser('VOLUNTEER');
    const c1 = await mkCase(coord); const c2 = await mkCase(coord); await accepted(v1, c1.id); await accepted(v2, c2.id);
    const d = await mkDonor();
    const cl = await claimDonor(v1, c1.id, d.id);
    await recordOutcome(v1, c1.id, d.id, { claimId: cl.claimId, outcome: 'AGREED' });
    setNow(Date.now() + 3 * 3600_000);
    await expect(claimDonor(v2, c2.id, d.id)).rejects.toMatchObject({ code: 'DONOR_RESERVED' });
    expect((await getItem(K.lock(d.id)))?.state).toBe('CONFIRMED');
  });
});

describe('Scenario F/G: one-hour escalation', () => {
  it('F: escalates once after the deadline and notifies coordinators exactly once', async () => {
    const coord = await mkUser('COORDINATOR'); const vol = await mkUser('VOLUNTEER'); await setDuty([vol]);
    const c = await mkCase(vol);
    expect((await getCase(c.id))?.escalated).toBe(false); // someone is on duty, so no immediate escalation
    expect((await notifsFor(vol.id, `case:${c.id}:notify`)).length).toBe(1); // duty volunteer notified
    expect((await escalateCase(c.id, 'TIMEOUT')).escalated).toBe(false); // deadline not reached
    setNow(Date.now() + 61 * 60_000);
    const [a, b] = await Promise.all([escalateCase(c.id, 'TIMEOUT'), escalateCase(c.id, 'TIMEOUT')]);
    expect([a.escalated, b.escalated].every(Boolean)).toBe(true);
    await escalateCase(c.id, 'TIMEOUT');
    const row = await getCase(c.id);
    expect(row?.escalated).toBe(true); expect(row?.escalationReason).toBe('TIMEOUT');
    expect((await notifsFor(coord.id, `NOTIF#esc:${c.id}`.replace('NOTIF#', ''))).length).toBe(1);
    const esc = (await queryAll<any>({ pk: `CASE#${c.id}`, skBegins: 'ACT#' })).filter((x) => x.type === 'ESCALATED');
    expect(esc.length).toBe(1);
  });
  it('G: concurrent acceptance and escalation always leave a valid state', async () => {
    const vol = await mkUser('VOLUNTEER'); await setDuty([vol]);
    for (let i = 0; i < 5; i++) {
      const c = await mkCase(vol);
      setNow(Date.now() + 61 * 60_000);
      const rs = await Promise.allSettled([escalateCase(c.id, 'TIMEOUT'), accepted(vol, c.id)]);
      setNow(null);
      const row = await getCase(c.id);
      expect(row?.acceptedCount).toBe(1); expect(row?.status).toBe('ACTIVE'); // accepted never lost
      expect(typeof row?.escalated).toBe('boolean');
      expect(rs[1]!.status).toBe('fulfilled');
      // if escalation won, it did so while still unaccepted (reason TIMEOUT); if acceptance won, no escalation
      if (row?.escalated) expect(row.escalationReason).toBe('TIMEOUT');
    }
  });
  it('does not escalate cancelled cases', async () => {
    const coord = await mkUser('COORDINATOR');
    const c = await mkCase(coord); await cancelCase(coord, c.id, 'test');
    setNow(Date.now() + 61 * 60_000);
    expect((await escalateCase(c.id, 'TIMEOUT')).escalated).toBe(false);
  });
  it('escalates immediately when all notified volunteers decline or no volunteer is on duty', async () => {
    const vol = await mkUser('VOLUNTEER'); await setDuty([]);
    const c = await mkCase(vol); // nobody on duty in the test table for "now" slot → NO_VOLUNTEERS may already apply
    const row = await getCase(c.id);
    expect(row?.escalated).toBe(true); expect(row?.escalationReason).toBe('NO_VOLUNTEERS'); // immediate, no 60-min wait
  });
});

describe('Scenario I/J: fulfilment accounting', () => {
  it('I: verifying twice counts once', async () => {
    const coord = await mkUser('COORDINATOR'); const v = await mkUser('VOLUNTEER');
    const c = await mkCase(coord, { units: 2 }); await accepted(v, c.id);
    const d = await mkDonor(); const cl = await claimDonor(v, c.id, d.id);
    await recordOutcome(v, c.id, d.id, { claimId: cl.claimId, outcome: 'AGREED' });
    const rs = await Promise.allSettled([verifyDonation(coord, c.id, d.id, cl.claimId), verifyDonation(coord, c.id, d.id, cl.claimId)]);
    expect(ok(rs)).toBe(2);
    const row = await getCase(c.id);
    expect(row?.verifiedCount).toBe(1); expect(row?.confirmedCount).toBe(0);
    const history = await queryAll<any>({ pk: `DONOR#${d.id}`, skBegins: 'DON#' });
    expect(history.length).toBe(1);
    expect(await getItem(K.lock(d.id))).toBeUndefined();
  });
  it('J: partial confirmation, withdrawal, replacement and full verified completion; never exceeds units', async () => {
    const coord = await mkUser('COORDINATOR'); const v = await mkUser('VOLUNTEER');
    const c = await mkCase(coord, { units: 2 }); await accepted(v, c.id);
    const [d1, d2, d3, d4] = await Promise.all([mkDonor(), mkDonor(), mkDonor(), mkDonor()]);
    const agree = async (d: any) => { const cl = await claimDonor(v, c.id, d.id); await recordOutcome(v, c.id, d.id, { claimId: cl.claimId, outcome: 'AGREED' }); return cl.claimId; };
    const k1 = await agree(d1!); const k2 = await agree(d2!);
    const extra = await claimDonor(v, c.id, d3!.id);
    await expect(recordOutcome(v, c.id, d3!.id, { claimId: extra.claimId, outcome: 'AGREED' })).rejects.toMatchObject({ code: 'UNITS_COVERED' });
    expect((await getCase(c.id))?.confirmedCount).toBe(2);
    await releaseDonor(v, c.id, d2!.id, 'donor withdrew'); // withdrawal
    expect((await getCase(c.id))?.confirmedCount).toBe(1);
    const k4 = await agree(d4!); // replacement
    await verifyDonation(coord, c.id, d1!.id, k1);
    const last = await verifyDonation(coord, c.id, d4!.id, k4);
    expect(last.fulfilled).toBe(true);
    const row = await getCase(c.id);
    expect(row?.status).toBe('FULFILLED'); expect(row?.verifiedCount).toBe(2); expect(row?.confirmedCount).toBe(0);
    void k2;
  });
  it('fulfilled and cancelled cases cannot acquire new reservations', async () => {
    const coord = await mkUser('COORDINATOR'); const v = await mkUser('VOLUNTEER');
    const c = await mkCase(coord); await accepted(v, c.id); const d = await mkDonor();
    await cancelCase(coord, c.id, 'patient discharged');
    await expect(claimDonor(v, c.id, d.id)).rejects.toMatchObject({ code: 'CASE_CLOSED' });
  });
  it('cancellation releases existing locks', async () => {
    const coord = await mkUser('COORDINATOR'); const v = await mkUser('VOLUNTEER');
    const c = await mkCase(coord); await accepted(v, c.id); const d = await mkDonor();
    const cl = await claimDonor(v, c.id, d.id); await recordOutcome(v, c.id, d.id, { claimId: cl.claimId, outcome: 'AGREED' });
    await new Promise((r) => setTimeout(r, 1500)); // GSI propagation for LOCKCASE lookup
    await cancelCase(coord, c.id, 'cancelled'); await new Promise((r) => setTimeout(r, 1500));
    const { cleanupCase } = await import('../backend/src/services/cases'); await cleanupCase(c.id); // what reconciliation would do
    expect(await getItem(K.lock(d.id))).toBeUndefined();
  });
});

describe('Scenario K: private case information', () => {
  it('unauthorised volunteers cannot claim or view private details', async () => {
    const coord = await mkUser('COORDINATOR'); const stranger = await mkUser('VOLUNTEER'); const v = await mkUser('VOLUNTEER');
    const c = await mkCase(coord); const d = await mkDonor();
    const row = await getCase(c.id);
    expect(await canViewPrivate(stranger, row)).toBe(false);
    await expect(claimDonor(stranger, c.id, d.id)).rejects.toMatchObject({ code: 'NOT_RESPONDER' });
    await accepted(v, c.id);
    expect(await canViewPrivate(v, row)).toBe(true);
  });
  it('contact restrictions: opt-out, no consent, cooldown block claims', async () => {
    const coord = await mkUser('COORDINATOR'); const v = await mkUser('VOLUNTEER');
    const c = await mkCase(coord); await accepted(v, c.id);
    const optOut = await mkDonor({ consent: true }); const { updateItem } = await import('../backend/src/lib/db');
    await updateItem(K.donor(optOut.id), 'SET optOut = :t', undefined, { ':t': true });
    const noConsent = await mkDonor({ consent: false });
    await expect(claimDonor(v, c.id, optOut.id)).rejects.toMatchObject({ code: 'DONOR_NOT_CONTACTABLE' });
    await expect(claimDonor(v, c.id, noConsent.id)).rejects.toMatchObject({ code: 'DONOR_NOT_CONTACTABLE' });
    const d = await mkDonor(); const cl = await claimDonor(v, c.id, d.id);
    await recordOutcome(v, c.id, d.id, { claimId: cl.claimId, outcome: 'DECLINED' });
    await expect(claimDonor(v, c.id, d.id)).rejects.toMatchObject({ code: 'DONOR_NOT_CONTACTABLE' }); // declined cooldown
  });
});

describe('Volunteer assignment idempotency', () => {
  it('ignores repeated and concurrent assignments for PENDING/ACCEPTED responders, but allows re-assignment after DECLINED', async () => {
    const coord = await mkUser('COORDINATOR');
    const vol = await mkUser('VOLUNTEER');
    const c = await mkCase(coord);

    const race = await Promise.all([
      assignVolunteer(coord, c.id, vol.id),
      assignVolunteer(coord, c.id, vol.id),
      assignVolunteer(coord, c.id, vol.id),
    ]);
    expect(race.filter((r) => r.assigned).length).toBe(1);
    expect(race.filter((r) => (r as any).alreadyAssigned).length).toBe(2);

    const assignedActs = async () => (await queryAll<any>({ pk: `CASE#${c.id}`, skBegins: 'ACT#' })).filter((a) => a.type === 'ASSIGNED').length;
    expect(await assignedActs()).toBe(1);
    expect((await notifsFor(vol.id, `case:${c.id}:assign:${vol.id}`)).length).toBe(1);

    await declineCase(vol, c.id);
    await expect(assignVolunteer(coord, c.id, vol.id)).resolves.toEqual({ assigned: true });
    expect(await assignedActs()).toBe(2);
    const assignNotifs = await notifsFor(vol.id, `case:${c.id}:assign:${vol.id}`);
    expect(assignNotifs.length).toBe(2);
    expect(assignNotifs.some((n) => n.eventId === `case:${c.id}:assign:${vol.id}:v2` && n.read === false)).toBe(true);

    // Legacy responder record without assignSeq still reassigns cleanly with a fresh :v2 notification
    const legacy = await mkUser('VOLUNTEER');
    const { putItem } = await import('../backend/src/lib/db');
    await putItem({ ...K.resp(c.id, legacy.id), kind: 'RESPONDER', caseId: c.id, userId: legacy.id, userName: legacy.name, status: 'DECLINED', GSI1PK: `USER#${legacy.id}`, GSI1SK: `RESP#${c.id}` });
    await expect(assignVolunteer(coord, c.id, legacy.id)).resolves.toEqual({ assigned: true });
    expect((await notifsFor(legacy.id, `case:${c.id}:assign:${legacy.id}:v2`)).length).toBe(1);

    await acceptCase(vol, c.id);
    await expect(assignVolunteer(coord, c.id, vol.id)).resolves.toEqual({ assigned: false, alreadyAssigned: true });
    expect(await assignedActs()).toBe(3);
  });
});
