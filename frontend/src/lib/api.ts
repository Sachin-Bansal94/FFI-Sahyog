import { getIdToken } from './auth';
export class ApiError extends Error { constructor(public status: number, public code: string, message: string, public details?: any) { super(message); } }
const BASE = import.meta.env.VITE_API_URL;
export async function api<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const token = await getIdToken();
  const payload = body === undefined ? undefined : JSON.stringify(body);
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: { ...(payload === undefined ? {} : { 'content-type': 'application/json' }), ...(token ? { authorization: token } : {}) },
      body: payload,
    });
  } catch (error) {
    if (method !== 'GET' || !(error instanceof TypeError)) throw error;
    throw new ApiError(0, 'NETWORK', navigator.onLine
      ? 'Could not reach Sahayog. Check your connection or site restrictions, then try again.'
      : 'You are offline. Reconnect to load updates.');
  }
  // A running sandbox hot-reloads the UI but retains its original Lambda handler.
  if (import.meta.env.DEV && BASE === '/local-api' && res.status === 404 && method === 'GET' && path.startsWith('/reports/')) {
    return api<T>('GET', '/analytics/' + path.slice('/reports/'.length));
  }
  let json: any = null; try { json = await res.json(); } catch { /* empty */ }
  if (!res.ok) throw new ApiError(res.status, json?.error?.code ?? (res.status === 401 ? 'UNAUTHORIZED' : 'ERROR'), json?.error?.message ?? json?.message ?? 'Request failed', json?.error?.details);
  return json.data as T;
}
export const get = <T = any>(p: string) => api<T>('GET', p);
export const post = <T = any>(p: string, b?: unknown) => api<T>('POST', p, b ?? {});
export const patch = <T = any>(p: string, b: unknown) => api<T>('PATCH', p, b);
export const put = <T = any>(p: string, b: unknown) => api<T>('PUT', p, b);
export const del = <T = any>(p: string) => api<T>('DELETE', p);
