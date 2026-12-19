import { BLOOD_GROUPS, DONOR_CATEGORIES } from '../shared/src';
import { DAY, HOUR, MIN, iso, istDate, setNow } from '../backend/src/lib/clock';
import { doc, table } from '../backend/src/lib/db';
import type { Actor } from '../backend/src/services/common';
import { createBloodBank } from '../backend/src/services/camps';
import { createDonor } from '../backend/src/services/donors';
import { assignDuty } from '../backend/src/services/duty';
import { registerCase, acceptCase } from '../backend/src/services/cases';
import { claimDonor, recordOutcome, verifyDonation } from '../backend/src/services/reservations';
import * as W from '../backend/src/services/winter';

const banks = [
  ['Shaheed Nirmal Mahto Medical College Blood Centre', 'Dhanbad'],
  ['Asarfi Hospital Blood Centre', 'Baramuri'],
  ['Asian Dwarkadas Jalan Memorial Hospital Blood Centre', 'Bartand'],
];
const first = 'Aditi Arjun Nisha Kabir Riya Dev Meera Rahul Ishita Vivek Pooja Aman Neha Kunal Sneha Raj'.split(' ');
const last = ['Sinha', 'Kumar', 'Das', 'Singh', 'Gupta', 'Verma', 'Roy', 'Sharma'];
// Fictional survey groups. Quantities are requested, stocked and reserved respectively.
const surveys = [
  ['Udaan Circle', 'Hirapur', 42, 55, 'CRITICAL', 'BLANKET', 'NA', 60, 85, 30],
  ['Saathi Collective', 'Bartand', 30, 41, 'HIGH', 'SWEATER', 'KIDS', 35, 22, 15],
  ['Kiran Learning Group', 'Saraidhela', 25, 33, 'NORMAL', 'NOTEBOOK', 'NA', 66, 100, 66],
  ['Asha Circle', 'Bank More', 18, 20, 'HIGH', 'JACKET', 'L', 18, 12, 10],
  ['Pragati Network', 'Baramuri', 38, 46, 'CRITICAL', 'BLANKET', 'NA', 48, 0, 0],
  ['Muskaan Collective', 'Dhaiya', 28, 36, 'NORMAL', 'STATIONERY_KIT', 'NA', 36, 25, 0],
] as const;

export async function seedSandbox(admin: Actor, volunteer: Actor, assignees: [Actor, Actor, Actor, Actor]) {
  const endpoint = await doc.config.endpoint?.();
  if (endpoint?.hostname !== '127.0.0.1' || ![18544,18545,18546].includes(endpoint.port ?? 0)
      || table() !== 'SahayogLocal' || process.env.DEMO_MODE !== 'true') {
    throw Error('Seed requires an in-memory sandbox');
  }
  const today = Date.now();
  const day = (offset: number) => istDate(today + offset * DAY);
  let seq = 2000;
  const phone = () => '+91000000' + seq++;
  for (const [name, area] of banks) {
    await createBloodBank(admin, {name, area, phone:phone(), notes:'Demo contact only. No live availability.'});
  }

  try {
    let i = 0;
    for (const [g,bloodGroup] of BLOOD_GROUPS.entries()) {
      const count = [12,6,14,5,7,4,11,5][g];
      for (let j=0; j<count; j++,i++) {
        const away = j===count-1;
        const history = j===0;
        setNow(history ? today-100*DAY : today-(i%28)*DAY);
        const donor = await createDonor(admin, {
          name:first[i%16]+' '+last[(i+Math.floor(i/16))%8], phone:phone(), bloodGroup,
          category:DONOR_CATEGORIES[i%6], locality:surveys[(i+g)%6][1], city:'Dhanbad',
          availability:away ? 'AWAY' : j===3 ? 'UNKNOWN' : 'AVAILABLE',
          departureDate:away ? day(-2) : undefined, expectedReturnDate:away ? day(7+g) : undefined,
          consent:j!==4, source:'Synthetic sandbox',
        });
        if (!history) continue;
        const date = day(-69+g*9);
        const t = Date.parse(date+'T04:30:00Z');
        setNow(t);
        await assignDuty(admin,{date,period:'MORNING',userId:volunteer.id,backup:false});
        const c = await registerCase(volunteer,{bloodGroup,units:1,hospital:'Demo Hospital',
          hospitalArea:surveys[g%6][1],urgency:g%2 ? 'HIGH' : 'NORMAL',
          requiredBy:iso(t+5*HOUR),attendantPhone:phone(),component:'WHOLE_BLOOD'});
        setNow(t+(3+g)*MIN);
        await acceptCase(volunteer,c.id);
        const claim = await claimDonor(volunteer,c.id,donor.id);
        await recordOutcome(volunteer,c.id,donor.id,{claimId:claim.claimId,outcome:'AGREED'});
        setNow(t+2*HOUR);
        await verifyDonation(admin,c.id,donor.id,claim.claimId);
      }
    }

    for (const [index, row] of surveys.entries()) {
      const [name,locality,families,children,urgency,category,size,quantity,stock,reserved] = row;
      setNow(today-(12-index)*DAY);
      const {id:communityId} = await W.createCommunity(admin,{name,locality,families,children,
        lastSurveyDate:istDate(),observations:'Fictional survey for local training.'});
      const req = await W.registerRequirement(volunteer,{communityId,urgency,
        requiredBy:day(index===2 ? -3 : index+2),items:[{category,size,quantity}]});
      const item = {category,size,condition:'GOOD'} as const;
      if (stock) await W.addStock(admin,{...item,quantity:stock,reason:'Demo collection drive'});
      if (index===5) continue; // Pending review
      await W.approveRequirement(admin,communityId,req.id);
      if (!reserved) continue;
      const assignee = assignees[index]!;
      const {taskId} = await W.reserveStock(admin,{...item,communityId,requirementId:req.id,
        lineId:req.id+'#0',quantity:reserved,assigneeId:assignee.id});
      if (index===0) continue;
      await W.acceptTask(assignee,taskId);
      await W.recordDistribution(assignee,taskId,index===1 ? 5 : reserved);
      if (index===1) continue;
      await W.completeTask(assignee,taskId);
      if (index===2) await W.verifyTask(admin,taskId);
    }
  } finally {
    setNow(null);
  }
}
