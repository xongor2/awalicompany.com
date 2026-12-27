import { randomUUID } from 'node:crypto';
import type { PaymentGatewayInput, PaymentGatewayTestResult, ShopCheckoutDetails } from '../../DataBase/models.ts';

export const waafiEndpoints = {
  live: 'https://api.waafipay.net/asm',
  sandbox: 'https://sandbox.waafipay.com/asm',
};

type PurchaseResult = Omit<PaymentGatewayTestResult, 'gateway'>;
const unknownMessage = 'Natiijada lama hubo. Hubi transaction-ka ka hor intaadan mar kale tijaabin.';
const walletPrefixes: Record<ShopCheckoutDetails['provider'], readonly string[]> = {
  'EVC Plus': ['61', '68', '77', '78'],
  ZAAD: ['63', '67', '73'],
  Sahal: ['60', '70', '72', '90'],
};

export async function testWaafiPurchase(credentials: PaymentGatewayInput, accountNo: string, amount: number): Promise<PurchaseResult> {
  return waafiPurchase(credentials, accountNo, amount, `TEST-${randomUUID()}`, true);
}

export function normalizeWaafiWalletNumber(input: string, provider: ShopCheckoutDetails['provider']): string | null {
  const phone = input.replace(/[\s().-]/g, '');
  const nationalNumber = /^(?:\+?252|0)?([1-9]\d{8})$/.exec(phone)?.[1];
  if (!nationalNumber || !walletPrefixes[provider].includes(nationalNumber.slice(0, 2))) return null;
  return `252${nationalNumber}`;
}

export async function waafiPurchase(credentials: PaymentGatewayInput, accountNo: string, amount: number, referenceId: string, test = false): Promise<PurchaseResult> {
  const unknown = (transactionId: string | null = null): PurchaseResult => ({
    ok: false, unknown: true, state: 'UNKNOWN', message: unknownMessage, transactionId, referenceId,
  });
  try {
    const response = await fetch(credentials.isLive ? waafiEndpoints.live : waafiEndpoints.sandbox, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(55_000),
      body: JSON.stringify({
        schemaVersion: '1.0',
        requestId: randomUUID(),
        timestamp: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
        channelName: 'WEB',
        serviceName: 'API_PURCHASE',
        serviceParams: {
          merchantUid: credentials.merchantUid,
          apiUserId: credentials.apiUserId,
          apiKey: credentials.apiKey,
          paymentMethod: 'MWALLET_ACCOUNT',
          payerInfo: { accountNo },
          transactionInfo: {
            referenceId, invoiceId: test ? 'TEST' : referenceId, amount: amount.toFixed(2), currency: 'USD',
            description: test ? 'AW Ali Company connection test' : `AW Ali Company order ${referenceId}`,
          },
        },
      }),
    });
    if (!response.ok) return unknown();
    const body = await response.json();
    const params = body?.params;
    const state = typeof params?.state === 'string' ? params.state.toUpperCase() : '';
    const rawId = String(params?.transactionId ?? '');
    const transactionId = /^[a-zA-Z0-9_.-]{1,100}$/.test(rawId) && rawId !== '0' ? rawId : null;
    if (params?.referenceId != null && params.referenceId !== referenceId) return unknown(transactionId);
    if (String(body?.responseCode) === '2001' && state === 'APPROVED') {
      if (params.txAmount != null && Number(params.txAmount) !== amount) return unknown(transactionId);
      if (!test && (!transactionId || params.referenceId !== referenceId || params.txAmount == null ||
        (params.currency != null && params.currency !== 'USD'))) return unknown(transactionId);
      return { ok: true, unknown: false, state, message: 'Waa la ansixiyay.', transactionId, referenceId };
    }
    if (['DECLINED', 'REJECTED', 'CANCELLED', 'CANCELED', 'FAILED'].includes(state) ||
      (!test && ['5301', '5308'].includes(String(body?.responseCode)))) {
      return { ok: false, unknown: false, state, message: 'Lacag-bixinta lama ansixin.', transactionId, referenceId };
    }
    return unknown(transactionId);
  } catch {
    // A network failure may happen after a charge was approved. Never retry.
    return unknown();
  }
}
