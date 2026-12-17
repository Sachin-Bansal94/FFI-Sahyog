let override: number | null = null;
export const now = () => override ?? Date.now();
export const setNow = (t: number | null) => { override = t; };
export const iso = (t = now()) => new Date(t).toISOString();
export const MIN = 60_000, HOUR = 3_600_000, DAY = 86_400_000;
/** Asia/Kolkata calendar date (yyyy-mm-dd) for operational scheduling. */
export const istDate = (t = now()) => new Date(t + 330 * MIN).toISOString().slice(0, 10);
/** Duty periods in IST: MORNING 06-14, EVENING 14-22, NIGHT 22-06 */
export const istPeriod = (t = now()) => { const h = new Date(t + 330 * MIN).getUTCHours(); return h >= 6 && h < 14 ? 'MORNING' : h >= 14 && h < 22 ? 'EVENING' : 'NIGHT'; };
