import { it, expect } from 'vitest';
import { notificationEmail, testNotification } from '../backend/src/lib/notificationEmail';
import { assignDuty } from '../backend/src/services/duty';
import { getItem, queryAll } from '../backend/src/lib/db';
import { K } from '../backend/src/lib/keys';
import { mkUser } from './helpers';

it('addresses a synthetic test only to the sender', () => {
  const address = 'demo@example.invalid';
  const { input } = testNotification(address);
  expect(input.FromEmailAddress).toBe('FFI Sahayog <demo@example.invalid>');
  expect(input.Destination).toEqual({ ToAddresses: [address] });
  expect(input.Content?.Simple?.Subject?.Data).toContain('no action required');
  expect(input.Content?.Simple?.Body?.Text?.Data).toContain('fictional');
  for (const bad of ['', address + ',another@example.invalid', address + '\r\nBcc:other@example.invalid']) {
    expect(() => testNotification(bad)).toThrow();
  }
});

it('renders safe HTML and text with matching destinations', () => {
  for (const [type, path] of Object.entries({
    CASE_ASSIGNED: '/bloodline/cases/demo',
    CASE_ESCALATED: '/bloodline/cases/demo',
    CASE_NOTIFIED: '/bloodline/cases/demo',
    DUTY_ASSIGNED: '/roster',
    TASK_ASSIGNED: '/winter/tasks',
  })) {
    const event = { type, caseId: 'demo', text: 'private detail', subject: '<img onerror=bad>' };
    const content = notificationEmail(
      'a@example.invalid',
      'b@example.invalid',
      event,
      'https://example.invalid',
    ).input.Content!.Simple!;
    for (const part of [content.Body!.Html!, content.Body!.Text!]) {
      expect(part.Data).toContain('https://example.invalid' + path);
      expect(part.Data).not.toMatch(/private detail|onerror/);
    }
  }
  const unsafe = notificationEmail(
    'a',
    'b',
    { type: 'CASE_NOTIFIED', caseId: '../evil' },
    'javascript:alert(1)',
  );
  expect(unsafe.input.Content?.Simple?.Body?.Html?.Data).not.toContain('href=');
});

it('queues a duty update once and refuses a Winter-only account', async () => {
  const coord = await mkUser('COORDINATOR'),
    vol = await mkUser('VOLUNTEER');
  const input = { userId: vol.id, date: '2030-01-01', period: 'MORNING' as const, backup: true };
  await assignDuty(coord, input);
  await assignDuty(coord, input);
  const rows = await queryAll<any>({ pk: 'USER#' + vol.id, skBegins: 'NOTIF#' });
  expect(rows).toHaveLength(1);
  expect(await getItem(K.outbox(rows[0].eventId + ':' + vol.id))).toMatchObject({
    status: 'PENDING',
    type: 'DUTY_ASSIGNED',
  });
  const other = await mkUser('VOLUNTEER', ['WINTER']);
  await expect(assignDuty(coord, { ...input, userId: other.id })).rejects.toThrow(/Bloodline/);
});
