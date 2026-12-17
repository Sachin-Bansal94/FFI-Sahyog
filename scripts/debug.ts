import { loadSecrets } from './env';
import { queryAll } from '../backend/src/lib/db';
import { createDonor } from '../backend/src/services/donors';
const s = loadSecrets();
const cb: any = { id: s.coordBlood.sub, email: s.coordBlood.email, name: 'Meera Coordinator', role: 'COORDINATOR', modules: ['BLOODLINE'], status: 'ACTIVE' };
for (const g of ['O+', 'B+']) console.log(g, (await queryAll<any>({ index: 'GSI1', pk: `BG#${g}` })).length);
console.log('camps', (await queryAll<any>({ index: 'GSI1', pk: 'CAMPS' })).length);
