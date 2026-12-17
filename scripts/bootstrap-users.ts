/**
 * Creates SYNTHETIC demo accounts (admin, coordinators, volunteers) with TOTP MFA enrolled.
 * Passwords and TOTP secrets are written ONLY to the gitignored .demo-secrets.json.
 * Ownership transfer to the official FFI mailbox: see docs/DEPLOYMENT.md (create a named admin for FFI, then deactivate the demo admin).
 */
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { CognitoIdentityProviderClient, AdminCreateUserCommand, AdminSetUserPasswordCommand, AdminInitiateAuthCommand, AssociateSoftwareTokenCommand, VerifySoftwareTokenCommand, RespondToAuthChallengeCommand, AdminGetUserCommand } from '@aws-sdk/client-cognito-identity-provider';
import { ENV, SECRETS_FILE, loadSecrets } from './env';
import { totp } from './lib/totp';
import { putItem, getItem, transact, tPut, tUpdate } from '../backend/src/lib/db';
import { K } from '../backend/src/lib/keys';
import { iso } from '../backend/src/lib/clock';

const cog = new CognitoIdentityProviderClient({ region: ENV.region });
const USERS = [
  { key: 'admin', email: 'demo.admin@sahayog-demo.example', name: 'Demo Admin', role: 'ADMIN', modules: ['BLOODLINE', 'WINTER'] },
  { key: 'coordBlood', email: 'demo.coord.bloodline@sahayog-demo.example', name: 'Meera Coordinator', role: 'COORDINATOR', modules: ['BLOODLINE'] },
  { key: 'coordWinter', email: 'demo.coord.winter@sahayog-demo.example', name: 'Kabir Coordinator', role: 'COORDINATOR', modules: ['WINTER'] },
  { key: 'vol1', email: 'demo.volunteer1@sahayog-demo.example', name: 'Aarav Volunteer', role: 'VOLUNTEER', modules: ['BLOODLINE', 'WINTER'] },
  { key: 'vol2', email: 'demo.volunteer2@sahayog-demo.example', name: 'Diya Volunteer', role: 'VOLUNTEER', modules: ['BLOODLINE'] },
  { key: 'vol3', email: 'demo.volunteer3@sahayog-demo.example', name: 'Ishaan Volunteer', role: 'VOLUNTEER', modules: ['BLOODLINE', 'WINTER'] },
] as const;

const pw = () => 'Sy1!' + randomBytes(12).toString('base64url') + 'aZ9#';
async function enrollTotp(email: string, password: string) {
  const a = await cog.send(new AdminInitiateAuthCommand({ UserPoolId: ENV.userPoolId, ClientId: ENV.clientId, AuthFlow: 'ADMIN_USER_PASSWORD_AUTH', AuthParameters: { USERNAME: email, PASSWORD: password } }));
  if (a.ChallengeName !== 'MFA_SETUP') throw new Error('Unexpected challenge ' + a.ChallengeName);
  const assoc = await cog.send(new AssociateSoftwareTokenCommand({ Session: a.Session }));
  const secret = assoc.SecretCode!;
  const ver = await cog.send(new VerifySoftwareTokenCommand({ Session: assoc.Session, UserCode: totp(secret), FriendlyDeviceName: 'demo' }));
  if (ver.Status !== 'SUCCESS') throw new Error('TOTP verification failed');
  await cog.send(new RespondToAuthChallengeCommand({ ClientId: ENV.clientId, ChallengeName: 'MFA_SETUP', Session: ver.Session, ChallengeResponses: { USERNAME: email } }));
  return secret;
}

const secrets = loadSecrets(); let adminCounted = false;
for (const u of USERS) {
  if (secrets[u.key]?.sub) { console.log('exists', u.key); continue; }
  const password = pw();
  const created = await cog.send(new AdminCreateUserCommand({ UserPoolId: ENV.userPoolId, Username: u.email, MessageAction: 'SUPPRESS', UserAttributes: [{ Name: 'email', Value: u.email }, { Name: 'email_verified', Value: 'true' }, { Name: 'name', Value: u.name }] }));
  const sub = created.User!.Attributes!.find((x) => x.Name === 'sub')!.Value!;
  await cog.send(new AdminSetUserPasswordCommand({ UserPoolId: ENV.userPoolId, Username: u.email, Password: password, Permanent: true }));
  const totpSecret = await enrollTotp(u.email, password);
  const item = { ...K.user(sub), kind: 'USER', id: sub, email: u.email, name: u.name, role: u.role, modules: u.modules, status: 'ACTIVE', version: 1, createdAt: iso(), createdBy: 'bootstrap', GSI1PK: `ROLE#${u.role}`, GSI1SK: u.name.toLowerCase() };
  const ops = [tPut(item, 'attribute_not_exists(PK)')]; if (u.role === 'ADMIN') ops.push(tUpdate(K.adminCount, 'ADD activeAdmins :one', undefined, undefined, { ':one': 1 }));
  const r = await transact(ops); if (!r.ok) console.warn('profile already existed for', u.key);
  secrets[u.key] = { email: u.email, password, totpSecret, sub, role: u.role, otpauth: `otpauth://totp/FFI%20Sahayog:${u.email}?secret=${totpSecret}&issuer=FFI%20Sahayog` };
  writeFileSync(SECRETS_FILE, JSON.stringify(secrets, null, 2)); console.log('created', u.key, u.role); void adminCounted; void putItem; void getItem; void AdminGetUserCommand;
}
console.log('Done. Secrets stored in .demo-secrets.json (gitignored).');
