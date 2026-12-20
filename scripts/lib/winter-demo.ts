import { DAY, istDate, istPeriod } from '../../backend/src/lib/clock';
import { createBloodBank, createCamp, importCampCsv } from '../../backend/src/services/camps';
import { assignDuty } from '../../backend/src/services/duty';
import type { Actor } from '../../backend/src/services/common';
import * as W from '../../backend/src/services/winter';
import { BLOOD_GROUPS, CSV_COLUMNS } from '../../shared/src';

export const banks = [
  ['Jalan Blood Centre', 'Bartand'],
  ['Asarfi Hospital Blood Centre', 'Baramuri'],
  ['PMCH / SNMMCH Blood Centre', 'Saraidhela'],
  ['SJAS Blood Centre', 'Dhanbad'],
] as const;
export const campName = 'Mega Blood Donation Camps';
const donors = [
  'Aditi Basu',
  'Aditya Dubey',
  'Rashmi Sinha',
  'Irfan Ansari',
  'Nandini Das',
  'Shreya Ghosh',
  'Tushar Mishra',
  'Deepak Roy',
  'Tanvi Joshi',
  'Ankit Jha',
  'Sana Khan',
  'Vikram Saha',
  'Mitali Sen',
  'Abhay Verma',
  'Ritika Gupta',
  'Nikhil Rao',
];

export async function populateDemo(members: Map<string, Actor>) {
  const admin = members.get('admin')!;
  const volunteer = members.get('vol1')!;
  const assignees = ['vol4', 'vol1', 'vol3', 'vol5'].map((k) => members.get(k)!);
  const today = Date.now();
  const day = (offset: number) => istDate(today + offset * DAY);
  for (const [i, [name, area]] of banks.entries()) {
    await createBloodBank(admin, {
      name,
      area,
      phone: '+91000000800' + i,
      notes: 'Demo listing only. No live availability or contact.',
    });
  }
  const date = day(-14);
  const camp = await createCamp(admin, {
    name: campName,
    date,
    venue: 'IIT (ISM) Dhanbad, Student Activity Centre',
    bloodBank: banks[0][0],
    verifiedUnits: donors.length,
  });
  const csv = [
    CSV_COLUMNS.join(','),
    ...donors.map((name, i) =>
      [
        name,
        '+91000000' + (8100 + i),
        BLOOD_GROUPS[i % 8],
        date,
        ['STUDENT', 'STAFF', 'LOCAL', 'ALUMNI'][i % 4],
        surveys[i % surveys.length]![1],
        i % 5 ? 'yes' : 'no',
      ].join(','),
    ),
  ].join('\n');
  const summary = await importCampCsv(admin, camp.id, csv, false);
  if (summary.donationsRecorded !== donors.length || summary.created !== donors.length)
    throw Error('Review demo camp before continuing');
  for (const [i, key] of ['vol1', 'vol2', 'vol3'].entries()) {
    await assignDuty(admin, {
      date: day(0),
      period: istPeriod(today),
      userId: members.get(key)!.id,
      backup: i === 2,
    });
    await assignDuty(admin, {
      date: day(1),
      period: i === 0 ? 'MORNING' : i === 1 ? 'EVENING' : 'NIGHT',
      userId: members.get(key)!.id,
      backup: false,
    });
  }
  for (const [index, row] of surveys.entries()) {
    const [name, locality, families, children, urgency, category, size, quantity, stock, reserved] = row;

    const { id: communityId } = await W.createCommunity(admin, {
      name,
      locality,
      families,
      children,
      lastSurveyDate: day(index - 12),
      observations: 'Synthetic winter survey.',
    });
    const req = await W.registerRequirement(volunteer, {
      communityId,
      urgency,
      requiredBy: day(index + 2),
      items: [{ category, size, quantity }],
    });
    const item = { category, size, condition: 'GOOD' } as const;
    if (stock) await W.addStock(admin, { ...item, quantity: stock, reason: 'Demo collection drive' });
    if (index === 5) continue; // Pending review
    await W.approveRequirement(admin, communityId, req.id);
    if (!reserved) continue;
    const assignee = assignees[index]!;
    const { taskId } = await W.reserveStock(admin, {
      ...item,
      communityId,
      requirementId: req.id,
      lineId: req.id + '#0',
      quantity: reserved,
      assigneeId: assignee.id,
    });
    if (index === 0) continue;
    await W.acceptTask(assignee, taskId);
    await W.recordDistribution(assignee, taskId, index === 1 ? 5 : reserved);
    if (index === 1) continue;
    await W.completeTask(assignee, taskId);
    if (index === 2) await W.verifyTask(admin, taskId);
  }
}

// Fictional survey groups. Quantities are requested, stocked and reserved respectively.
export const surveys = [
  ['Udaan Circle', 'Hirapur', 42, 55, 'CRITICAL', 'BLANKET', 'NA', 60, 85, 30],
  ['Saathi Collective', 'Bartand', 30, 41, 'HIGH', 'SWEATER', 'KIDS', 35, 22, 15],
  ['Kiran Learning Group', 'Saraidhela', 25, 33, 'NORMAL', 'NOTEBOOK', 'NA', 66, 100, 66],
  ['Asha Circle', 'Bank More', 18, 20, 'HIGH', 'JACKET', 'L', 18, 12, 10],
  ['Pragati Network', 'Baramuri', 38, 46, 'CRITICAL', 'BLANKET', 'NA', 48, 0, 0],
  ['Muskaan Collective', 'Dhaiya', 28, 36, 'NORMAL', 'STATIONERY_KIT', 'NA', 36, 25, 0],
] as const;
