import { SendEmailCommand } from '@aws-sdk/client-sesv2';

export function notificationEmail(sender: string, recipient: string, subject: string, text: string) {
  return new SendEmailCommand({
    FromEmailAddress: 'FFI Sahayog <' + sender + '>',
    Destination: { ToAddresses: [recipient] },
    Content: { Simple: {
      Subject: { Data: '[FFI Sahayog] ' + subject },
      Body: { Text: { Data: text + '\n\nOpen FFI Sahayog to respond. This message contains no patient or contact details.\n(Synthetic demonstration deployment)' } },
    } },
  });
}

export function testNotification(address: string) {
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(address)) {
    throw Error('Provide one plain email address.');
  }
  return notificationEmail(address, address, 'Test notification - no action required',
    'This is a delivery test for volunteer alerts. The example below is fictional.\n\n' +
    'Bloodline demo: one unit of O+ requested in Dhanbad. No real donation is needed.');
}
