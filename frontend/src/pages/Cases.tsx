import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Droplets, Clock, MapPin } from 'lucide-react';
import { BLOOD_GROUPS } from '@sahayog/shared';
import { get, post } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Badge, Empty, ErrorState, Field, Modal, PageHeader, PageSkeleton, Spinner, Tabs, urgencyTone, statusTone, useToast, Segments } from '../components/ui';
import { fmtDateTime, title } from '../lib/format';

const STATUS_TABS = [['AWAITING_RESPONSE', 'Awaiting response'], ['ACTIVE', 'Active'], ['FULFILLED', 'Fulfilled'], ['CLOSED', 'Closed'], ['CANCELLED', 'Cancelled']] as const;
export function CasesPage({ escalated }: { escalated?: boolean }) {
  const { me } = useAuth(); const [tab, setTab] = useState<string>(escalated ? 'ESC' : me?.role === 'VOLUNTEER' ? 'MINE' : 'AWAITING_RESPONSE'); const [open, setOpen] = useState(false);
  const q = useQuery({ queryKey: ['cases', tab], refetchInterval: 15_000, queryFn: async () => (tab === 'MINE' ? get<any[]>('/cases/mine') : tab === 'ESC' ? get<any[]>('/cases/escalated') : (await get<{ items: any[] }>(`/cases?status=${tab}`)).items) });
  const tabs = [...(me?.role === 'VOLUNTEER' ? [{ id: 'MINE', label: 'My cases' }] : []), ...(me?.role === 'VOLUNTEER' ? [] : escalated ? [{ id: 'ESC', label: 'Escalated' }] : STATUS_TABS.map(([id, label]) => ({ id, label })))];
  return (
    <div>
      <PageHeader accent="crimson" title={escalated ? 'Escalated cases' : 'Blood cases'} sub={escalated ? 'Cases no volunteer took within the response window, or that need coordinator intervention.' : 'Register a requirement, respond to notifications and follow every case to verified fulfilment.'} actions={!escalated && <button className="btn-blood" onClick={() => setOpen(true)}><Plus size={16} />Register case</button>} />
      {!escalated || me?.role === 'VOLUNTEER' ? <Tabs value={tab} onChange={setTab} items={tabs} /> : null}
      {q.isLoading ? <PageSkeleton /> : q.error ? <ErrorState error={q.error} retry={() => q.refetch()} /> : !q.data?.length ? <Empty icon={<Droplets size={28} />} title={escalated ? 'No escalated cases' : 'No cases here'}>{escalated ? 'Nothing needs intervention right now.' : 'Cases in this state will appear here.'}</Empty> : (
        <div className="grid gap-3 md:grid-cols-2">{q.data.map((c: any) => <CaseCard key={c.id} c={c} />)}</div>)}
      <RegisterCase open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
function CaseCard({ c }: { c: any }) {
  return (
    <Link to={`/bloodline/cases/${c.id}`} className="card block p-4 transition-shadow hover:shadow-pop">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3"><div className="grid h-12 w-12 place-items-center rounded-xl bg-crimson-50 font-display text-lg font-semibold text-crimson-700">{c.bloodGroup}</div>
          <div><div className="font-semibold">{c.units} unit{c.units > 1 ? 's' : ''} · {title(c.component ?? 'WHOLE_BLOOD')}</div><div className="mt-0.5 flex items-center gap-1 text-xs text-muted"><MapPin size={12} />{c.hospitalArea}, Dhanbad</div></div></div>
        <div className="flex flex-col items-end gap-1.5"><Badge tone={urgencyTone(c.urgency) as any}>{c.urgency}</Badge>{c.escalated && <Badge tone="solidCrimson">Escalated{c.accelerated ? ' · demo timer' : ''}</Badge>}</div>
      </div>
      <div className="mt-3"><Segments verified={c.verifiedCount} confirmed={c.confirmedCount} units={c.units} /></div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted"><span className="flex items-center gap-1"><Clock size={12} />Needed by {fmtDateTime(c.requiredBy)}</span><span className="flex items-center gap-2"><Badge tone={statusTone(c.status) as any}>{title(c.status)}</Badge><span>{c.acceptedCount} responding</span>{c.myStatus && <Badge tone="forest">You: {title(c.myStatus)}</Badge>}</span></div>
    </Link>
  );
}
function RegisterCase({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { me } = useAuth(); const qc = useQueryClient(); const toast = useToast(); const nav = useNavigate();
  const [f, setF] = useState<any>({ bloodGroup: 'O+', units: 1, urgency: 'HIGH', component: 'WHOLE_BLOOD', acceptableGroups: [], requiredBy: new Date(Date.now() + 6 * 3600_000 - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) });
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));
  const m = useMutation({ mutationFn: () => post('/cases', { ...f, units: Number(f.units), requiredBy: new Date(f.requiredBy).toISOString(), acceptableGroups: f.acceptableGroups.length ? f.acceptableGroups : undefined, accelerated: f.accelerated || undefined }),
    onSuccess: (c: any) => { toast.ok('Case registered — duty volunteers notified'); void qc.invalidateQueries({ queryKey: ['cases'] }); onClose(); nav(`/bloodline/cases/${c.id}`); }, onError: (e: any) => toast.err(e.details?.[0] ? `${e.details[0].path}: ${e.details[0].message}` : e.message) });
  return (
    <Modal open={open} onClose={onClose} title="Register blood requirement" wide>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Blood group" htmlFor="bg"><select id="bg" className="input" value={f.bloodGroup} onChange={(e) => set('bloodGroup', e.target.value)}>{BLOOD_GROUPS.map((g) => <option key={g}>{g}</option>)}</select></Field>
          <Field label="Units" htmlFor="units"><input id="units" className="input" type="number" min={1} max={10} value={f.units} onChange={(e) => set('units', e.target.value)} /></Field>
          <Field label="Urgency" htmlFor="urg"><select id="urg" className="input" value={f.urgency} onChange={(e) => set('urgency', e.target.value)}><option>CRITICAL</option><option>HIGH</option><option>NORMAL</option></select></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Hospital / blood bank" htmlFor="h"><input id="h" className="input" required value={f.hospital ?? ''} onChange={(e) => set('hospital', e.target.value)} /></Field><Field label="General area (shared in notifications)" htmlFor="a"><input id="a" className="input" required value={f.hospitalArea ?? ''} onChange={(e) => set('hospitalArea', e.target.value)} placeholder="e.g. Hirapur" /></Field></div>
        <Field label="Required by" htmlFor="rb"><input id="rb" className="input" type="datetime-local" required value={f.requiredBy} onChange={(e) => set('requiredBy', e.target.value)} /></Field>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Attendant name" htmlFor="an"><input id="an" className="input" value={f.attendantName ?? ''} onChange={(e) => set('attendantName', e.target.value)} /></Field><Field label="Attendant phone" htmlFor="ap" hint="Only visible to accepted responders and coordinators."><input id="ap" className="input" inputMode="tel" required value={f.attendantPhone ?? ''} onChange={(e) => set('attendantPhone', e.target.value)} /></Field></div>
        <Field label="Hospital-approved alternative groups (optional)" hint="Only add groups confirmed by the hospital or blood bank."><div className="flex flex-wrap gap-2">{BLOOD_GROUPS.filter((g) => g !== f.bloodGroup).map((g) => <label key={g} className={`flex min-h-[40px] cursor-pointer items-center rounded-lg border px-3 text-sm ${f.acceptableGroups.includes(g) ? 'border-forest-600 bg-forest-50 font-medium text-forest-700' : 'border-line'}`}><input type="checkbox" className="sr-only" checked={f.acceptableGroups.includes(g)} onChange={() => set('acceptableGroups', f.acceptableGroups.includes(g) ? f.acceptableGroups.filter((x: string) => x !== g) : [...f.acceptableGroups, g])} />{g}</label>)}</div></Field>
        <Field label="Hospital donor requirements / notes" htmlFor="n"><textarea id="n" className="input min-h-[72px] py-2" value={f.hospitalRequirements ?? ''} onChange={(e) => set('hospitalRequirements', e.target.value)} /></Field>
        <p className="rounded-lg bg-sunken px-3 py-2 text-xs text-muted">Notifications show only blood group, units, general area, urgency and required-by time. Patient and attendant details stay private until a volunteer accepts. Avoid entering patient names or medical details unless essential.</p>
        {me?.role === 'ADMIN' && <label className="flex min-h-[44px] items-center gap-3 rounded-lg border border-warn-600/30 bg-warn-50 px-3 text-sm"><input type="checkbox" checked={!!f.accelerated} onChange={(e) => set('accelerated', e.target.checked)} /><span><b>Accelerated demo timer</b> — escalates after 2 minutes instead of 60 (synthetic demo only, clearly labelled on the case).</span></label>}
        <div className="flex justify-end gap-2 pt-1"><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-blood" disabled={m.isPending}>{m.isPending && <Spinner />}Register & notify</button></div>
      </form>
    </Modal>
  );
}
