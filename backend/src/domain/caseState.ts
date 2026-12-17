import type { CaseStatus } from '@sahayog/shared';
export const ACTIVE_STATUSES: CaseStatus[] = ['AWAITING_RESPONSE', 'ACTIVE'];
export const TERMINAL_STATUSES: CaseStatus[] = ['FULFILLED', 'CLOSED', 'CANCELLED'];
const T: Record<CaseStatus, CaseStatus[]> = {
  AWAITING_RESPONSE: ['ACTIVE', 'FULFILLED', 'CLOSED', 'CANCELLED'],
  ACTIVE: ['FULFILLED', 'CLOSED', 'CANCELLED'],
  FULFILLED: [], CLOSED: [], CANCELLED: [],
};
export const canTransition = (from: CaseStatus, to: CaseStatus) => T[from].includes(to);
export const isActive = (s: CaseStatus) => ACTIVE_STATUSES.includes(s);
