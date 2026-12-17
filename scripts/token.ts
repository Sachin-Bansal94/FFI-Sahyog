import { CognitoIdentityProviderClient, AdminInitiateAuthCommand, RespondToAuthChallengeCommand } from '@aws-sdk/client-cognito-identity-provider';
import { ENV, loadSecrets } from './env';
import { totp } from './lib/totp';
/** Returns an ID token for a synthetic demo account (used by smoke tests / e2e). Usage: tsx scripts/token.ts <key> */
export async function getToken(key: string): Promise<string> {
  const s = loadSecrets()[key]; if (!s) throw new Error('unknown demo account ' + key);
  const cog = new CognitoIdentityProviderClient({ region: ENV.region });
  const a = await cog.send(new AdminInitiateAuthCommand({ UserPoolId: ENV.userPoolId, ClientId: ENV.clientId, AuthFlow: 'ADMIN_USER_PASSWORD_AUTH', AuthParameters: { USERNAME: s.email, PASSWORD: s.password } }));
  if (a.ChallengeName !== 'SOFTWARE_TOKEN_MFA') throw new Error('Unexpected challenge ' + a.ChallengeName);
  const r = await cog.send(new RespondToAuthChallengeCommand({ ClientId: ENV.clientId, ChallengeName: 'SOFTWARE_TOKEN_MFA', Session: a.Session, ChallengeResponses: { USERNAME: s.email, SOFTWARE_TOKEN_MFA_CODE: totp(s.totpSecret) } }));
  return r.AuthenticationResult!.IdToken!;
}
