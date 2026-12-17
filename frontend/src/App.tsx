import { Navigate, Route, Routes } from 'react-router-dom';
import { lazy, Suspense, type ReactNode } from 'react';
import { useAuth, isCoord, hasMod } from './lib/auth';
import { Shell } from './components/Shell';
import { PageSkeleton, Empty } from './components/ui';
import Login from './pages/Login';
import Overview from './pages/Overview';
import { CasesPage } from './pages/Cases';
import CaseWorkspace from './pages/CaseWorkspace';

const Donors = lazy(() => import('./pages/Donors'));
const Camps = lazy(() => import('./pages/Camps'));
const Banks = lazy(() => import('./pages/Banks'));
const Roster = lazy(() => import('./pages/Roster'));
const Volunteers = lazy(() => import('./pages/Volunteers'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Impact = lazy(() => import('./pages/Impact'));
const Readiness = lazy(() => import('./pages/Readiness'));
const Winter = lazy(() => import('./pages/Winter'));
const Admin = lazy(() => import('./pages/Admin'));

function Guard({ ok, children }: { ok: boolean; children: ReactNode }) { return ok ? <>{children}</> : <Empty title="You don't have access to this page">Ask an administrator if you need access.</Empty>; }
export function App() {
  const { me, loading } = useAuth();
  if (loading) return <div className="p-8"><PageSkeleton /></div>;
  return (
    <Routes>
      <Route path="/login" element={me ? <Navigate to="/" replace /> : <Login />} />
      <Route element={me ? <Shell /> : <Navigate to="/login" replace />}>
        <Route index element={<Overview />} />
        <Route path="/bloodline/cases" element={<Guard ok={hasMod(me, 'BLOODLINE')}><CasesPage /></Guard>} />
        <Route path="/bloodline/escalated" element={<Guard ok={isCoord(me, 'BLOODLINE')}><CasesPage escalated /></Guard>} />
        <Route path="/bloodline/cases/:id" element={<Guard ok={hasMod(me, 'BLOODLINE')}><CaseWorkspace /></Guard>} />
        <Route path="/bloodline/donors" element={<Guard ok={isCoord(me, 'BLOODLINE')}><Suspense fallback={<PageSkeleton />}><Donors /></Suspense></Guard>} />
        <Route path="/bloodline/camps" element={<Guard ok={hasMod(me, 'BLOODLINE')}><Suspense fallback={<PageSkeleton />}><Camps /></Suspense></Guard>} />
        <Route path="/bloodline/banks" element={<Guard ok={isCoord(me, 'BLOODLINE')}><Suspense fallback={<PageSkeleton />}><Banks /></Suspense></Guard>} />
        <Route path="/roster" element={<Guard ok={hasMod(me, 'BLOODLINE')}><Suspense fallback={<PageSkeleton />}><Roster /></Suspense></Guard>} />
        <Route path="/notifications" element={<Suspense fallback={<PageSkeleton />}><Notifications /></Suspense>} />
        <Route path="/volunteers" element={<Guard ok={me?.role === 'ADMIN'}><Suspense fallback={<PageSkeleton />}><Volunteers /></Suspense></Guard>} />
        <Route path="/impact" element={<Guard ok={me?.role !== 'VOLUNTEER'}><Suspense fallback={<PageSkeleton />}><Impact /></Suspense></Guard>} />
        <Route path="/readiness" element={<Guard ok={me?.role !== 'VOLUNTEER' && hasMod(me, 'BLOODLINE')}><Suspense fallback={<PageSkeleton />}><Readiness /></Suspense></Guard>} />
        <Route path="/winter/:section" element={<Guard ok={hasMod(me, 'WINTER')}><Suspense fallback={<PageSkeleton />}><Winter /></Suspense></Guard>} />
        <Route path="/audit" element={<Guard ok={me?.role === 'ADMIN'}><Suspense fallback={<PageSkeleton />}><Admin kind="audit" /></Suspense></Guard>} />
        <Route path="/settings" element={<Guard ok={me?.role === 'ADMIN'}><Suspense fallback={<PageSkeleton />}><Admin kind="settings" /></Suspense></Guard>} />
        <Route path="*" element={<Empty title="Page not found" />} />
      </Route>
    </Routes>
  );
}
