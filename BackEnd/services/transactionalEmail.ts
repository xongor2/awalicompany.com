import nodemailer from 'nodemailer';

let mailer: ReturnType<typeof nodemailer.createTransport> | undefined;
let warnedAboutConfiguration = false;

export function isSingleEmail(email: string): boolean {
  return email.length <= 191 && /^[^\s@,;<>"():\\[\]]+@[^\s@,;<>"():\\[\]]+\.[^\s@,;<>"():\\[\]]+$/.test(email);
}

function smtpSettings() {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT ?? '465');
  const sender = process.env.SMTP_USER?.trim();
  const password = process.env.SMTP_PASSWORD;
  if (!host || !sender || !password || (port !== 465 && port !== 587)) return null;
  return { host, port, sender, password };
}

export const isSmtpConfigured = () => smtpSettings() !== null;

export async function sendTransactionalEmail(message: {
  recipient: string;
  subject: string;
  text: string;
  messageId?: string;
  attachments?: { filename: string; content: Buffer; contentType: string }[];
}): Promise<boolean> {
  const settings = smtpSettings();
  if (!settings) {
    if (process.env.NODE_ENV === 'production' && !warnedAboutConfiguration) {
      console.warn('[Email] SMTP settings are incomplete or invalid.');
      warnedAboutConfiguration = true;
    }
    return false;
  }
  const { host, port, sender, password } = settings;

  mailer ??= nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port === 587,
    auth: { user: sender, pass: password },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });

  await mailer.sendMail({
    from: { name: 'AW Ali Company', address: sender },
    to: { name: '', address: message.recipient },
    subject: message.subject,
    text: message.text,
    messageId: message.messageId,
    attachments: message.attachments,
  });
  return true;
}
