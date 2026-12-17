export interface AllocReq { requirementId: string; communityId: string; communityName: string; urgency: 'CRITICAL' | 'HIGH' | 'NORMAL'; outstanding: number; previouslyDistributed: number; approvedPriority?: number; requiredBy: string }
export interface AllocLine { requirementId: string; communityId: string; communityName: string; recommended: number; unmet: number; reason: string }
const W = { CRITICAL: 3, HIGH: 2, NORMAL: 1 } as const;

/**
 * Priority-weighted proportional allocation (deterministic).
 * weight = urgencyWeight * (1 + coordinatorPriority) * coverageFactor, where coverageFactor favours communities that received less so far.
 * Quantity = min(outstanding, floor(available * weight*outstanding / sum(weight*outstanding))), then leftover units go one by one
 * to the highest-weight requirement that still has unmet need (ties: earlier required-by, then id). Never exceeds `available` or `outstanding`.
 * Limitations: no geography/logistics, treats units as fungible within an item+size, ignores household-level data by design.
 */
export function allocate(available: number, reqs: AllocReq[]): { lines: AllocLine[]; allocated: number } {
  const open = reqs.filter((r) => r.outstanding > 0);
  const w = (r: AllocReq) => W[r.urgency] * (1 + (r.approvedPriority ?? 0)) * (1 / (1 + r.previouslyDistributed / Math.max(1, r.outstanding + r.previouslyDistributed)));
  const demand = open.reduce((s, r) => s + w(r) * r.outstanding, 0);
  const got = new Map<string, number>(open.map((r) => [r.requirementId, 0]));
  if (available > 0 && demand > 0) for (const r of open) got.set(r.requirementId, Math.min(r.outstanding, Math.floor((available * w(r) * r.outstanding) / demand)));
  let left = available - [...got.values()].reduce((a, b) => a + b, 0);
  const order = [...open].sort((a, b) => w(b) - w(a) || a.requiredBy.localeCompare(b.requiredBy) || a.requirementId.localeCompare(b.requirementId));
  while (left > 0) { let progressed = false; for (const r of order) { if (left > 0 && (got.get(r.requirementId) ?? 0) < r.outstanding) { got.set(r.requirementId, got.get(r.requirementId)! + 1); left--; progressed = true; } } if (!progressed) break; }
  const lines = open.map((r) => { const g = got.get(r.requirementId) ?? 0; return { requirementId: r.requirementId, communityId: r.communityId, communityName: r.communityName, recommended: g, unmet: r.outstanding - g, reason: `${r.urgency} urgency; ${r.outstanding} outstanding; ${r.previouslyDistributed} already distributed → ${g} recommended` }; });
  return { lines, allocated: lines.reduce((s, l) => s + l.recommended, 0) };
}
