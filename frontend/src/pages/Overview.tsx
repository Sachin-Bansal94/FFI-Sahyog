import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CalendarCheck, CheckCircle2, Droplets, HeartPulse, Home, Package, ShieldAlert, Users } from 'lucide-react';
import { ApiError, get } from '../lib/api';
import { useAuth, hasMod } from '../lib/auth';
import { Badge, Card, ErrorState, PageHeader, PageSkeleton, SectionTitle, Stat, Empty, SyntheticTag, urgencyTone } from '../components/ui';
import { fmtDateTime, title } from '../lib/format';

function RefreshWarning({ at, retry }: { at: number; retry: () => void }) {
  return <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warn-200 bg-warn-50 p-3 text-sm text-warn-700">
    <span>Update interrupted. Showing data from {fmtDateTime(new Date(at).toISOString())}. Retrying automatically.</span>
    <button className="btn-ghost btn-sm" onClick={retry}>Retry now</button>
  </div>;
}

export default function Overview() {
  const { me } = useAuth();
  return me?.role === 'VOLUNTEER' ? <Personal /> : <OrgOverview />;
}
function OrgOverview() {
  const { me } = useAuth();
  const q = useQuery({ queryKey: ['overview', me?.id, me?.role, me?.modules], queryFn: () => get('/reports/overview'), refetchInterval: 20_000 });
  if (q.isLoading || (!q.data && !q.error)) return <PageSkeleton />;
  if (q.error && !(q.data && q.error instanceof ApiError && q.error.code === 'NETWORK')) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  const d = q.data; const b = d.bloodline, w = d.winter;
  return (
    <div>
      {q.error && <RefreshWarning at={q.dataUpdatedAt} retry={() => q.refetch()} />}
      <PageHeader title={`Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, ${me?.name.split(' ')[0]}`} sub={<>Organization overview <SyntheticTag /></>} />
      {d.attention.length > 0 && (
        <Card className="mb-6 !p-0 overflow-hidden"><div className="flex items-center gap-2 border-b border-line bg-warn-50 px-5 py-3 text-sm font-medium text-warn-700"><AlertTriangle size={16} />Needs attention ({d.attention.length})</div>
          <ul className="divide-y divide-line">{d.attention.map((a: any, i: number) => <li key={i}><Link to={a.link} className="flex min-h-[48px] items-center justify-between gap-3 px-5 py-3 text-sm hover:bg-sunken"><span className="flex items-center gap-2">{a.kind === 'ESCALATED' ? <Badge tone="solidCrimson">Escalated</Badge> : a.kind === 'UNACCEPTED' ? <Badge tone="warn">Unaccepted</Badge> : <Badge>{title(a.kind)}</Badge>}{a.text}</span><ArrowRight size={16} className="shrink-0 text-muted" /></Link></li>)}</ul></Card>)}
      {hasMod(me, 'BLOODLINE') && <>
        <SectionTitle right={<Link to="/bloodline/cases" className="text-sm font-medium text-crimson-600 hover:underline">Open cases →</Link>}><span className="inline-flex items-center gap-2"><Droplets size={18} className="text-crimson-600" />Bloodline</span></SectionTitle>
        <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Active cases" value={b.activeCases} tone="crimson" icon={<HeartPulse size={16} />} hint="Awaiting or in progress" />
          <Stat label="Escalated" value={b.escalatedCases} tone="crimson" icon={<ShieldAlert size={16} />} hint="Coordinator intervention" />
          <Stat label="Verified units facilitated" value={b.verifiedUnits} icon={<CheckCircle2 size={16} />} hint={`${b.fulfilledCases} ${b.fulfilledCases===1?'case':'cases'} fulfilled`} />
          <Stat label="Available donors" value={b.availableDonors} icon={<Users size={16} />} hint={`of ${b.registeredDonors} registered (declared)`} />
        </div>
        <Card className="mb-8"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><div className="rounded-lg bg-forest-50 p-2 text-forest-600"><CalendarCheck size={18} /></div><div><div className="text-sm font-medium">Volunteer duty coverage — next 7 days</div><div className="text-xs text-muted">{b.dutyCoverage.covered} of {b.dutyCoverage.total} duty periods have a primary volunteer</div></div></div><div className="flex items-center gap-3"><div className="h-2 w-40 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-forest-600" style={{ width: `${(100 * b.dutyCoverage.covered) / Math.max(1, b.dutyCoverage.total)}%` }} /></div><Link to="/roster" className="btn-ghost btn-sm">Manage roster</Link></div></div></Card></>}
      {hasMod(me, 'WINTER') && <>
        <SectionTitle right={<Link to="/winter/inventory" className="text-sm font-medium text-forest-600 hover:underline">Inventory →</Link>}><span className="inline-flex items-center gap-2"><Package size={18} className="text-forest-600" />Winter Essentials</span></SectionTitle>
        <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Communities" value={w.communities} icon={<Home size={16} />} /><Stat label="Collected" value={w.collected} hint="items (all categories)" /><Stat label="Distributed" value={w.distributed} hint="items handed over" /><Stat label="Items short" value={w.shortageItems} tone="warn" hint={`${w.pendingRequirements} open ${w.pendingRequirements===1?'requirement':'requirements'}`} /></div></>}
      {me?.role==='ADMIN'&&<><SectionTitle>Recent activity</SectionTitle>
      {d.recent.length === 0 ? <Empty title="No activity yet" /> : <Card pad={false}><ul className="divide-y divide-line">{d.recent.map((r: any, i: number) => <li key={i} className="flex items-center justify-between gap-3 px-5 py-3 text-sm"><span><b className="font-medium">{r.actor}</b> <span className="text-muted">· {title(r.action)}</span></span><span className="text-xs text-muted">{fmtDateTime(r.at)}</span></li>)}</ul></Card>}</>}
    </div>
  );
}
function Personal() {
  const { me } = useAuth();
  const q = useQuery({ queryKey: ['personal', me?.id, me?.modules], queryFn: () => get('/reports/personal'), refetchInterval: 15_000 });
  const mine = useQuery({ enabled: hasMod(me,'BLOODLINE'), queryKey: ['mine', me?.id], queryFn: () => get<any[]>('/cases/mine'), refetchInterval: 15_000 });
  if (q.isLoading || (!q.data && !q.error)) return <PageSkeleton />;
  if (q.error && !(q.data && q.error instanceof ApiError && q.error.code === 'NETWORK')) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  const d = q.data; const pending = (mine.data ?? []).filter((c) => c.myStatus === 'PENDING' && ['AWAITING_RESPONSE', 'ACTIVE'].includes(c.status));
  return (
    <div>
      {q.error && <RefreshWarning at={q.dataUpdatedAt} retry={() => q.refetch()} />}
      <PageHeader title={`Hello, ${me?.name.split(' ')[0]}`} sub="Your duties, cases and tasks" />
      {pending.length > 0 && <div className="mb-6 space-y-3">{pending.map((c) => <Link key={c.id} to={`/bloodline/cases/${c.id}`} className="card flex items-center justify-between gap-3 border-crimson-200 bg-crimson-50 p-4 hover:shadow-pop"><div className="flex items-center gap-3"><Droplets className="text-crimson-600" /><div><div className="font-semibold">{c.units}× {c.bloodGroup} needed near {c.hospitalArea}</div><div className="text-xs text-crimson-700">You're on duty — tap to accept or decline</div></div></div><Badge tone={urgencyTone(c.urgency) as any}>{c.urgency}</Badge></Link>)}</div>}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label="Unread notifications" value={d.unread} /><Stat label="Cases accepted" value={d.history.casesHelped} hint="all time" /><Stat label="Tasks completed" value={d.history.tasksCompleted} /><Stat label="Open tasks" value={d.tasks.length} /></div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div><SectionTitle>My duty</SectionTitle><Card>{d.today.length ? <div className="mb-3">{d.today.map((x: any, i: number) => <div key={i} className="mb-1 flex items-center gap-2"><Badge tone="forest" dot>Today</Badge><span className="text-sm">{title(x.period)} {x.backup && '(backup)'}</span></div>)}</div> : <p className="mb-3 text-sm text-muted">No duty today.</p>}
          {d.upcoming.length > 0 && <ul className="space-y-1 border-t border-line pt-3 text-sm">{d.upcoming.map((x: any, i: number) => <li key={i} className="flex justify-between"><span>{x.date}</span><span className="text-muted">{title(x.period)}{x.backup ? ' · backup' : ''}</span></li>)}</ul>}</Card></div>
        <div><SectionTitle>Accepted cases</SectionTitle>{d.acceptedCases.length ? <Card pad={false}><ul className="divide-y divide-line">{d.acceptedCases.map((c: any) => <li key={c.id}><Link to={`/bloodline/cases/${c.id}`} className="flex min-h-[48px] items-center justify-between px-5 py-3 text-sm hover:bg-sunken"><span>{c.units}× {c.bloodGroup} · {c.hospitalArea}</span><Badge>{title(c.status)}</Badge></Link></li>)}</ul></Card> : <Empty title="No accepted cases">When you're notified of a case, accept it to see the details.</Empty>}</div>
      </div>
      {d.tasks.length > 0 && <div className="mt-6"><SectionTitle>Distribution tasks</SectionTitle><Card pad={false}><ul className="divide-y divide-line">{d.tasks.map((t: any) => <li key={t.id}><Link to="/winter/tasks" className="flex min-h-[48px] items-center justify-between px-5 py-3 text-sm hover:bg-sunken"><span>{t.remainingQty}× {title(t.category)} → {t.communityName}</span><Badge tone="forest">{title(t.status)}</Badge></Link></li>)}</ul></Card></div>}
    </div>
  );
}
