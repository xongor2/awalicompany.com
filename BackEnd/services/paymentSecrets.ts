import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'dotenv';

function localPaymentSecret(): string | undefined {
  if (process.env.NODE_ENV === 'production') return undefined;
  try {
    return parse(readFileSync(path.join(process.cwd(), 'BackEnd', '.env'))).PAYMENTS_SECRET;
  } catch {
    return undefined;
  }
}

function paymentSecret(): Buffer | null {
  const value = (process.env.PAYMENTS_SECRET ?? localPaymentSecret() ?? '').trim();
  if (/^[0-9a-f]{64}$/i.test(value)) return Buffer.from(value, 'hex');
  if (/^[A-Za-z0-9+/]{43}=?$/.test(value)) {
    const key = Buffer.from(value, 'base64');
    if (key.length === 32) return key;
  }
  return null;
}

export function paymentsReady(): boolean {
  return paymentSecret() !== null;
}

export function encryptPaymentKey(value: string, scope: string): string {
  const secret = paymentSecret();
  if (!secret) throw new Error('Payment encryption is unavailable.');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', secret, iv);
  cipher.setAAD(Buffer.from(scope));
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map(part => part.toString('base64')).join('.');
}

export function decryptPaymentKey(value: string, scope: string): string {
  const secret = paymentSecret();
  if (!secret) throw new Error('Payment encryption is unavailable.');
  const [iv, tag, encrypted] = value.split('.').map(part => Buffer.from(part, 'base64'));
  const decipher = createDecipheriv('aes-256-gcm', secret, iv, { authTagLength: 16 });
  decipher.setAAD(Buffer.from(scope));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}
