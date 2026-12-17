import { getItem } from '../lib/db';
import { K } from '../lib/keys';
export interface OrgSettings { escalationMinutes: number; demoEscalationMinutes: number; leaseMinutes: number; donationIntervalDays: number; declinedCooldownDays: number; noAnswerCooldownHours: number; screeningDeferralDays: number }
export const DEFAULT_SETTINGS: OrgSettings = { escalationMinutes: 60, demoEscalationMinutes: 2, leaseMinutes: 15, donationIntervalDays: 90, declinedCooldownDays: 30, noAnswerCooldownHours: 4, screeningDeferralDays: 30 };
export async function getSettings(): Promise<OrgSettings> {
  const s = await getItem(K.settings, false);
  return { ...DEFAULT_SETTINGS, ...(s?.values ?? {}) };
}
