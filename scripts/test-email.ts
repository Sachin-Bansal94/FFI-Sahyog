import { GetEmailIdentityCommand, SESv2Client } from '@aws-sdk/client-sesv2';
import { testNotification } from '../backend/src/lib/notificationEmail';

const address = process.env.SAHAYOG_TEST_EMAIL?.trim() ?? '';
const message = testNotification(address);
const ses = new SESv2Client({region:'ap-southeast-2', maxAttempts:1});
const identity = await ses.send(new GetEmailIdentityCommand({EmailIdentity:address}));
if (!identity.VerifiedForSendingStatus) {
  console.log('SES verification pending. No email sent.');
  process.exitCode = 1;
} else if (process.argv.includes('--send')) {
  await ses.send(message);
  console.log('SES accepted one synthetic self-test. Check the inbox for delivery.');
} else {
  console.log('Identity verified. Use --send for one self-test.');
}
