import { sendTransactionalEmail } from './transactionalEmail.ts';
const accountUrl = 'https://awalicompany.com/';

export async function sendWelcomeEmail(user: { name: string; email: string }): Promise<void> {
  const firstName = user.name.trim().split(/\s+/, 1)[0] || 'there';
  await sendTransactionalEmail({
    recipient: user.email,
    subject: 'Welcome to AW Ali Company!',
    text: [
      `Hi ${firstName},`,
      'Welcome to AW Ali Company! Your account is ready. Sign in to browse our products and keep track of your orders.',
      `Sign in to your account: ${accountUrl}`,
      'If you have any questions, just reply to this email. We’re happy to help.',
      'Best,\nThe AW Ali Company Team',
    ].join('\n\n'),
  });
}
