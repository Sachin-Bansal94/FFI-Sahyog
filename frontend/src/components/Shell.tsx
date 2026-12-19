import { NavLink, Outlet, useLocation, Link } from 'react-router-dom';
import { useEffect, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, BarChart3, Bell, Building2, CalendarDays, ClipboardList, Droplets, FlaskConical, Gauge, Home, LayoutDashboard, LogOut, Menu, Package, ScrollText, Settings, ShieldAlert, Snowflake, Truck, Users, UsersRound, X, Tent, Warehouse } from 'lucide-react';
import { useAuth, isCoord, hasMod, signOut } from '../lib/auth';
import { get } from '../lib/api';
import { cx } from './ui';

type Item = { to: string; label: string; icon: ReactNode; show: boolean };
export function Shell() {
  const { me } = useAuth(); const loc = useLocation(); const [open, setOpen] = useState(false); const [collapsed, setCollapsed] = useState(false);
  useEffect(() => setOpen(false), [loc.pathname]);
  const notif = useQuery({ queryKey: ['notifications'], queryFn: () => get<any[]>('/notifications'), refetchInterval: 30_000, enabled: !!me });
  const unread = (notif.data ?? []).filter((n) => !n.read).length;
  if (!me) return null;
  const bl = hasMod(me, 'BLOODLINE'), wi = hasMod(me, 'WINTER'), cb = isCoord(me, 'BLOODLINE'), cw = isCoord(me, 'WINTER'), staff = me.role !== 'VOLUNTEER';
  const groups: { title?: string; accent?: string; items: Item[] }[] = [
    { items: [{ to: '/', label: 'Overview', icon: <LayoutDashboard size={18} />, show: true }] },
    { title: 'Bloodline', accent: 'text-crimson-600', items: [
      { to: '/bloodline/cases', label: 'Blood Cases', icon: <Droplets size={18} />, show: bl }, { to: '/bloodline/escalated', label: 'Escalated Cases', icon: <ShieldAlert size={18} />, show: cb },
      { to: '/bloodline/donors', label: 'Donor Registry', icon: <Users size={18} />, show: cb }, { to: '/bloodline/camps', label: 'Blood Camps', icon: <Tent size={18} />, show: bl }, { to: '/bloodline/banks', label: 'Blood Banks', icon: <Building2 size={18} />, show: cb }] },
    { title: 'Winter Essentials', accent: 'text-forest-600', items: [
      { to: '/winter/communities', label: 'Communities', icon: <Home size={18} />, show: wi }, { to: '/winter/requirements', label: 'Requirements', icon: <ClipboardList size={18} />, show: wi },
      { to: '/winter/inventory', label: 'Inventory', icon: <Warehouse size={18} />, show: wi }, { to: '/winter/tasks', label: 'Distribution Tasks', icon: <Truck size={18} />, show: wi }] },
    { title: 'Organization', items: [
      { to: '/roster', label: 'Duty Roster', icon: <CalendarDays size={18} />, show: bl }, { to: '/notifications', label: 'Notifications', icon: <Bell size={18} />, show: true }, { to: '/volunteers', label: 'Volunteer Management', icon: <UsersRound size={18} />, show: me.role === 'ADMIN' }] },
    { title: 'Impact', items: [
      { to: '/impact', label: 'Impact & Analytics', icon: <BarChart3 size={18} />, show: staff }, { to: '/readiness', label: 'Winter Readiness', icon: <Snowflake size={18} />, show: staff && bl }] },
    { title: 'Administration', items: [{ to: '/audit', label: 'Audit Logs', icon: <ScrollText size={18} />, show: me.role === 'ADMIN' }, { to: '/settings', label: 'Organization Settings', icon: <Settings size={18} />, show: me.role === 'ADMIN' }] },
  ];
  void [Activity, FlaskConical, Gauge, Package];
  const nav = (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Main">
      {groups.map((g, gi) => { const items = g.items.filter((i) => i.show); if (!items.length) return null; return (
        <div key={gi}>{g.title && !collapsed && <div className={cx('mb-1.5 px-3 text-[11px] font-semibold tracking-wider uppercase', g.accent ?? 'text-muted')}>{g.title}</div>}
          <ul className="space-y-0.5">{items.map((i) => (
            <li key={i.to}><NavLink to={i.to} end={i.to === '/'} title={i.label} className={({ isActive }) => cx('flex min-h-[44px] items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors', isActive ? 'bg-forest-700 text-white' : 'text-slate-600 hover:bg-sunken hover:text-ink', collapsed && 'justify-center px-0')}>
              {i.icon}{!collapsed && <span className="flex-1">{i.label}</span>}{!collapsed && i.to === '/notifications' && unread > 0 && <span className="rounded-full bg-crimson-600 px-1.5 text-[11px] text-white">{unread}</span>}</NavLink></li>))}</ul></div>); })}
    </nav>
  );
  const brand = (
    <Link to="/" className="flex items-center gap-2.5 px-4 py-4"><img src="/ffi-logo.png" alt="Fast Forward India" className="h-10 w-10 shrink-0 object-contain" />{!collapsed && <div><div className="font-display text-[17px] leading-none font-semibold">FFI Sahayog</div><div className="mt-0.5 text-[10px] text-muted">Fast Forward India · IIT (ISM)</div></div>}</Link>
  );
  return (
    <div className="min-h-screen lg:flex">
      <aside className={cx('sticky top-0 hidden h-screen shrink-0 flex-col border-r border-line bg-white lg:flex', collapsed ? 'w-[72px]' : 'w-[260px]')}>
        {brand}{nav}
        <div className="border-t border-line p-3"><button className="btn-quiet btn-sm w-full" onClick={() => setCollapsed((c) => !c)} aria-label="Toggle sidebar"><Menu size={16} />{!collapsed && 'Collapse'}</button></div>
      </aside>
      {open && <div className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden" onClick={() => setOpen(false)}><aside className="flex h-full w-[280px] flex-col bg-white shadow-pop" onClick={(e) => e.stopPropagation()}><div className="flex items-center justify-between pr-2">{brand}<button className="btn-quiet btn-sm" onClick={() => setOpen(false)} aria-label="Close menu"><X size={18} /></button></div>{nav}</aside></div>}
      <div className="min-w-0 flex-1">
        {me.synthetic && <div className="border-b border-warn-600/20 bg-warn-50 px-4 py-1.5 text-center text-xs text-warn-700"><b>{import.meta.env.DEV && import.meta.env.VITE_LOCAL_DEMO === '1' ? 'Local sandbox' : 'Synthetic demonstration environment'}</b> — all donors, patients, volunteers and communities are fictional. {me.demoMode && 'Accelerated escalation timers enabled for admins.'}</div>}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-paper/90 px-4 py-2.5 backdrop-blur lg:px-8">
          <button className="btn-quiet btn-sm lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={20} /></button><Link to="/" className="mr-auto lg:hidden"><img src="/ffi-logo.png" className="h-9 w-9 rounded-md bg-white" alt="Fast Forward India home" /></Link><div className="hidden lg:block" />
          <div className="flex items-center gap-2">
            <Link to="/notifications" className="btn-quiet relative !px-2.5" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}><Bell size={18} />{unread > 0 && <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-crimson-600" />}</Link>
            <div className="hidden text-right sm:block"><div className="text-sm leading-tight font-medium">{me.name}</div><div className="text-[11px] leading-tight text-muted">{me.role === 'ADMIN' ? 'Administrator' : me.role === 'COORDINATOR' ? `Coordinator · ${me.modules.map((m) => (m === 'BLOODLINE' ? 'Bloodline' : 'Winter')).join(', ')}` : 'Volunteer'}</div></div>
            <button className="btn-quiet !px-2.5" onClick={signOut} aria-label="Sign out"><LogOut size={18} /></button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1280px] px-4 py-6 lg:px-8 lg:py-8"><Outlet /></main>
      </div>
    </div>
  );
}
