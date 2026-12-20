import { loadSecrets } from './env';
import { USERS, checkFixture } from './lib/fixtures';
import { banks, campName, populateDemo, surveys } from './lib/winter-demo';
import { getItem, putItem, updateItem, table } from '../backend/src/lib/db';
import { getActor, type Actor } from '../backend/src/services/common';
import { updateUser } from '../backend/src/services/users';
import { resolveIdentity } from '../backend/src/services/donors';
import { listBloodBanks, listCamps } from '../backend/src/services/camps';
import { listCommunities, listInventory, listRequirements, listTasks } from '../backend/src/services/winter';

const marker = { PK: 'ORG', SK: 'SYNTHETIC#WINTER-HACKS-2026' };
if (
  table() !== 'Sahayog' ||
  process.env.DEMO_MODE !== 'true' ||
  process.env.VITEST ||
  process.env.SAHAYOG_LOCAL ||
  process.env.HMAC_KEY
)
  throw Error('Unexpected environment');
const secrets = loadSecrets();
const members = new Map<string, Actor>();
const previous: Record<string, string> = {
  coordBlood: 'Meera Coordinator',
  coordWinter: 'Kabir Coordinator',
  vol1: 'Aarav Volunteer',
  vol2: 'Diya Volunteer',
  vol3: 'Ishaan Volunteer',
};
const mode = process.argv[2];
for (const u of USERS) {
  const fixture = secrets[u.key];
  if (!fixture && mode === '--check' && ['coordBoth', 'coordBlood2', 'vol4', 'vol5'].includes(u.key))
    continue;
  checkFixture(u.key, fixture);
  const actor = await getActor(fixture.sub);
  if (
    actor.email !== u.email ||
    actor.role !== u.role ||
    actor.modules.join() !== u.modules.join() ||
    (actor.name !== u.name && actor.name !== previous[u.key])
  )
    throw Error('Demo identity mismatch');
  members.set(u.key, actor);
}
const admin = members.get('admin')!;
const [directory, camps, communities, inventory, requirements, tasks, state] = await Promise.all([
  listBloodBanks(admin),
  listCamps(admin),
  listCommunities(admin),
  listInventory(admin),
  listRequirements(admin),
  listTasks(admin),
  getItem(marker),
]);
const matchingBanks = directory.filter((b) => banks.some(([name]) => b.name === name));
const matchingCamps = camps.filter((c) => c.name === campName);
const matchingGroups = communities.filter((c) => surveys.some(([name]) => c.name === name));
console.log({
  profiles: members.size,
  banks: matchingBanks.length,
  campUnits: matchingCamps.map((c) => c.verifiedUnits),
  campImports: matchingCamps.map((c) => c.importedDonors),
  groups: matchingGroups.length,
  inventory: inventory.length,
  requirements: requirements.length,
  tasks: tasks.length,
  status: state?.state,
});
if (mode === '--verify') {
  if (
    state?.state !== 'COMPLETE' ||
    USERS.some((u) => members.get(u.key)?.name !== u.name) ||
    matchingBanks.length !== banks.length ||
    matchingGroups.length !== surveys.length ||
    matchingCamps.length !== 1 ||
    matchingCamps[0]?.importedDonors !== 16
  )
    throw Error('Incomplete demo');
} else {
  if (state || matchingBanks.length || matchingCamps.length || matchingGroups.length)
    throw Error('Existing or partial demo. Review manually.');
  for (let i = 0; i < 16; i++) {
    if ((await resolveIdentity('+91000000' + (8100 + i), 'Synthetic check')).kind !== 'NONE')
      throw Error('Demo phone collision');
  }
  if (mode === '--apply') {
    await putItem(
      { ...marker, state: 'STARTED', synthetic: true, at: new Date().toISOString() },
      { expr: 'attribute_not_exists(PK)' },
    );
    for (const u of USERS) {
      const actor = members.get(u.key)!;
      if (actor.name !== u.name) {
        await updateUser(admin, actor.id, { name: u.name });
        actor.name = u.name;
      }
    }
    await populateDemo(members);
    await updateItem(marker, 'SET #state = :done', { '#state': 'state' }, { ':done': 'COMPLETE' });
    console.log('Synthetic demo added');
  } else console.log('Read-only preflight passed');
}
