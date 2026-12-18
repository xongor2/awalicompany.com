import { randomUUID } from 'node:crypto';
import type { PaymentGatewayInput, PaymentGatewayTestResult } from '../../DataBase/models.ts';

export const waafiEndpoints = {
  live: 'https://api.waafipay.net/asm',
  sandbox: 'https://sandbox.waafipay.com/asm',
};

type PurchaseResult = Omit<PaymentGatewayTestResult, 'gateway'>;
const unknownMessage = 'Natiijada lama hubo. Hubi transaction-ka ka hor intaadan mar kale tijaabin.';

export async function testWaafiPurchase(credentials: PaymentGatewayInput, accountNo: string, amount: number): Promise<PurchaseResult> {
  const referenceId = `TEST-${randomUUID()}`;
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
          transactionInfo: { referenceId, invoiceId: 'TEST', amount: amount.toFixed(2), currency: 'USD', description: 'AW Ali Company connection test' },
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
      return { ok: true, unknown: false, state, message: 'Waa la ansixiyay.', transactionId, referenceId };
    }
    if (['DECLINED', 'REJECTED', 'CANCELLED', 'CANCELED', 'FAILED'].includes(state)) {
      return { ok: false, unknown: false, state, message: 'Lacag-bixinta lama ansixin.', transactionId, referenceId };
    }
    return unknown(transactionId);
  } catch {
    // A network failure may happen after a charge was approved. Never retry.
    return unknown();
  }
}
