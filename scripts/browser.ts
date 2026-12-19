import { checkFixture } from './lib/fixtures';
// Use the production build with enrolled synthetic identities. Route ALL operational traffic to the local Lambda handler.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { preview } from 'vite';
import { totp } from './lib/totp';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright-core');
const origin = 'http://localhost:5173';
const api = JSON.parse(readFileSync('cdk-outputs.json', 'utf8')).SahayogApp.ApiUrl.replace(/\/$/, '');
assert.match(api, /^https:\/\/[a-z0-9]+\.execute-api\.ap-southeast-2\.amazonaws\.com$/);
const accounts = JSON.parse(readFileSync('.demo-secrets.json', 'utf8'));
for (const key of ['admin','vol1']) checkFixture(key,accounts[key]);
Object.assign(process.env, {
  VITEST: 'true',
  TABLE_NAME: 'SahayogTest',
  DEMO_MODE: 'true',
  HMAC_KEY: 'local-fixture',
  AWS_ENDPOINT_URL: 'http://127.0.0.1:18543',
  AWS_ACCESS_KEY_ID: 'localtest',
  AWS_SECRET_ACCESS_KEY: 'localtest',
});
const setup = await import('../tests/globalSetup');
await setup.default();
const { mkUser, mkDonor, setDuty } = await import('../tests/helpers');
const { setEffects } = await import('../backend/src/services/common');
setEffects({
  createSchedule: async () => {},
  invokeMailer: async () => {},
  cognitoCreate: async () => {
    throw Error('disabled');
  },
  cognitoSetEnabled: async () => {
    throw Error('disabled');
  },
});
const { handler } = await import('../backend/src/handlers/api');
const admin = await mkUser('ADMIN', ['BLOODLINE', 'WINTER'], 'Demo Admin', false, accounts.admin.sub),
  vol = await mkUser('VOLUNTEER', ['BLOODLINE', 'WINTER'], 'Demo Volunteer', false, accounts.vol1.sub);
await setDuty([vol]);
await mkDonor();
const server = await preview({
  root: 'frontend',
  configFile: false,
  preview: { port: 5173, host: 'localhost', strictPort: true },
});
const browser = await chromium.launch({ channel: 'chrome', headless: true });
let step = 'start';
const errors: string[] = [];
async function login(key: string, actor: any, width: number) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
  page.setDefaultTimeout(12000);
  page.on('pageerror', (e: any) => {
    errors.push(e.name);
    console.log('page error', e.name);
  });
  await page.route('**/*', async (route: any) => {
    const req = route.request(),
      u = new URL(req.url());
    if (u.origin === origin || u.hostname === 'cognito-idp.ap-southeast-2.amazonaws.com') return route.continue();
    if (u.origin !== api) return route.abort();
    if (u.pathname === '/me' && ['GET', 'OPTIONS'].includes(req.method())) return route.continue();
    const res: any = await handler({
      rawPath: u.pathname,
      body: req.postData(),
      queryStringParameters: Object.fromEntries(u.searchParams),
      requestContext: { http: { method: req.method() }, authorizer: { jwt: { claims: { sub: actor.id } } } },
    } as any);
    if (res.statusCode >= 400)
      console.log(
        'local API',
        req.method(),
        u.pathname.split('/')[1],
        res.statusCode,
        JSON.parse(res.body).error.code,
      );
    return route.fulfill({
      status: res.statusCode,
      body: res.body,
      headers: { 'content-type': 'application/json', 'access-control-allow-origin': origin },
    });
  });
  page.on('response', (r: any) => {
    if (r.url().endsWith('/me') || r.url().includes('cognito-idp')) console.log('identity response', r.status());
  });
  step = key + ' sign in';
  await page.goto(origin);
  await page.fill('#email', accounts[key].email);
  await page.fill('#pw', accounts[key].password);
  await page.getByText('Continue', { exact: true }).click();
  step = key + ' MFA';
  await page.getByText('Verification code', { exact: true }).waitFor();
  await page.fill('#code', totp(accounts[key].totpSecret));
  const me = page.waitForResponse((r: any) => r.url() === api + '/me' && r.request().method() === 'GET');
  await page.getByText('Verify', { exact: true }).click();
  const profile = (await (await me).json()).data;
  assert.equal(profile.role, actor.role);
  assert(profile.id === actor.id);
  if (key === 'vol1') assert(profile.modules.includes('WINTER'));
  await page.waitForURL(origin + '/');
  console.log(key, 'MFA and role passed');
  return page;
}
async function click(p: any, label: string) {
  step = label;
  await p.getByRole('button', { name: label, exact: true }).first().click();
}
async function action(p: any, label: string, values: any = {}) {
  await click(p, label);
  const form = p.getByRole('dialog');
  for (const [name, v] of Object.entries(values)) {
    const el = form.locator('[name="' + name + '"]');
    if (await el.evaluate((e: any) => e.tagName === 'SELECT')) await el.selectOption(v);
    else if (typeof v === 'boolean') await el.setChecked(v);
    else await el.fill(String(v));
  }
  await form.getByRole('button', { name: label, exact: true }).click();
  await form.waitFor({ state: 'hidden' });
}
try {
  const a = await login('admin', admin, 1366);
  const v = await login('vol1', vol, 390);
  step = 'mobile permissions';
  await v.goto(origin + '/volunteers');
  await v.getByText(/don.t have access/).waitFor();
  await a.goto(origin + '/bloodline/cases');
  await click(a, 'Register case');
  await a.fill('#units', '2');
  await a.fill('#h', 'Synthetic hospital');
  await a.fill('#a', 'Hirapur');
  await a.fill('#ap', '+910000000001');
  await click(a, 'Register & notify');
  await a.waitForURL('**/bloodline/cases/*');
  const url = a.url();
  await action(a, 'Escalate');
  await a.getByText(/Escalated ·/).waitFor();
  await v.goto(origin + '/notifications');
  await v.getByRole('link', { name: 'View case' }).first().click();
  await click(v, 'Accept case');
  await click(v, 'Claim donor');
  await action(v, 'Record outcome', { outcome: 'AGREED' });
  await action(v, 'External donor', {
    name: 'Demo External',
    phone: '+910000000009',
    source: 'PERSONAL',
    willing: true,
  });
  await a.goto(url);
  await action(a, 'Verify donation');
  await a.getByRole('img', { name: /1 verified/ }).waitFor();
  await action(a, 'Verify donation');
  await a.getByRole('img', { name: /2 verified/ }).waitFor();
  assert(await v.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log('Bloodline passed');
  await a.goto(origin + '/winter/communities');
  await action(a, 'Add community', {
    name: 'Demo Village',
    locality: 'North',
    families: 8,
    children: 3,
    lastSurveyDate: '2026-12-17',
  });
  await a.goto(origin + '/winter/inventory');
  await action(a, 'Add stock', { category: 'BLANKET', quantity: 12, reason: 'Synthetic collection' });
  await a.goto(origin + '/winter/requirements');
  await action(a, 'New requirement', {
    communityId: { label: 'Demo Village' },
    urgency: 'HIGH',
    requiredBy: '2026-12-20',
    category: 'BLANKET',
    quantity: 5,
  });
  await action(a, 'Approve requirement');
  await a.getByText('5 recommended', { exact: true }).waitFor();
  await action(a, 'Reserve stock', { quantity: 4 });
  await a.goto(origin + '/winter/tasks');
  await action(a, 'Assign task', { assigneeId: { label: 'Demo Volunteer' } });
  await v.goto(origin + '/winter/tasks');
  await click(v, 'Accept task');
  await action(v, 'Record delivery', { quantity: 2 });
  await action(v, 'Complete task');
  await a.reload();
  await click(a, 'Verify task');
  await a.getByText('Verified', { exact: true }).waitFor();
  console.log('Winter passed');
  await a.goto(origin + '/impact');
  await a.getByText('Verified units', { exact: true }).waitFor();
  await a.getByText('Essentials distributed', { exact: true }).waitFor();
  for (const metric of ['Verified units', 'Essentials distributed']) {
    const card = a.getByText(metric, { exact: true }).locator('..').locator('..');
    await card.getByText('2', { exact: true }).first().waitFor();
  }
  console.log('Impact totals passed');
  await a.goto(origin + '/bloodline/camps');
  await action(a, 'Record camp', { name: 'Demo history', venue: 'Campus', date: '2025-11-10', verifiedUnits: 1 });
  await click(a, 'Preview CSV');
  const csvDialog = a.getByRole('dialog');
  await csvDialog.locator('input[type=file]').setInputFiles({
    name: 'demo.csv', mimeType: 'text/csv',
    buffer: Buffer.from('name,phone,blood_group,donation_date,category,locality,consent\nSynthetic History,+910000000081,O+,2025-11-10,STUDENT,Campus,yes'),
  });
  await csvDialog.getByRole('button', { name: 'Preview CSV', exact: true }).click();
  await click(a, 'Confirm import');
  await a.getByText(/Imported .*1 donations/).waitFor();
  console.log('Camp import passed');
  for (const path of [
    '/impact',
    '/readiness',
    '/bloodline/donors',
    '/roster',
    '/volunteers',
    '/bloodline/banks',
    '/bloodline/camps',
    '/audit',
    '/settings',
  ]) {
    step = path;
    await a.goto(origin + path);
    await a.locator('main h1').first().waitFor();
    await a.waitForTimeout(500);
    assert(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await click(a, 'Sign out');
  await a.waitForURL('**/login');
  await a.reload();
  await a.locator('#email').waitFor();
  assert.equal(errors.length, 0);
  console.log('Session restoration, role guards and logout passed');
} catch (e: any) {
  console.error(
    'FAILED',
    step,
    e.name,
    String(e.stack).match(/browser.ts:\d+/)?.[0],
    String(e.message).includes('strict mode'),
  );
  process.exitCode = 1;
} finally {
  await browser.close();
  server.httpServer.closeAllConnections();
  server.httpServer.close();
}
