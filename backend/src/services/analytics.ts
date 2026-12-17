import { listCamps } from './camps';
import { queryAll, query, batchGet } from '../lib/db';
import { K } from '../lib/keys';
import { BLOOD_GROUPS } from '@sahayog/shared';
import { now, iso, istDate, DAY } from '../lib/clock';
import { isCoordinator, requireCoordinator, hasModule, type Actor } from './common';
import { listDuty } from './duty';
import { shortageAnalysis, listInventory } from './winter';
import { forbidden } from '../lib/errors';

const CAMPUS = new Set(['STUDENT', 'FACULTY', 'STAFF']);
const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : Math.round((s[m - 1]! + s[m]!) / 2);
};
const month = (s: string) => s.slice(0, 7);

const cache = new Map<string, { at: number; v: any }>();
async function cached<T>(actor: Actor, key: string, fn: () => Promise<T>, ttl = 20_000): Promise<T> {
  const k = [key, actor.role, ...[...actor.modules].sort()].join(':');
  const c = cache.get(k);
  if (c && now() - c.at < ttl) return c.v;
  const v = await fn();
  cache.set(k, { at: now(), v });
  return v;
}

async function allCases() {
  const out: any[] = [];
  for (const s of ['AWAITING_RESPONSE', 'ACTIVE', 'FULFILLED', 'CLOSED', 'CANCELLED'])
    out.push(...(await queryAll<any>({ index: 'GSI1', pk: `CSTATUS#${s}` }, 500)));
  return out;
}
async function allDonors() {
  const out: any[] = [];
  for (const g of BLOOD_GROUPS) out.push(...(await queryAll<any>({ index: 'GSI1', pk: `BG#${g}` }, 2000)));
  return out;
}
export async function dutyGaps(days = 7) {
  const rows = await listDuty(istDate(), days);
  const gaps: { date: string; period: string }[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(Date.parse(istDate() + 'T00:00:00Z') + i * DAY).toISOString().slice(0, 10);
    for (const p of ['MORNING', 'EVENING', 'NIGHT'])
      if (!rows.some((r) => r.date === d && r.period === p && !r.backup)) gaps.push({ date: d, period: p });
  }
  return { gaps, total: days * 3, covered: days * 3 - gaps.length };
}

export async function overview(actor: Actor) {
  const blood = isCoordinator(actor, 'BLOODLINE'),
    winter = isCoordinator(actor, 'WINTER');
  if (!blood && !winter) throw forbidden();
  return cached(actor, 'overview', async () => {
    const [cases, donors, duty, communities, inv, short, reviews, audit] = await Promise.all([
      blood ? allCases() : [],
      blood ? allDonors() : [],
      blood ? dutyGaps(7) : { gaps: [] },
      winter ? queryAll<any>({ index: 'GSI1', pk: 'COMMS' }) : [],
      winter ? listInventory(actor) : [],
      winter ? shortageAnalysis(actor) : [],
      blood ? query<any>({ pk: 'REVIEW', limit: 50 }) : { items: [] },
      actor.role === 'ADMIN'
        ? query<any>({ pk: `AUDIT#${iso().slice(0, 7)}`, forward: false, limit: 10 })
        : { items: [] },
    ]);
    const active = cases.filter((c) => c.status === 'AWAITING_RESPONSE' || c.status === 'ACTIVE');
    const submitted = winter ? await queryAll<any>({ index: 'GSI1', pk: 'REQSTATUS#SUBMITTED' }) : [];
    const approved = winter ? await queryAll<any>({ index: 'GSI1', pk: 'REQSTATUS#APPROVED' }) : [];
    const attention: { kind: string; text: string; link: string }[] = [];
    for (const c of active.filter((c) => c.escalated))
      attention.push({
        kind: 'ESCALATED',
        text: `Escalated: ${c.units}× ${c.bloodGroup} near ${c.hospitalArea}`,
        link: `/bloodline/cases/${c.id}`,
      });
    for (const c of active.filter((c) => !c.escalated && c.acceptedCount === 0))
      attention.push({
        kind: 'UNACCEPTED',
        text: `Awaiting volunteer: ${c.units}× ${c.bloodGroup} near ${c.hospitalArea}`,
        link: `/bloodline/cases/${c.id}`,
      });
    if (duty.gaps.length)
      attention.push({
        kind: 'DUTY_GAP',
        text: `${duty.gaps.length} duty slot(s) uncovered in the next 7 days`,
        link: '/roster',
      });
    if (submitted.length)
      attention.push({
        kind: 'APPROVAL',
        text: `${submitted.length} community requirement(s) await approval`,
        link: '/winter/requirements',
      });
    if (reviews.items.some((r) => r.status === 'OPEN'))
      attention.push({ kind: 'REVIEW', text: 'Donor identity reviews pending', link: '/bloodline/donors' });
    return {
      synthetic: true,
      bloodline: !blood
        ? undefined
        : {
            activeCases: active.length,
            escalatedCases: active.filter((c) => c.escalated).length,
            fulfilledCases: cases.filter((c) => c.status === 'FULFILLED').length,
            verifiedUnits: cases.reduce((s, c) => s + (c.verifiedCount ?? 0), 0),
            registeredDonors: donors.length,
            availableDonors: donors.filter((d) => d.availability === 'AVAILABLE').length,
            dutyCoverage: duty,
          },
      winter: !winter
        ? undefined
        : {
            communities: communities.length,
            collected: inv.reduce((s, i) => s + (i.collected ?? 0), 0),
            distributed: inv.reduce((s, i) => s + (i.distributed ?? 0), 0),
            pendingRequirements: submitted.length + approved.length,
            shortageItems: short.filter((s) => s.shortage > 0).length,
          },
      attention: attention.slice(0, 12),
      recent: audit.items.map((a) => ({ at: a.at, actor: a.actorName, action: a.action })),
    };
  });
}

export async function bloodline(actor: Actor) {
  requireCoordinator(actor, 'BLOODLINE');
  if (actor.role === 'VOLUNTEER') throw forbidden();
  return cached(
    actor,
    'bloodline',
    async () => {
      const [cases, donors] = await Promise.all([allCases(), allDonors()]);
      const groups = BLOOD_GROUPS.map((g) => {
        const ds = donors.filter((d) => d.bloodGroup === g);
        return {
          group: g,
          total: ds.length,
          available: ds.filter((d) => d.availability === 'AVAILABLE').length,
          unknown: ds.filter((d) => d.availability === 'UNKNOWN').length,
          away: ds.filter((d) => d.availability === 'AWAY' || d.availability === 'TEMPORARILY_UNAVAILABLE').length,
          campusAvailable: ds.filter((d) => d.availability === 'AVAILABLE' && CAMPUS.has(d.category)).length,
          externalAvailable: ds.filter((d) => d.availability === 'AVAILABLE' && !CAMPUS.has(d.category)).length,
        };
      });
      const recent = [...cases].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 80);
      const per = await Promise.all(recent.map((c) => queryAll<any>({ pk: `CASE#${c.id}` }, 300)));
      const resp: number[] = [],
        firstConf: number[] = [];
      const sources: Record<string, number> = {};
      recent.forEach((c, i) => {
        const items = per[i]!;
        const created = Date.parse(c.createdAt);
        const acc = items
          .filter((x) => x.kind === 'RESPONDER' && x.status === 'ACCEPTED' && x.respondedAt && x.notifiedAt)
          .map((x) => (Date.parse(x.respondedAt) - Date.parse(x.notifiedAt)) / 60000);
        if (acc.length) resp.push(Math.min(...acc));
        const agreed = items
          .filter((x) => x.kind === 'CLAIM' && x.outcome === 'AGREED' && x.outcomeAt)
          .map((x) => (Date.parse(x.outcomeAt) - created) / 60000);
        if (agreed.length) firstConf.push(Math.min(...agreed));
        for (const x of items) {
          if (x.kind === 'CLAIM' && x.source)
            sources[x.source === 'REGISTRY' ? 'Registry' : x.source] =
              (sources[x.source === 'REGISTRY' ? 'Registry' : x.source] ?? 0) + 1;
          if (x.kind === 'EXTERNAL')
            sources['External: ' + x.source.toLowerCase().replace('_', ' ')] =
              (sources['External: ' + x.source.toLowerCase().replace('_', ' ')] ?? 0) + 1;
        }
      });
      const byMonth = new Map<string, any>();
      const m = (k: string) => {
        if (!byMonth.has(k)) byMonth.set(k, { month: k, cases: 0, fulfilled: 0, units: 0, donorsAdded: 0 });
        return byMonth.get(k);
      };
      for (const c of cases) {
        const r = m(month(c.createdAt));
        r.cases++;
        if (c.status === 'FULFILLED') r.fulfilled++;
        r.units += c.verifiedCount ?? 0;
      }
      for (const d of donors) m(month(d.createdAt)).donorsAdded++;
      const terminalOk = cases.filter((c) => c.status === 'FULFILLED').length,
        closedOther = cases.filter((c) => c.status === 'CLOSED' || c.status === 'CANCELLED').length;
      const blocked = (await query<any>({ pk: 'STATS', skBegins: 'BLOCKED#', limit: 60 })).items.reduce(
        (s, x) => s + (x.count ?? 0),
        0,
      );
      const camps = (await listCamps(actor)).map((c) => ({
        id: c.id,
        name: c.name,
        date: c.date,
        verifiedUnits: c.verifiedUnits,
        importedDonors: c.importedDonors ?? 0,
      }));
      return {
        synthetic: true,
        groups,
        trend: [...byMonth.values()].sort((a, b) => a.month.localeCompare(b.month)),
        medianResponseMinutes: median(resp),
        medianFirstConfirmationMinutes: median(firstConf),
        sampleSize: recent.length,
        fulfilmentRate:
          terminalOk + closedOther ? Math.round((100 * terminalOk) / (terminalOk + closedOther)) : null,
        escalationRate: cases.length
          ? Math.round((100 * cases.filter((c) => c.escalated).length) / cases.length)
          : null,
        discoverySources: Object.entries(sources).map(([name, value]) => ({ name, value })),
        blockedClaimAttempts: blocked,
        blockedNote: 'Counts rejected concurrent claims; not proof of duplicate calls prevented.',
        camps,
      };
    },
    30_000,
  );
}

export async function readiness(actor: Actor) {
  requireCoordinator(actor, 'BLOODLINE');
  return cached(actor, 'readiness', async () => {
    const [donors, duty] = await Promise.all([allDonors(), dutyGaps(14)]);
    const today = iso().slice(0, 10);
    const coverage = BLOOD_GROUPS.map((g) => {
      const ds = donors.filter((d) => d.bloodGroup === g);
      const av = ds.filter((d) => d.availability === 'AVAILABLE');
      return {
        group: g,
        campus: av.filter((d) => CAMPUS.has(d.category)).length,
        local: av.filter((d) => d.category === 'LOCAL' || d.category === 'ALUMNI').length,
        external: av.filter((d) => d.category === 'EXTERNAL').length,
        away: ds.filter((d) => d.availability === 'AWAY').length,
        total: ds.length,
      };
    });
    const departures = donors.filter((d) => d.departureDate && d.departureDate >= today).length;
    return {
      synthetic: true,
      basis: 'Declared availability only — no predictions',
      coverage,
      departures,
      dutyGaps: duty,
    };
  });
}

export async function winterDash(actor: Actor) {
  requireCoordinator(actor, 'WINTER');
  return cached(actor, 'winter', async () => {
    const [inv, short, tasks] = await Promise.all([
      listInventory(actor),
      shortageAnalysis(actor),
      (async () => {
        const o: any[] = [];
        for (const s of ['UNASSIGNED', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'VERIFIED'])
          o.push(...(await queryAll<any>({ index: 'GSI1', pk: `TSTATUS#${s}` })));
        return o;
      })(),
    ]);
    return {
      synthetic: true,
      inventory: inv,
      shortages: short,
      pendingTasks: tasks.filter((t) => ['UNASSIGNED', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].includes(t.status))
        .length,
      completedTasks: tasks.filter((t) => t.status === 'COMPLETED' || t.status === 'VERIFIED').length,
      distributedUnits: tasks.reduce((s, t) => s + (t.distributedQty ?? 0), 0),
    };
  });
}

/** Date-range impact view. Aggregates only; never contacts. Before/after claims are made only when a baseline exists (none is assumed). */
export async function impact(actor: Actor, from: string, to: string) {
  const blood = isCoordinator(actor, 'BLOODLINE'),
    winter = isCoordinator(actor, 'WINTER');
  if (!blood && !winter) throw forbidden();
  const f = Date.parse(from + 'T00:00:00+05:30'),
    t = Date.parse(to + 'T00:00:00+05:30') + DAY;
  const len = t - f;
  const pf = f - len;
  const [cases, donors, tasks] = await Promise.all([
    blood ? allCases() : [],
    blood ? allDonors() : [],
    winter
      ? (async () => {
          const o: any[] = [];
          for (const s of ['COMPLETED', 'VERIFIED', 'IN_PROGRESS'])
            o.push(...(await queryAll<any>({ index: 'GSI1', pk: `TSTATUS#${s}` })));
          return o;
        })()
      : [],
  ]);
  const window = (a: number, b: number) => {
    const cs = cases.filter((c) => {
      const x = Date.parse(c.createdAt);
      return x >= a && x < b;
    });
    const ds = donors.filter((d) => {
      const x = Date.parse(d.createdAt);
      return x >= a && x < b;
    });
    const ts = tasks.filter((x) => {
      const y = Date.parse(x.completedAt ?? x.createdAt);
      return y >= a && y < b;
    });
    return {
      ...(blood && {
        casesRegistered: cs.length,
        casesFulfilled: cs.filter((c) => c.status === 'FULFILLED').length,
        verifiedUnits: cs.reduce((s, c) => s + (c.verifiedCount ?? 0), 0),
        escalated: cs.filter((c) => c.escalated).length,
        donorsAdded: ds.length,
      }),
      ...(winter && {
        essentialsDistributed: ts.reduce((s, x) => s + (x.distributedQty ?? 0), 0),
        communitiesServed: new Set(ts.filter((x) => x.distributedQty > 0).map((x) => x.communityId)).size,
      }),
    };
  };
  return {
    synthetic: true,
    range: { from, to },
    current: window(f, t),
    previous: window(pf, f),
    baseline: null,
    notes: [
      'Counts are service instances, not unique beneficiaries.',
      'No before/after improvement is claimed: no baseline exists.',
      'Data in this deployment is synthetic demonstration data.',
    ],
  };
}

export async function personal(actor: Actor) {
  const [allDuties, notifs, responses] = await Promise.all([
    queryAll<any>({ index: 'GSI1', pk: `USER#${actor.id}`, skBegins: 'DUTY#' }),
    query<any>({ pk: `USER#${actor.id}`, skBegins: 'NOTIF#', limit: 100 }),
    queryAll<any>({ index: 'GSI1', pk: `USER#${actor.id}`, skBegins: 'RESP#' }),
  ]);
  const duties = hasModule(actor, 'BLOODLINE') ? allDuties : [];
  const resp = hasModule(actor, 'BLOODLINE') ? responses : [];
  const today = istDate();
  const cases = await batchGet<any>(resp.map((r) => K.case(r.caseId)));
  const tasks = await queryAll<any>({ index: 'GSI2', pk: `USER#${actor.id}`, skBegins: 'TASK#' });
  const freshTasks = !hasModule(actor, 'WINTER')
    ? []
    : await batchGet<any>(tasks.map((t) => ({ PK: t.PK, SK: t.SK })));
  return {
    today: duties
      .filter((d) => d.date === today)
      .map((d) => ({ date: d.date, period: d.period, backup: d.backup })),
    upcoming: duties
      .filter((d) => d.date > today)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 10)
      .map((d) => ({ date: d.date, period: d.period, backup: d.backup })),
    unread: notifs.items.filter((n) => !n.read).length,
    acceptedCases: resp
      .filter((r) => r.status === 'ACCEPTED')
      .map((r) => {
        const c = cases.find((x) => x.id === r.caseId);
        return c
          ? { id: c.id, bloodGroup: c.bloodGroup, units: c.units, status: c.status, hospitalArea: c.hospitalArea }
          : null;
      })
      .filter(Boolean),
    pendingCases: resp.filter((r) => r.status === 'PENDING').length,
    tasks: freshTasks
      .filter((t) => ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'UNASSIGNED'].includes(t.status))
      .map((t) => ({
        id: t.id,
        communityName: t.communityName,
        category: t.category,
        remainingQty: t.remainingQty,
        status: t.status,
      })),
    history: {
      casesHelped: resp.filter((r) => r.status === 'ACCEPTED').length,
      tasksCompleted: freshTasks.filter((t) => t.status === 'COMPLETED' || t.status === 'VERIFIED').length,
    },
  };
}
