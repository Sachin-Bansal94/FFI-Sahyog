import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { query, getItem, updateItem } from '../lib/db';
import { K, padTs } from '../lib/keys';
import { now, iso } from '../lib/clock';
import { log } from '../lib/log';

const ses = new SESv2Client({ region: process.env.REGION });
const MAX_ATTEMPTS = 5;
/**
 * Drains due outbox entries. Email is a secondary channel (in-app notification is authoritative).
 * At-least-once: an email can in rare crash windows be sent twice; exactly-once is not guaranteed by SES.
 * Failures stay visible (status FAILED) and are retried with backoff.
 */
export const handler = async () => {
  const t = now(); const sender = process.env.SES_FROM;
  const due = (await query<any>({ index: 'GSI1', pk: 'OBX#PENDING', skLte: padTs(t) + '~', limit: 50 })).items;
  let sent = 0, failed = 0, skipped = 0;
  for (const o of due) {
    const key = { PK: o.PK, SK: o.SK };
    const item = await getItem(key); if (!item || item.status !== 'PENDING') continue;
    const user = await getItem(K.user(item.userId));
    if (!sender || !user?.email) { await updateItem(key, 'SET #s = :s, GSI1PK = :g', { '#s': 'status' }, { ':s': 'SKIPPED', ':g': 'OBX#SKIPPED' }); skipped++; continue; }
    try {
      await ses.send(new SendEmailCommand({ FromEmailAddress: sender, Destination: { ToAddresses: [user.email] }, Content: { Simple: { Subject: { Data: `[FFI Sahayog] ${item.subject}` }, Body: { Text: { Data: `${item.text}\n\nOpen FFI Sahayog to respond. This message contains no patient or contact details.\n(Synthetic demonstration deployment)` } } } } }));
      await updateItem(key, 'SET #s = :s, sentAt = :t, GSI1PK = :g', { '#s': 'status' }, { ':s': 'SENT', ':t': iso(), ':g': 'OBX#SENT' }); sent++;
    } catch (e: any) {
      const attempts = (item.attempts ?? 0) + 1; failed++;
      const dead = attempts >= MAX_ATTEMPTS;
      await updateItem(key, 'SET attempts = :a, lastError = :e, GSI1PK = :g, GSI1SK = :s, #st = :st', { '#st': 'status' }, { ':a': attempts, ':e': String(e?.name ?? 'Error'), ':g': dead ? 'OBX#FAILED' : 'OBX#PENDING', ':s': padTs(t + 2 ** attempts * 60_000) + item.userId, ':st': dead ? 'FAILED' : 'PENDING' });
      log.warn('email send failed', { attempts, err: e?.name });
    }
  }
  log.info('mailer run', { sent, failed, skipped }); return { sent, failed, skipped };
};
