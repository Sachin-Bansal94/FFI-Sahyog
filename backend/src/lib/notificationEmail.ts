import { SendEmailCommand } from '@aws-sdk/client-sesv2';

// Use fixed copy in both message parts. Volunteer-entered details stay behind sign-in.
const templates = {
  CASE_NOTIFIED: [
    'Bloodline',
    'A blood request needs a response',
    'You are on duty. Check the deadline and accept or decline the request in Sahayog.',
    'View case',
    '/bloodline/cases',
  ],
  CASE_ASSIGNED: [
    'Bloodline',
    'A coordinator assigned you a case',
    'Review the request and let the team know whether you can help.',
    'View case',
    '/bloodline/cases',
  ],
  CASE_ESCALATED: [
    'Bloodline',
    'A case needs coordinator attention',
    'No volunteer has accepted yet. Check current coverage and coordinate the next step.',
    'Review escalation',
    '/bloodline/escalated',
  ],
  DUTY_ASSIGNED: [
    'Bloodline',
    'Your duty roster has changed',
    'Review your shift and update your availability if you cannot cover it.',
    'Check roster',
    '/roster',
  ],
  TASK_ASSIGNED: [
    'Winter Essentials',
    'A delivery is assigned to you',
    'Check the reserved items and accept your assignment before starting distribution.',
    'Review deliveries',
    '/winter/tasks',
  ],
  TEST: [
    'Delivery test',
    'Test notification - no action required',
    'This example is fictional. Your FFI Sahayog email test has reached this inbox.',
    'Open Sahayog',
    '/',
  ],
  GENERAL: [
    'Volunteer update',
    'You have an update in Sahayog',
    'Sign in to check your latest notifications.',
    'View notifications',
    '/notifications',
  ],
} as const;

type Event = { type?: string; caseId?: string; urgency?: string };
const escapeHtml = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export function notificationEmail(
  sender: string,
  recipient: string,
  event: Event,
  origin = process.env.FRONTEND_ORIGIN,
) {
  const type =
    event.type && Object.hasOwn(templates, event.type) ? (event.type as keyof typeof templates) : 'GENERAL';
  const [module, title, body, action, path] = templates[type];
  const urgent = type === 'CASE_ESCALATED' || event.urgency === 'CRITICAL';
  const badge = urgent ? 'Urgent' : event.urgency === 'HIGH' ? 'High priority' : '';
  const color = urgent ? '#a32835' : '#15594e';
  const demo = type === 'TEST' || process.env.DEMO_MODE !== 'false';
  const notice = demo
    ? 'Synthetic demonstration only. No real assistance is needed.'
    : 'Open Sahayog to check the current status. Keep case information private.';
  const base = origin && /^https:\/\/[a-z0-9.-]+\/?$/i.test(origin) ? origin.replace(/\/$/, '') : '';
  const link =
    base &&
    base +
      (type.startsWith('CASE_') && event.caseId && /^[a-z0-9_-]+$/i.test(event.caseId)
        ? '/bloodline/cases/' + event.caseId
        : path);
  const label = [module, badge].filter(Boolean).join(' / ');
  const subject = (demo ? '[Demo] ' : '') + '[FFI Sahayog] ' + (badge ? badge + ' - ' : '') + title;
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:#f5f3ed;color:#183c38;font:16px/1.55 Arial,sans-serif">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:22px 12px">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:570px;background:white;border:1px solid #deded5;border-radius:16px">
      <tr><td style="background:#183c38;border-radius:16px 16px 0 0;padding:22px 26px;color:white">
        ${base ? '<img width="48" height="48" alt="" src="' + escapeHtml(base) + '/ffi-logo.png" style="vertical-align:middle;border-radius:8px;margin-right:12px;background:white">' : ''}
        <strong style="font: bold 24px Georgia,serif">FFI Sahayog</strong></td></tr>
      <tr><td style="padding:26px">
        <strong style="color:${color};font-size:13px;letter-spacing:1px;text-transform:uppercase">${label}</strong>
        <h1 style="font: bold 28px/1.2 Georgia,serif;margin:12px 0">${title}</h1>
        <p>${body}</p>
        ${link ? '<a href="' + escapeHtml(link) + '" style="display:inline-block;padding:13px 22px;color:white;background:' + color + ';border-radius:8px;font-weight:bold;text-decoration:none">' + action + '</a>' : ''}
        <p style="font-size:14px;color:#536361;margin:22px 0 0">${notice}</p>
      </td></tr><tr><td style="padding:16px 26px;border-top:1px solid #deded5;font-size:13px">Fast Forward India &middot; IIT (ISM) Dhanbad</td></tr>
    </table></td></tr></table></body></html>`;
  return new SendEmailCommand({
    FromEmailAddress: 'FFI Sahayog <' + sender + '>',
    Destination: { ToAddresses: [recipient] },
    Content: {
      Simple: {
        Subject: { Data: subject },
        Body: {
          Html: { Data: html },
          Text: {
            Data: [label, title, body, link, notice, 'Fast Forward India / IIT (ISM) Dhanbad']
              .filter(Boolean)
              .join('\n\n'),
          },
        },
      },
    },
  });
}

export function testNotification(address: string) {
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(address))
    throw Error('Provide one plain email address.');
  return notificationEmail(address, address, { type: 'TEST' });
}
