import { useState } from 'react';
import type { CognitoUser } from 'amazon-cognito-identity-js';
import QRCode from 'qrcode';
import { useEffect } from 'react';
import { localDemo, signIn, submitTotp, setNewPassword, verifyEnrolment, useAuth, type LoginStep } from '../lib/auth';
import { Field, Spinner } from '../components/ui';
import { ShieldCheck, Droplets, Snowflake } from 'lucide-react';

export default function Login() {
  const { refresh } = useAuth();
  const [step, setStep] = useState<LoginStep | null>(null); const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [code, setCode] = useState('');
  const [newPw, setNewPw] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [qr, setQr] = useState('');
  useEffect(() => { if (step?.kind === 'mfaSetup') void QRCode.toDataURL(`otpauth://totp/FFI%20Sahayog:${encodeURIComponent(step.email)}?secret=${step.secret}&issuer=FFI%20Sahayog`, { margin: 1, width: 180 }).then(setQr); }, [step]);
  const run = async (fn: () => Promise<LoginStep>) => { setBusy(true); setErr(''); try { const s = await fn(); if (s.kind === 'done') await refresh(); else { setStep(s); setCode(''); } } catch (e: any) { setErr(e?.message ?? 'Sign-in failed'); } finally { setBusy(false); } };
  const user = step && step.kind !== 'done' ? (step as { user: CognitoUser }).user : null;
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-forest-700 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3"><img src="/ffi-logo.png" className="h-16 w-16 rounded-xl bg-white object-contain" alt="Fast Forward India" /><div><div className="font-display text-xl font-semibold">FFI Sahayog</div><div className="text-xs text-forest-200">Fast Forward India · IIT (ISM) Dhanbad</div></div></div>
        <div>
          <h1 className="font-display text-[44px] leading-[1.1] font-semibold">When campus goes home,<br />care doesn't stop.</h1>
          <p className="mt-5 max-w-md text-forest-100">One calm, reliable system for emergency blood coordination and winter essentials — built so no case goes unattended, no donor is called twice, and no blanket is promised twice.</p>
          <div className="mt-8 grid max-w-md gap-3 text-sm">
            <div className="flex gap-3 rounded-xl bg-white/10 p-3"><Droplets className="mt-0.5 shrink-0 text-crimson-200" size={18} /><span><b>Bloodline</b> — duty volunteers notified instantly, one donor reservation across every case, automatic coordinator escalation.</span></div>
            <div className="flex gap-3 rounded-xl bg-white/10 p-3"><Snowflake className="mt-0.5 shrink-0 text-forest-200" size={18} /><span><b>Winter Essentials</b> — transparent allocation of limited blankets, clothing and stationery.</span></div>
          </div>
        </div>
        <div className="text-xs text-forest-200">Synthetic demonstration environment — no real donor, patient or beneficiary data.</div>
      </section>
      <section className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2 lg:hidden"><img src="/ffi-logo.png" className="h-12 w-12 rounded-lg bg-white" alt="Fast Forward India" /><span className="font-display text-xl font-semibold">FFI Sahayog</span></div>
          {localDemo ? <div className="space-y-4">
            <h2 className="text-2xl font-semibold">Local sandbox</h2>
            <p className="text-sm text-muted">Choose a test account. Each tab can use a different account. Data resets when the local server stops.</p>
            {Object.entries((import.meta.env.VITE_LOCAL_ROLES as Record<string,string> | undefined) ?? {admin:'Admin', blood:'Bloodline coordinator', winter:'Winter coordinator', volunteer:'Volunteer'}).map(([key,label]) =>
              <button key={key} className="btn-ghost w-full" onClick={() => { sessionStorage.setItem('demoRole', key); window.location.replace('/'); }}>{label}</button>)}
          </div> : <>
          <h2 className="text-[26px] font-semibold">{!step ? 'Sign in' : step.kind === 'totp' ? 'Verification code' : step.kind === 'newPassword' ? 'Set a new password' : 'Set up your authenticator'}</h2>
          <p className="mt-1 text-sm text-muted">{!step ? 'Accounts are created by an FFI administrator. Multi-factor authentication is required.' : step.kind === 'totp' ? 'Enter the 6-digit code from your authenticator app.' : step.kind === 'newPassword' ? 'Choose a strong password (12+ characters, mixed case, number, symbol).' : 'Scan the QR code with an authenticator app, then enter the code it shows.'}</p>
          <form className="mt-6 space-y-4" onSubmit={(e) => { e.preventDefault(); if (!step) void run(() => signIn(email.trim(), pw)); else if (step.kind === 'totp') void run(() => submitTotp(step.user, code.trim())); else if (step.kind === 'newPassword') void run(() => setNewPassword(step.user, newPw)); else if (step.kind === 'mfaSetup') void run(() => verifyEnrolment(step.user, code.trim())); }}>
            {!step && <><Field label="Email" htmlFor="email"><input id="email" className="input" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field><Field label="Password" htmlFor="pw"><input id="pw" className="input" type="password" autoComplete="current-password" required value={pw} onChange={(e) => setPw(e.target.value)} /></Field></>}
            {step?.kind === 'newPassword' && <Field label="New password" htmlFor="np"><input id="np" className="input" type="password" autoComplete="new-password" minLength={12} required value={newPw} onChange={(e) => setNewPw(e.target.value)} /></Field>}
            {step?.kind === 'mfaSetup' && <div className="rounded-xl border border-line bg-white p-4 text-center">{qr && <img src={qr} alt="QR code for authenticator app" className="mx-auto h-[180px] w-[180px]" />}<div className="mt-2 text-[11px] break-all text-muted">Or enter manually: <span className="font-mono">{step.secret}</span></div></div>}
            {(step?.kind === 'totp' || step?.kind === 'mfaSetup') && <Field label="6-digit code" htmlFor="code"><input id="code" className="input text-center font-mono text-lg tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus /></Field>}
            {err && <div role="alert" className="rounded-lg bg-crimson-50 px-3 py-2 text-sm text-crimson-700">{err}</div>}
            <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner />}{!step ? 'Continue' : step.kind === 'newPassword' ? 'Save password' : 'Verify'}</button>
            {user && <button type="button" className="btn-quiet w-full" onClick={() => { setStep(null); setPw(''); }}>Start over</button>}
          </form>
          <p className="mt-8 flex items-start gap-2 text-xs text-muted"><ShieldCheck size={14} className="mt-0.5 shrink-0" />Access is enforced on the server for every request. Deactivated accounts lose access immediately.</p>
          </>}
        </div>
      </section>
    </div>
  );
}
