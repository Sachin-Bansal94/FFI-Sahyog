import { CognitoUserPool, CognitoUser, AuthenticationDetails, CognitoUserSession } from 'amazon-cognito-identity-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { get } from './api';

export const localDemo = import.meta.env.DEV && import.meta.env.VITE_LOCAL_DEMO === '1';
const pool = localDemo ? null : new CognitoUserPool({ UserPoolId: import.meta.env.VITE_USER_POOL_ID, ClientId: import.meta.env.VITE_CLIENT_ID });
export type Me = { id: string; name: string; email: string; role: 'ADMIN' | 'COORDINATOR' | 'VOLUNTEER'; modules: ('BLOODLINE' | 'WINTER')[]; demoMode: boolean; synthetic: boolean };

export function getIdToken(): Promise<string | null> {
  if (localDemo) return Promise.resolve(sessionStorage.getItem("demoRole"));
  return new Promise((resolve) => {
    const u = pool?.getCurrentUser(); if (!u) return resolve(null);
    u.getSession((err: Error | null, s: CognitoUserSession | null) => resolve(!err && s?.isValid() ? s.getIdToken().getJwtToken() : null));
  });
}
export type LoginStep =
  | { kind: 'done' } | { kind: 'totp'; user: CognitoUser } | { kind: 'newPassword'; user: CognitoUser }
  | { kind: 'mfaSetup'; user: CognitoUser; secret: string; email: string };

/** Drives the Cognito challenge sequence: password → (new password) → (TOTP enrolment) → TOTP code. */
export function signIn(email: string, password: string): Promise<LoginStep> {
  return new Promise((resolve, reject) => {
    const user = new CognitoUser({ Username: email, Pool: pool! });
    user.authenticateUser(new AuthenticationDetails({ Username: email, Password: password }), {
      onSuccess: () => resolve({ kind: 'done' }), onFailure: reject,
      totpRequired: () => resolve({ kind: 'totp', user }), newPasswordRequired: () => resolve({ kind: 'newPassword', user }),
      mfaSetup: () => user.associateSoftwareToken({ associateSecretCode: (secret) => resolve({ kind: 'mfaSetup', user, secret, email }), onFailure: reject }),
    });
  });
}
export const submitTotp = (user: CognitoUser, code: string) => new Promise<LoginStep>((resolve, reject) => user.sendMFACode(code, { onSuccess: () => resolve({ kind: 'done' }), onFailure: reject }, 'SOFTWARE_TOKEN_MFA'));
export const setNewPassword = (user: CognitoUser, pw: string) => new Promise<LoginStep>((resolve, reject) => user.completeNewPasswordChallenge(pw, {}, {
  onSuccess: () => resolve({ kind: 'done' }), onFailure: reject,
  mfaSetup: () => user.associateSoftwareToken({ associateSecretCode: (secret) => resolve({ kind: 'mfaSetup', user, secret, email: user.getUsername() }), onFailure: reject }), totpRequired: () => resolve({ kind: 'totp', user }) }));
export const verifyEnrolment = (user: CognitoUser, code: string) => new Promise<LoginStep>((resolve, reject) => user.verifySoftwareToken(code, 'My device', { onSuccess: () => resolve({ kind: 'done' }), onFailure: reject }));
export function signOut() { if (localDemo) sessionStorage.removeItem("demoRole"); pool?.getCurrentUser()?.signOut(); window.location.assign('/login'); }

type Ctx = { me: Me | null; loading: boolean; refresh: () => Promise<void> };
const AuthCtx = createContext<Ctx>({ me: null, loading: true, refresh: async () => {} });
export const useAuth = () => useContext(AuthCtx);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null); const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => { try { if (await getIdToken()) setMe(await get<Me>('/me')); else setMe(null); } catch { setMe(null); } finally { setLoading(false); } }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  const v = useMemo(() => ({ me, loading, refresh }), [me, loading, refresh]);
  return <AuthCtx.Provider value={v}>{children}</AuthCtx.Provider>;
}
export const isCoord = (me: Me | null, m: 'BLOODLINE' | 'WINTER') => !!me && (me.role === 'ADMIN' || (me.role === 'COORDINATOR' && me.modules.includes(m)));
export const hasMod = (me: Me | null, m: 'BLOODLINE' | 'WINTER') => !!me && (me.role === 'ADMIN' || me.modules.includes(m));
