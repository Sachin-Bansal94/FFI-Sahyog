import { ENV } from './env';
import { getToken } from './token';
const call = async (tok: string | null, method: string, path: string, body?: unknown) => {
  const r = await fetch(ENV.apiUrl + path, { method, headers: { ...(tok ? { authorization: tok } : {}), 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let j: any; try { j = JSON.parse(t); } catch { j = t; } return { status: r.status, body: j };
};
const [admin, vol] = [await getToken('admin'), await getToken('vol1')];
const show = (l: string, r: any) => console.log(l.padEnd(34), r.status);
show('no token GET /me', await call(null, 'GET', '/me'));
show('admin GET /me', await call(admin, 'GET', '/me'));
show('volunteer GET /me', await call(vol, 'GET', '/me'));
show('volunteer GET /users (forbidden)', await call(vol, 'GET', '/users'));
show('admin GET /users', await call(admin, 'GET', '/users'));
show('volunteer POST /donors (forbidden)', await call(vol, 'POST', '/donors', { name: 'x' }));
show('admin bad body -> validation', await call(admin, 'POST', '/duty', { date: 'bad' }));
