import { describe, it, expect } from 'vitest';
import { createCamp, listCamps, importCampCsv } from '../backend/src/services/camps';
import { createDonor } from '../backend/src/services/donors';
import { queryAll } from '../backend/src/lib/db';
import { mkUser, fakePhone } from './helpers';

describe('Scenario M: historical camp CSV import is idempotent', () => {
  it('importing the same camp CSV twice does not duplicate donors or donation history', async () => {
    const coord = await mkUser('COORDINATOR'); const camp = await createCamp(coord, { name: 'Synthetic Camp 2025', date: '2025-11-10', venue: 'Gymkhana', verifiedUnits: 3 } as any);
    const p1 = fakePhone(), p2 = fakePhone(), p3 = fakePhone();
    const csv = `name,phone,blood_group,donation_date,category,locality,consent\nAsha Test,${p1},O+,2025-11-10,STUDENT,Hostel 1,yes\nBilal Test,${p2},A+,2025-11-10,STUDENT,Hostel 2,no\nBad Row,${p3},ZZ,2025-11-10,STUDENT,Hostel 3,yes\n`;
    const preview = await importCampCsv(coord, camp.id, csv, true);
    expect(preview.dryRun).toBe(true); expect(preview.created).toBe(2); expect(preview.invalid.length).toBe(1);
    const a = await importCampCsv(coord, camp.id, csv, false);
    expect(a.created).toBe(2); expect(a.donationsRecorded).toBe(2); expect(a.invalid[0]).toMatchObject({ row: 4 });
    const b = await importCampCsv(coord, camp.id, csv, false);
    expect(b.created).toBe(0); expect(b.matched).toBe(2); expect(b.donationsRecorded).toBe(0); expect(b.donationsAlreadyRecorded).toBe(2);
    const camps = await listCamps(coord);
    expect(camps.find(c => c.id === camp.id)?.importedDonors).toBe(2);
    const { phoneHmac, normalizePhone } = await import('../backend/src/lib/phone');
    const maps = await queryAll<any>({ pk: `IDENT#${await phoneHmac(normalizePhone(p1))}` });
    expect(maps.length).toBe(1);
    const hist = await queryAll<any>({ pk: `DONOR#${maps[0].donorId}`, skBegins: 'DON#' }); expect(hist.length).toBe(1);
  });
  it('same phone with a different name is ambiguous: queued for review, never merged', async () => {
    const coord = await mkUser('COORDINATOR'); const camp = await createCamp(coord, { name: 'C2', date: '2025-12-01', venue: 'V' } as any);
    const p = fakePhone();
    await createDonor(coord, { name: 'Ravi Kumar', phone: p, bloodGroup: 'B+', category: 'STUDENT', consent: true, availability: 'AVAILABLE' } as any);
    const r = await importCampCsv(coord, camp.id, `name,phone,blood_group,donation_date\nSomeone Else,${p},B+,2025-12-01\n`, false);
    expect(r.ambiguous).toBe(1); expect(r.created).toBe(0); expect(r.donationsRecorded).toBe(0);
    await expect(createDonor(coord, { name: 'Another Person', phone: p, bloodGroup: 'B+', category: 'STUDENT' } as any)).rejects.toMatchObject({ code: 'AMBIGUOUS_IDENTITY' });
  });
  it('concurrent imports of the same new person create exactly one donor', async () => {
    const coord = await mkUser('COORDINATOR'); const camp = await createCamp(coord, { name: 'C3', date: '2025-12-02', venue: 'V' } as any);
    const p = fakePhone(); const csv = `name,phone,blood_group,donation_date\nParallel Pat,${p},AB+,2025-12-02\n`;
    await Promise.all([importCampCsv(coord, camp.id, csv, false), importCampCsv(coord, camp.id, csv, false)]);
    const { phoneHmac, normalizePhone } = await import('../backend/src/lib/phone');
    const maps = await queryAll<any>({ pk: `IDENT#${await phoneHmac(normalizePhone(p))}` }); expect(maps.length).toBe(1);
    const hist = await queryAll<any>({ pk: `DONOR#${maps[0].donorId}`, skBegins: 'DON#' }); expect(hist.length).toBe(1);
  });
});
