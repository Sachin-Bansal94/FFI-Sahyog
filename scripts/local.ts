import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import { createLocalTable } from '../tests/globalSetup';

const tools = join(tmpdir(), 'ffi-assess-ddb-1217');
const home = resolve(process.env.DYNAMODB_LOCAL_HOME || tools);
const bundled = join(tools, 'runtime/jdk4py/java-runtime/bin/java.exe');
const java = existsSync(bundled) ? bundled : 'java';
const team = process.argv.includes('--team');
const preview = process.argv.includes('--preview');
const port = team ? 5176 : preview ? 5175 : 5174;
const dbPort = team ? 18546 : preview ? 18545 : 18544;
const endpoint = 'http://127.0.0.1:' + dbPort;
const origin = 'http://127.0.0.1:' + port;
const root = process.cwd();
if (!existsSync(join(home, 'DynamoDBLocal.jar'))) {
  throw Error('Set DYNAMODB_LOCAL_HOME to the folder containing DynamoDBLocal.jar. See docs/TESTING.md.');
}
Object.assign(process.env, {
  AWS_REGION: 'ap-southeast-2',
  REGION: 'ap-southeast-2',
  AWS_EC2_METADATA_DISABLED: 'true',
  AWS_ACCESS_KEY_ID: 'localtest',
  AWS_SECRET_ACCESS_KEY: 'localtest',
  AWS_IGNORE_CONFIGURED_ENDPOINT_URLS: 'false',
  AWS_ENDPOINT_URL: endpoint,
  AWS_ENDPOINT_URL_DYNAMODB: endpoint,
  TABLE_NAME: 'SahayogLocal',
  SAHAYOG_LOCAL: team ? 'team' : preview ? 'preview' : '1',
  DEMO_MODE: 'true',
  HMAC_KEY: randomUUID(),
});
delete process.env.VITEST;
const db = spawn(
  java,
  [
    '-Djava.library.path=./DynamoDBLocal_lib',
    '-jar',
    'DynamoDBLocal.jar',
    '-inMemory',
    '-sharedDb',
    '-port',
    String(dbPort),
    '-disableTelemetry',
  ],
  { cwd: home, windowsHide: true, stdio: 'inherit' },
);
process.once('exit', () => db.kill());
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => process.exit(0));
db.once('exit', () => {
  console.error('Local database stopped. Check Java and port ' + dbPort + '.');
  process.exit(1);
});
for (let i = 0; i < 60; i++) {
  try {
    await fetch(endpoint);
    break;
  } catch {
    if (i === 59) throw Error('Local database did not start');
    await delay(500);
  }
}
await createLocalTable(team ? 'team' : preview ? 'preview' : 'sandbox');
const { doc } = await import('../backend/src/lib/db');
const target = await doc.config.endpoint?.();
if (target?.hostname !== '127.0.0.1' || target.port !== dbPort) throw Error('Refusing a nonlocal database');
const { mkUser, mkDonor } = await import('../tests/helpers');
const { setEffects } = await import('../backend/src/services/common');
const { handler } = await import('../backend/src/handlers/api');
const { handler: escalate } = await import('../backend/src/handlers/escalation');
const { assignDuty } = await import('../backend/src/services/duty');
const { istDate, istPeriod } = await import('../backend/src/lib/clock');
setEffects({
  async createSchedule(caseId, at) {
    if (at < Date.now()) return; // Historical seed cases are already resolved.
    setTimeout(
      () => void escalate({ caseId }).catch(() => console.error('Local escalation failed')),
      Math.max(1, at - Date.now()),
    );
  },
  async invokeMailer() {},
  async cognitoCreate() {
    return randomUUID();
  },
  async cognitoSetEnabled() {},
});
const { USERS } = await import('./lib/fixtures');
const empty = process.argv.includes('--empty');
const roles = new Map<string, string>();
const members = new Map<string, Awaited<ReturnType<typeof mkUser>>>();
const labels: Record<string, string> = {};
const aliases: Record<string, string> = { coordBlood: 'blood', coordWinter: 'winter', vol1: 'volunteer' };
for (const fixture of USERS) {
  if (empty && !['admin', 'coordBlood', 'coordWinter', 'vol1'].includes(fixture.key)) continue;
  const member = await mkUser(fixture.role, [...fixture.modules], fixture.name, fixture.role === 'ADMIN');
  const key = aliases[fixture.key] ?? fixture.key;
  members.set(fixture.key, member);
  roles.set(key, member.id);
  const scope =
    fixture.modules.length === 2 ? 'Both modules' : fixture.modules[0] === 'WINTER' ? 'Winter' : 'Bloodline';
  labels[key] =
    member.role === 'ADMIN'
      ? 'Admin'
      : member.name + ' / ' + scope + (member.role === 'COORDINATOR' ? ' coordinator' : ' volunteer');
}
const admin = members.get('admin')!;
const volunteer = members.get('vol1')!;
if (empty) {
  await assignDuty(admin, { date: istDate(), period: istPeriod(), userId: volunteer.id, backup: false });
  await mkDonor({ name: 'Demo Donor', bloodGroup: 'O+' });
} else {
  await (await import('./local-seed')).seedSandbox(admin, volunteer);
  await (await import('./lib/winter-demo')).populateDemo(members);
}

process.chdir(join(root, 'frontend'));
const server = await createServer({
  configFile: false,
  envFile: false,
  define: {
    'import.meta.env.VITE_LOCAL_ROLES': JSON.stringify(labels),
    'import.meta.env.VITE_LOCAL_DEMO': JSON.stringify('1'),
    'import.meta.env.VITE_API_URL': JSON.stringify('/local-api'),
  },
  server: {
    host: '127.0.0.1',
    port,
    strictPort: true,
    cors: false,
    fs: { allow: [process.cwd(), join(root, 'node_modules'), join(root, 'shared/src')] },
  },
  plugins: [
    react(),
    {
      name: 'local-sandbox',
      transformIndexHtml(html) {
        return html.replace(/<link [^>]*https:\/\/fonts\.[^>]+>/g, '');
      },
      configureServer(vite) {
        vite.middlewares.use('/local-api', async (req, res) => {
          if (
            req.headers.host !== new URL(origin).host ||
            (req.headers.origin && req.headers.origin !== origin)
          ) {
            res.writeHead(403).end();
            return;
          }
          try {
            const url = new URL(req.url || '/', origin);
            const sub = roles.get(req.headers.authorization || '');
            let body = '';
            req.setEncoding('utf8');
            for await (const chunk of req) {
              body += chunk;
              if (body.length > 2000000) {
                res.writeHead(413).end();
                return;
              }
            }
            const result = await handler({
              rawPath: url.pathname,
              body,
              queryStringParameters: Object.fromEntries(url.searchParams),
              requestContext: { http: { method: req.method }, authorizer: { jwt: { claims: { sub } } } },
            } as any);
            if (typeof result === 'string') throw Error('Unexpected response');
            res.writeHead(result.statusCode || 200, {
              'content-type': 'application/json',
              'cache-control': 'no-store',
            });
            res.end(result.body);
          } catch {
            res.writeHead(500).end();
          }
        });
      },
    },
  ],
});
await server.listen();
console.log('Local sandbox ready at ' + origin + ' | Ctrl+C stops the server and resets the demo.');
