import { randomUUID } from 'node:crypto';
import type { PaymentGatewayInput, PaymentGatewayTestResult, ShopCheckoutDetails } from '../../DataBase/models.ts';

export const waafiEndpoints = {
  live: 'https://api.waafipay.net/asm',
  sandbox: 'https://sandbox.waafipay.com/asm',
};

type PurchaseResult = Omit<PaymentGatewayTestResult, 'gateway'>;
const unknownMessage = 'Natiijada lama hubo. Hubi transaction-ka ka hor intaadan mar kale tijaabin.';
const declinedStates = ['DECLINED', 'REJECTED', 'CANCELLED', 'CANCELED', 'FAILED'];
const knownStates = ['APPROVED', 'PENDING', 'PROCESSING', ...declinedStates];
const rejectedResponseCodes = ['5301', '5306', '5307', '5308', '5309'];
const connectionErrorCodes = ['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_SOCKET'];
const connectionNotEstablished = ['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'UND_ERR_CONNECT_TIMEOUT'];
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
  const environment = credentials.isLive ? 'live' : 'sandbox';
  const unknown = (reason: string, transactionId: string | null = null, details: Record<string, string | number> = {}): PurchaseResult => {
    console.warn('[WaafiPay] Unconfirmed purchase', { environment, referenceId, reason, ...details });
    return { ok: false, unknown: true, state: 'UNKNOWN', message: unknownMessage, transactionId, referenceId };
  };
  let receivedResponse = false;
  try {
    const response = await fetch(waafiEndpoints[environment], {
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
    receivedResponse = true;
    if (!response.ok) return unknown('http-error', null, { httpStatus: response.status });
    const body = await response.json();
    const params = body?.params;
    const state = typeof params?.state === 'string' ? params.state.toUpperCase() : '';
    const responseCode = String(body?.responseCode ?? '');
    const errorCode = String(body?.errorCode ?? '');
    const responseMessage = typeof body?.responseMsg === 'string' ? body.responseMsg : '';
    const details = {
      responseCode: /^\d{4}$/.test(responseCode) ? responseCode : 'unrecognized',
      ...(/^(?:0|E\d{4,6})$/.test(errorCode) ? { errorCode } : {}),
      ...(/^RCS_[A-Z]+(?:_[A-Z]+)*$/.test(responseMessage) && responseMessage.length <= 64 ? { responseMessage } : {}),
      state: knownStates.includes(state) ? state : 'unrecognized',
    };
    const rawId = String(params?.transactionId ?? '');
    const transactionId = /^[a-zA-Z0-9_.-]{1,100}$/.test(rawId) && rawId !== '0' ? rawId : null;
    if (params?.referenceId != null && params.referenceId !== referenceId) return unknown('reference-mismatch', transactionId, details);
    if (responseCode === '2001' && state === 'APPROVED') {
      if (params.txAmount != null && Number(params.txAmount) !== amount) return unknown('amount-mismatch', transactionId, details);
      if (!test && (!transactionId || params.referenceId !== referenceId || params.txAmount == null ||
        (params.currency != null && params.currency !== 'USD'))) return unknown('incomplete-or-invalid-approval', transactionId, details);
      return { ok: true, unknown: false, state, message: 'Waa la ansixiyay.', transactionId, referenceId };
    }
    if (declinedStates.includes(state) || (!test && !state && !transactionId && rejectedResponseCodes.includes(responseCode))) {
      console.warn('[WaafiPay] Unsuccessful purchase', { environment, referenceId, ...details });
      return { ok: false, unknown: false, state, message: 'Lacag-bixinta lama ansixin.', transactionId, referenceId };
    }
    return unknown('unexpected-response', transactionId, details);
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') return unknown('timeout');
    if (error instanceof SyntaxError) return unknown('invalid-json');
    const cause = error instanceof Error ? error.cause : null;
    const code = cause && typeof cause === 'object' && 'code' in cause ? cause.code : null;
    if (!test && !receivedResponse && typeof code === 'string' && connectionNotEstablished.includes(code)) {
      console.warn('[WaafiPay] Connection not established', { environment, referenceId, connectionCode: code });
      return { ok: false, unknown: false, state: 'FAILED', message: 'Xiriirka lacag-bixinta lama samayn.', transactionId: null, referenceId };
    }
    // Transport errors after a request may leave a charge unconfirmed.
    return unknown('request-error', null, typeof code === 'string' && connectionErrorCodes.includes(code) ? { connectionCode: code } : {});
  }
}
