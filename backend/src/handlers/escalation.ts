import { escalateCase } from '../services/cases';
import { log } from '../lib/log';
/** Invoked by EventBridge Scheduler at the case deadline. Rechecks authoritative state; idempotent. */
export const handler = async (event: { caseId?: string }) => {
  if (!event.caseId) { log.warn('escalation invoked without caseId'); return { ok: false }; }
  const r = await escalateCase(event.caseId, 'TIMEOUT');
  log.info('escalation check', { caseId: event.caseId, ...r });
  return r;
};
