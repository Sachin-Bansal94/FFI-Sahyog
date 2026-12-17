import { query, getItem, updateItem, queryAll } from '../lib/db';
import { K } from '../lib/keys';
import { now, istDate } from '../lib/clock';
import { padTs } from '../lib/keys';
import { escalateCase, finishEscalationNotifications, cleanupCase, notifyDutyVolunteers } from '../services/cases';
import { effects } from '../services/common';
import { log } from '../lib/log';

/**
 * Every 5 minutes: recovers from missed/failed schedules and partial operations.
 *  - ESCWATCH: overdue AWAITING cases are escalated (idempotent); stale watch entries are cleared; missing schedules re-created; missing notifications redone.
 *  - ESCNOTIFY: escalation notifications not finished are completed.
 *  - CLEANUP: locks of finished cases are released.
 *  - Outbox: due emails are handed to the mailer.
 */
export const handler = async () => {
  const t = now(); const stats = { escalated: 0, cleared: 0, notified: 0, cleaned: 0, rescheduled: 0 };
  const watch = (await query<any>({ index: 'GSI2', pk: 'ESCWATCH', limit: 200 })).items;
  for (const w of watch) {
    const c = await getItem(K.case(w.id));
    if (!c) continue;
    if (c.status !== 'AWAITING_RESPONSE' || c.acceptedCount > 0 || c.escalated) { await updateItem(K.case(c.id), 'REMOVE GSI2PK, GSI2SK', undefined, { ':w': 'ESCWATCH' }, 'GSI2PK = :w').catch(() => undefined); stats.cleared++; continue; }
    if (!c.notifiedAt && t - Date.parse(c.createdAt) > 60_000) { await notifyDutyVolunteers(c.id); stats.notified++; }
    if (c.deadlineAt <= t) { const r = await escalateCase(c.id, 'TIMEOUT'); if (r.escalated) stats.escalated++; }
    else if (!c.scheduleCreatedAt && c.deadlineAt > t + 30_000) { try { await effects.createSchedule(c.id, c.deadlineAt); await updateItem(K.case(c.id), 'SET scheduleCreatedAt = :t', undefined, { ':t': new Date().toISOString() }); stats.rescheduled++; } catch (e) { log.error('reschedule failed', { caseId: c.id }); } }
  }
  for (const n of (await query<any>({ index: 'GSI2', pk: 'ESCNOTIFY', limit: 100 })).items) { await finishEscalationNotifications(n.id); stats.notified++; }
  for (const c of (await query<any>({ index: 'GSI2', pk: 'CLEANUP', limit: 100 })).items) { await cleanupCase(c.id); stats.cleaned++; }
  const due = (await query<any>({ index: 'GSI1', pk: 'OBX#PENDING', skLte: padTs(t) + '~', limit: 1 })).items;
  if (due.length) await effects.invokeMailer();
  log.info('reconcile done', stats); void istDate; void queryAll;
  return stats;
};
