import { createHmac } from 'node:crypto';
import { GetSecretValueCommand, SecretsManagerClient } from '@aws-sdk/client-secrets-manager';
import { badRequest } from './errors';

/** Normalize to E.164. Defaults to India (+91) for 10-digit numbers. */
export function normalizePhone(raw: string): string {
  const digits = raw.replace(/[^\d+]/g, '');
  let d = digits.startsWith('+') ? digits.slice(1) : digits.replace(/^0+/, '');
  if (!digits.startsWith('+')) { if (d.length === 10) d = '91' + d; }
  if (!/^\d{8,15}$/.test(d)) throw badRequest('Invalid phone number');
  return '+' + d;
}
export const phoneLast4 = (e164: string) => e164.slice(-4);
export const maskPhone = (e164: string) => e164.slice(0, 3) + ' ••••• ' + e164.slice(-4);

let keyCache: string | undefined;
export async function hmacKey(): Promise<string> {
  if (process.env.HMAC_KEY) return process.env.HMAC_KEY;
  if (keyCache) return keyCache;
  const out = await new SecretsManagerClient({ region: process.env.REGION }).send(new GetSecretValueCommand({ SecretId: process.env.HMAC_SECRET_ARN }));
  keyCache = out.SecretString!;
  return keyCache;
}
export async function phoneHmac(e164: string): Promise<string> {
  return createHmac('sha256', await hmacKey()).update(e164).digest('hex');
}
export const normName = (n: string) => n.toLowerCase().replace(/[^a-z0-9]/g, '');
