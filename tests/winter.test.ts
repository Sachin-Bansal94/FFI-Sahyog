import { describe, it, expect } from 'vitest';
import { createCommunity, registerRequirement, approveRequirement, addStock, reserveStock, assignTask, listInventory, recordDistribution, completeTask, cancelTask, markDamaged, recommendAllocation, shortageAnalysis, acceptTask } from '../backend/src/services/winter';
import { allocate } from '../backend/src/domain/allocation';
import { getItem, updateItem } from '../backend/src/lib/db';
import { K } from '../backend/src/lib/keys';
import { mkUser } from './helpers';

async function setup(blankets: number, a: number, b: number) {
  const coord = await mkUser('COORDINATOR', ['WINTER']); const vol = await mkUser('VOLUNTEER', ['WINTER']);
  const c1 = await createCommunity(coord, { name: 'Basti A ' + Math.random(), locality: 'Hirapur', families: 30, children: 40 } as any);
  const c2 = await createCommunity(coord, { name: 'Basti B ' + Math.random(), locality: 'Bartand', families: 20, children: 25 } as any);
  const cat = 'BLANKET' as const; const size = 'NA' as const; const condition = 'NEW' as const; // unique stock pool per test: use a distinct condition to isolate
  const r1 = await registerRequirement(vol, { communityId: c1.id, urgency: 'HIGH', requiredBy: '2026-12-30', items: [{ category: cat, size, quantity: a }] } as any);
  const r2 = await registerRequirement(vol, { communityId: c2.id, urgency: 'NORMAL', requiredBy: '2026-12-30', items: [{ category: cat, size, quantity: b }] } as any);
  await approveRequirement(coord, c1.id, r1.id); await approveRequirement(coord, c2.id, r2.id);
  await addStock(coord, { category: cat, size, condition, quantity: blankets, reason: 'drive' } as any);
  return { coord, vol, c1, c2, r1, r2, cat, size, condition };
}
const stock = async () => (await listInventory(await mkUser('ADMIN', ['WINTER']))).find((i) => i.category === 'BLANKET' && i.condition === 'NEW')!;

describe('Scenario N: concurrent reservations cannot over-allocate', () => {
  it('50 available, 35 and 25 requested simultaneously → only one succeeds, never 60 reserved', async () => {
    const { coord, c1, c2, r1, r2, cat, size, condition } = await setup(50, 35, 25);
    const before = await stock(); const base = before.available - 50;
    const rs = await Promise.allSettled([
      reserveStock(coord, { requirementId: r1.id, communityId: c1.id, lineId: `${r1.id}#0`, category: cat, size, condition, quantity: 35 } as any),
      reserveStock(coord, { requirementId: r2.id, communityId: c2.id, lineId: `${r2.id}#0`, category: cat, size, condition, quantity: 25 } as any)]);
    expect(rs.filter((r) => r.status === 'fulfilled').length).toBe(1);
    const rej = rs.find((r) => r.status === 'rejected') as PromiseRejectedResult; expect(rej.reason.code).toBe('INSUFFICIENT_STOCK');
    const s = await stock(); expect(s.available).toBeGreaterThanOrEqual(0); expect(s.reserved + s.available).toBe(s.collected - s.distributed - s.damaged);
    void base;
  });
  it('cannot reserve more than the approved outstanding requirement, or go negative', async () => {
    const { coord, c1, r1, cat, size, condition } = await setup(100, 10, 5);
    await expect(reserveStock(coord, { requirementId: r1.id, communityId: c1.id, lineId: `${r1.id}#0`, category: cat, size, condition, quantity: 11 } as any)).rejects.toMatchObject({ code: 'EXCEEDS_REQUIREMENT' });
    await expect(markDamaged(coord, cat, size, condition, 10_000, 'x')).rejects.toMatchObject({ code: 'INSUFFICIENT_STOCK' });
  });
});

describe('Scenarios O/P: partial distribution, return, cancellation', () => {
  it('O: partial completion returns the unused reserved stock', async () => {
    const { coord, vol, c1, r1, cat, size, condition } = await setup(40, 30, 5);
    const b = await stock();
    const { taskId } = await reserveStock(coord, { requirementId: r1.id, communityId: c1.id, lineId: `${r1.id}#0`, category: cat, size, condition, quantity: 30, assigneeId: vol.id } as any);
    await acceptTask(vol, taskId); await recordDistribution(vol, taskId, 18);
    await expect(recordDistribution(vol, taskId, 13)).rejects.toMatchObject({ code: 'EXCEEDS_RESERVED' });
    const done = await completeTask(vol, taskId); expect(done.returned).toBe(12);
    await completeTask(vol, taskId); // idempotent
    const s = await stock(); expect(s.reserved).toBe(b.reserved); expect(s.available).toBe(b.available - 18); expect(s.distributed).toBe(b.distributed + 18);
    const line = await getItem({ PK: `COMM#${c1.id}`, SK: `RLINE#${r1.id}#0` }); expect(line?.outstanding).toBe(12); expect(line?.distributedQty).toBe(18); expect(line?.reservedQty).toBe(0);
  });
  it('P: cancelling a reservation makes the stock available again', async () => {
    const { coord, c1, r1, cat, size, condition } = await setup(20, 20, 5);
    const b = await stock();
    const { taskId } = await reserveStock(coord, { requirementId: r1.id, communityId: c1.id, lineId: `${r1.id}#0`, category: cat, size, condition, quantity: 20 } as any);
    expect((await stock()).available).toBe(b.available - 20);
    await cancelTask(coord, taskId, 'plan changed');
    const s = await stock(); expect(s.available).toBe(b.available); expect(s.reserved).toBe(b.reserved);
    await expect(cancelTask(coord, taskId, 'again')).rejects.toMatchObject({ code: 'CONFLICT' });
  });
});

describe('Allocation algorithm', () => {
  it('is deterministic, never exceeds stock or demand, favours urgent needs', () => {
    const reqs = [{ requirementId: 'a', communityId: 'a', communityName: 'A', urgency: 'CRITICAL' as const, outstanding: 40, previouslyDistributed: 0, requiredBy: '2026-12-25' }, { requirementId: 'b', communityId: 'b', communityName: 'B', urgency: 'NORMAL' as const, outstanding: 40, previouslyDistributed: 0, requiredBy: '2026-12-25' }];
    const r1 = allocate(50, reqs), r2 = allocate(50, reqs);
    expect(r1).toEqual(r2); expect(r1.allocated).toBe(50);
    expect(r1.lines[0]!.recommended).toBeGreaterThan(r1.lines[1]!.recommended);
    expect(allocate(1000, reqs).allocated).toBe(80); expect(allocate(0, reqs).allocated).toBe(0);
  });
  it('recommendation endpoint reflects live stock and does not reserve', async () => {
    const { coord, cat, size, condition } = await setup(30, 20, 20);
    const before = await stock(); const rec = await recommendAllocation(coord, cat, size, condition);
    expect(rec.allocated).toBeLessThanOrEqual(rec.available); const after = await stock(); expect(after.available).toBe(before.available);
    const sh = await shortageAnalysis(coord); expect(sh.find((x) => x.category === 'BLANKET')).toBeTruthy();
  });
  it('recommendation lines are keyed by requirement lineId (not header requirement id)', async () => {
    const { coord, r1, cat, size, condition } = await setup(10, 10, 5);
    const rec = await recommendAllocation(coord, cat, size, condition);
    const lineId = `${r1.id}#0`;
    expect(rec.lines.find((x) => x.requirementId === lineId)?.recommended).toBeGreaterThan(0);
    expect(rec.lines.find((x) => x.requirementId === r1.id)).toBeUndefined();
  });
});

describe('Task assignee validation', () => {
  it('rejects nonexistent, inactive, and non-Winter assignees without reserving stock or creating tasks', async () => {
    const { coord, vol, c1, r1, cat, size, condition } = await setup(20, 10, 5);
    const before = await stock();
    const inactive = await mkUser('VOLUNTEER', ['WINTER']);
    await updateItem(K.user(inactive.id), 'SET #s = :i', { '#s': 'status' }, { ':i': 'INACTIVE' });
    const bloodOnly = await mkUser('VOLUNTEER', ['BLOODLINE']);
    const base = { requirementId: r1.id, communityId: c1.id, lineId: `${r1.id}#0`, category: cat, size, condition, quantity: 3 } as any;

    await expect(reserveStock(coord, { ...base, assigneeId: 'does-not-exist' })).rejects.toMatchObject({ status: 404 });
    await expect(reserveStock(coord, { ...base, assigneeId: inactive.id })).rejects.toMatchObject({ status: 404 });
    await expect(reserveStock(coord, { ...base, assigneeId: bloodOnly.id })).rejects.toMatchObject({ status: 400 });

    const afterReject = await stock();
    expect(afterReject.available).toBe(before.available);
    expect(afterReject.reserved).toBe(before.reserved);
    const line = await getItem({ PK: `COMM#${c1.id}`, SK: `RLINE#${r1.id}#0` });
    expect(line?.outstanding).toBe(10);
    expect(line?.reservedQty).toBe(0);

    const okRes = await reserveStock(coord, { ...base, assigneeId: vol.id });
    const task = await getItem({ PK: `TASK#${okRes.taskId}`, SK: 'META' });
    expect(task?.status).toBe('ASSIGNED');
    expect(task?.assigneeId).toBe(vol.id);

    const admin = await mkUser('ADMIN', []);
    const unassigned = await reserveStock(coord, base);
    await expect(assignTask(coord, unassigned.taskId, bloodOnly.id)).rejects.toMatchObject({ status: 400 });
    await expect(assignTask(coord, unassigned.taskId, inactive.id)).rejects.toMatchObject({ status: 404 });
    await expect(assignTask(coord, unassigned.taskId, admin.id)).resolves.toEqual({ assigned: true });
  });
});
