import { it, expect } from 'vitest';
import { testNotification } from '../backend/src/lib/notificationEmail';

it('addresses a synthetic test only to the sender', () => {
  const address = 'demo@example.invalid';
  const {input} = testNotification(address);
  expect(input.FromEmailAddress).toBe('FFI Sahayog <demo@example.invalid>');
  expect(input.Destination).toEqual({ToAddresses:[address]});
  expect(input.Content?.Simple?.Subject?.Data).toContain('no action required');
  expect(input.Content?.Simple?.Body?.Text?.Data).toContain('fictional');
  for(const bad of ['',address+',another@example.invalid',address+'\r\nBcc:other@example.invalid']) {
    expect(()=>testNotification(bad)).toThrow();
  }
});
