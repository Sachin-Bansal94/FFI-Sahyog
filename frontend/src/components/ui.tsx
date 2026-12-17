import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, X } from 'lucide-react';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

const TONES: Record<string, string> = {
  neutral: 'bg-sunken text-slate-700 border-line', crimson: 'bg-crimson-50 text-crimson-700 border-crimson-100', forest: 'bg-forest-50 text-forest-700 border-forest-100',
  ok: 'bg-ok-50 text-ok-700 border-[#CDE8D9]', warn: 'bg-warn-50 text-warn-700 border-[#F2DDB0]', solidCrimson: 'bg-crimson-600 text-white border-crimson-600',
};
export function Badge({ children, tone = 'neutral', dot }: { children: ReactNode; tone?: keyof typeof TONES; dot?: boolean }) {
  return <span className={cx('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap', TONES[tone])}>{dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}{children}</span>;
}
export const urgencyTone = (u: string) => (u === 'CRITICAL' ? 'solidCrimson' : u === 'HIGH' ? 'crimson' : 'neutral');
export const statusTone = (s: string) => ({ AWAITING_RESPONSE: 'warn', ACTIVE: 'forest', FULFILLED: 'ok', CLOSED: 'neutral', CANCELLED: 'neutral', AVAILABLE: 'ok', UNKNOWN: 'neutral', AWAY: 'warn', TEMPORARILY_UNAVAILABLE: 'warn' } as Record<string, string>)[s] ?? 'neutral';

export function PageHeader({ title, sub, actions, accent }: { title: string; sub?: ReactNode; actions?: ReactNode; accent?: 'crimson' | 'forest' }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        {accent && <div className={cx('mb-2 h-1 w-10 rounded-full', accent === 'crimson' ? 'bg-crimson-600' : 'bg-forest-600')} />}
        <h1 className="text-[28px] leading-tight font-semibold text-ink md:text-[32px]">{title}</h1>
        {sub && <p className="mt-1 max-w-2xl text-sm text-muted">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
export function Card({ children, className, pad = true }: { children: ReactNode; className?: string; pad?: boolean }) { return <div className={cx('card', pad && 'p-5', className)}>{children}</div>; }
export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) { return <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-lg font-semibold">{children}</h2>{right}</div>; }

export function Stat({ label, value, hint, tone, icon }: { label: string; value: ReactNode; hint?: ReactNode; tone?: 'crimson' | 'forest' | 'warn'; icon?: ReactNode }) {
  return (
    <div className="card p-4">
      <div className="flex items-start justify-between"><div className="text-xs font-medium text-muted">{label}</div>{icon && <div className={cx('rounded-md p-1.5', tone === 'crimson' ? 'bg-crimson-50 text-crimson-600' : tone === 'warn' ? 'bg-warn-50 text-warn-600' : 'bg-forest-50 text-forest-600')}>{icon}</div>}</div>
      <div className="mt-2 font-display text-[32px] leading-none font-semibold tabular-nums">{value}</div>
      {hint && <div className="mt-2 text-xs text-muted">{hint}</div>}
    </div>
  );
}
export function Skeleton({ className }: { className?: string }) { return <div className={cx('skeleton h-4', className)} aria-hidden />; }
export function PageSkeleton() { return <div className="space-y-4" role="status" aria-label="Loading"><Skeleton className="h-8 w-64" /><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}</div><Skeleton className="h-64" /></div>; }
export function Empty({ title, children, icon }: { title: string; children?: ReactNode; icon?: ReactNode }) {
  return <div className="flex flex-col items-center rounded-xl border border-dashed border-line bg-white/60 px-6 py-12 text-center">{icon && <div className="mb-3 text-slate-400">{icon}</div>}<div className="font-display text-lg font-semibold">{title}</div>{children && <div className="mt-1 max-w-md text-sm text-muted">{children}</div>}</div>;
}
export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  return <div className="rounded-xl border border-crimson-100 bg-crimson-50 p-5 text-sm text-crimson-800" role="alert"><div className="flex items-center gap-2 font-medium"><AlertTriangle size={16} />{(error as Error)?.message ?? 'Something went wrong'}</div>{retry && <button className="btn-ghost btn-sm mt-3" onClick={retry}>Try again</button>}</div>;
}
export function Spinner() { return <Loader2 className="animate-spin" size={16} aria-hidden />; }

export function Field({ label, children, hint, htmlFor }: { label: string; children: ReactNode; hint?: string; htmlFor?: string }) {
  return <div><label className="label" htmlFor={htmlFor}>{label}</label>{children}{hint && <p className="mt-1 text-xs text-muted">{hint}</p>}</div>;
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return; const prev = document.activeElement as HTMLElement | null;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); if (e.key === 'Tab' && ref.current) { const f = ref.current.querySelectorAll<HTMLElement>('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])'); if (!f.length) return; const first = f[0]!, last = f[f.length - 1]!; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } } };
    document.addEventListener('keydown', k); document.body.style.overflow = 'hidden'; setTimeout(() => ref.current?.querySelector<HTMLElement>('input,select,textarea,button')?.focus(), 30);
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = ''; prev?.focus(); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 backdrop-blur-[1px] sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className={cx('flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-pop sm:rounded-2xl', wide ? 'sm:max-w-2xl' : 'sm:max-w-md')}>
        <div className="flex items-center justify-between border-b border-line px-5 py-4"><h2 className="text-lg font-semibold">{title}</h2><button className="btn-quiet btn-sm !min-h-[36px] !px-2" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}
export function Confirm({ open, title, body, confirmLabel = 'Confirm', danger, onConfirm, onClose, busy }: { open: boolean; title: string; body: ReactNode; confirmLabel?: string; danger?: boolean; onConfirm: () => void; onClose: () => void; busy?: boolean }) {
  return <Modal open={open} onClose={onClose} title={title}><div className="text-sm text-slate-700">{body}</div><div className="mt-5 flex justify-end gap-2"><button className="btn-ghost" onClick={onClose}>Cancel</button><button className={danger ? 'btn-blood' : 'btn-primary'} onClick={onConfirm} disabled={busy}>{busy && <Spinner />}{confirmLabel}</button></div></Modal>;
}

type Toast = { id: number; kind: 'ok' | 'err' | 'info'; text: string };
const ToastCtx = createContext<{ push: (kind: Toast['kind'], text: string) => void }>({ push: () => {} });
export const useToast = () => { const { push } = useContext(ToastCtx); return { ok: (t: string) => push('ok', t), err: (t: string) => push('err', t), info: (t: string) => push('info', t) }; };
export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const push = useCallback((kind: Toast['kind'], text: string) => { const id = Date.now() + Math.random(); setList((l) => [...l, { id, kind, text }]); setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), 5000); }, []);
  return (
    <ToastCtx.Provider value={{ push }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {list.map((t) => <div key={t.id} className={cx('pointer-events-auto flex max-w-md items-start gap-2 rounded-lg px-4 py-3 text-sm shadow-pop', t.kind === 'err' ? 'bg-crimson-700 text-white' : t.kind === 'ok' ? 'bg-forest-700 text-white' : 'bg-ink text-white')}>{t.kind === 'err' ? <AlertTriangle size={16} className="mt-0.5 shrink-0" /> : t.kind === 'ok' ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <Info size={16} className="mt-0.5 shrink-0" />}<span>{t.text}</span></div>)}
      </div>
    </ToastCtx.Provider>
  );
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { id: T; label: string; badge?: ReactNode }[] }) {
  return <div role="tablist" className="-mx-1 mb-4 flex gap-1 overflow-x-auto px-1 pb-1">{items.map((i) => <button key={i.id} role="tab" aria-selected={value === i.id} onClick={() => onChange(i.id)} className={cx('inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-lg px-3.5 text-sm font-medium transition-colors', value === i.id ? 'bg-ink text-white' : 'text-muted hover:bg-sunken hover:text-ink')}>{i.label}{i.badge}</button>)}</div>;
}
export function Segments({ verified, confirmed, units }: { verified: number; confirmed: number; units: number }) {
  return (
    <div>
      <div className="flex gap-1" role="img" aria-label={`${verified} verified, ${confirmed} confirmed, ${Math.max(0, units - verified - confirmed)} remaining of ${units} units`}>
        {Array.from({ length: units }, (_, i) => <div key={i} className={cx('h-2.5 flex-1 rounded-full', i < verified ? 'bg-ok-600' : i < verified + confirmed ? 'bg-forest-500' : 'bg-line')} />)}
      </div>
      <div className="mt-1.5 flex gap-4 text-xs text-muted"><span><b className="text-ok-700">{verified}</b> verified</span><span><b className="text-forest-600">{confirmed}</b> confirmed</span><span><b className="text-ink">{Math.max(0, units - verified - confirmed)}</b> still needed</span></div>
    </div>
  );
}
export function DataTable({ head, children, empty }: { head: string[]; children: ReactNode; empty?: ReactNode }) {
  return <div className="card overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[560px]"><thead className="border-b border-line bg-sunken/60"><tr>{head.map((h) => <th key={h} className="th" scope="col">{h}</th>)}</tr></thead><tbody className="divide-y divide-line">{children}</tbody></table></div>{empty}</div>;
}
export const SyntheticTag = () => <span className="rounded border border-warn-600/30 bg-warn-50 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-warn-700 uppercase">Synthetic data</span>;
