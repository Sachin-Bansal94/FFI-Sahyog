import { putItem, updateItem, getItem, queryAll, deleteItem } from '../backend/src/lib/db';
import { K } from '../backend/src/lib/keys';
import { newId } from '../backend/src/lib/ids';
import { iso, now, istDate, istPeriod } from '../backend/src/lib/clock';
import { createDonorRecord } from '../backend/src/services/donors';
import { registerCase, acceptCase } from '../backend/src/services/cases';
import { setEffects, type Actor } from '../backend/src/services/common';

export const schedules: { caseId: string; at: number }[] = [];
export const toggled: { email: string; enabled: boolean }[] = [];
setEffects({
  createSchedule: async (caseId, at) => { schedules.push({ caseId, at }); },
  cognitoCreate: async () => newId(),
  cognitoSetEnabled: async (email, enabled) => { toggled.push({ email, enabled }); },
  invokeMailer: async () => undefined,
});

export async function mkUser(role: Actor['role'], modules: Actor['modules'] = ['BLOODLINE'], name?: string, countAdmin = false): Promise<Actor> {
  const id = newId(); const nm = name ?? `${role.toLowerCase()}-${id.slice(-4)}`;
  await putItem({ ...K.user(id), kind: 'USER', id, email: `${id}@example.invalid`, name: nm, role, modules, status: 'ACTIVE', version: 1, createdAt: iso(), GSI1PK: `ROLE#${role}`, GSI1SK: nm.toLowerCase() });
  if (role === 'ADMIN' && countAdmin) await updateItem(K.adminCount, 'ADD activeAdmins :one', undefined, { ':one': 1 });
  return { id, email: `${id}@example.invalid`, name: nm, role, modules, status: 'ACTIVE' };
}
let phoneSeq = Math.floor(Math.random() * 1e6);
/** Synthetic, non-contactable numbers (+91 0000x xxxxx style is invalid; we use reserved fake range) */
export const fakePhone = () => `+9100${String(100000 + (phoneSeq++ % 899999))}`;
export async function mkDonor(over: Record<string, any> = {}) {
  const d = await createDonorRecord({ id: 'test' }, { name: over.name ?? `Donor ${newId().slice(-5)}`, phone: fakePhone(), bloodGroup: over.bloodGroup ?? 'O+', category: 'STUDENT', locality: over.locality ?? 'Hirapur', availability: 'AVAILABLE', consent: true, ...over }, { registryStatus: over.registryStatus ?? 'PERMANENT' });
  return d as any;
}
export async function mkCase(actor: Actor, over: Record<string, any> = {}) {
  return registerCase(actor, { bloodGroup: 'O+', units: 1, hospital: 'Test Hospital', hospitalArea: 'Hirapur', urgency: 'HIGH', requiredBy: new Date(Date.now() + 6 * 3600_000).toISOString(), attendantPhone: fakePhone(), component: 'WHOLE_BLOOD', ...over } as any);
}
export async function accepted(actor: Actor, caseId: string) {
  await putItem({ ...K.resp(caseId, actor.id), kind: 'RESPONDER', caseId, userId: actor.id, userName: actor.name, status: 'PENDING', notifiedAt: iso() }).catch(() => undefined);
  return acceptCase(actor, caseId);
}
export const getCase = (id: string) => getItem(K.case(id));
export const notifsFor = async (uid: string, eventPrefix: string) => (await queryAll<any>({ pk: `USER#${uid}`, skBegins: `NOTIF#${eventPrefix}` }));
export { now };

/** Make exactly these volunteers the on-duty team for the current IST period (clears leftovers from earlier runs). */
export async function setDuty(users: Actor[]) {
  const date = istDate(), period = istPeriod();
  for (const r of await queryAll<any>({ pk: `DUTY#${date}` })) await deleteItem({ PK: r.PK, SK: r.SK });
  for (const u of users) await putItem({ ...K.duty(date, period, u.id), kind: 'DUTY', date, period, userId: u.id, userName: u.name, backup: false, createdAt: iso() });
}
