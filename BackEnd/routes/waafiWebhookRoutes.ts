import { createHmac, timingSafeEqual } from 'node:crypto';
import express, { Router } from 'express';
import { shoppingOrders } from '../../DataBase/shoppingOrders.ts';
import { asyncHandler } from '../middleware/asyncHandler.ts';

export const waafiWebhookRouter = Router();

waafiWebhookRouter.post('/', express.raw({ type: 'application/json', limit: '32kb', inflate: false }), asyncHandler(async (req, res) => {
  if (!Buffer.isBuffer(req.body)) return res.sendStatus(415);
  let body;
  try { body = JSON.parse(req.body.toString('utf8')); } catch { return res.sendStatus(400); }
  if (!body || typeof body !== 'object') return res.sendStatus(400);
  // WaafiPay sends an unsigned connectivity probe when registering the endpoint.
  if (body.event === 'webhook.test') return res.sendStatus(200);

  const secret = process.env.WAAFIPAY_WEBHOOK_SECRET?.trim();
  if (!secret) return res.sendStatus(503);
  const timestamp = req.get('X-Webhook-Timestamp') ?? '';
  const eventId = req.get('X-Webhook-Event-Id') ?? '';
  const signature = req.get('X-Webhook-Signature') ?? '';
  if (!/^\d{10}$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300 ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(eventId) || !/^[a-f0-9]{64}$/.test(signature)) return res.sendStatus(401);
  const expected = createHmac('sha256', secret).update(`${timestamp}.${eventId}.`).update(req.body).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature, 'hex'))) return res.sendStatus(401);

  const payment = body.payment;
  const reference = typeof payment?.reference_id === 'string' ? payment.reference_id : '';
  if (!/^ORDER-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(reference) || typeof body.merchant_uid !== 'string' ||
    payment.currency !== 'USD' || (payment.payment_method != null && payment.payment_method !== 'MWALLET_ACCOUNT')) {
    return res.sendStatus(200);
  }
  const amount = typeof payment.amount === 'number' ? payment.amount : NaN;
  if (!Number.isFinite(amount) || amount <= 0 || Number(amount.toFixed(2)) !== amount) return res.sendStatus(200);
  const status = typeof payment.status === 'string' ? payment.status.toUpperCase() : '';
  const approved = body.event === 'authorization' && status === 'APPROVED';
  const declined = ['authorization', 'declined'].includes(body.event) && ['DECLINED', 'FAILED', 'CANCELLED'].includes(status);
  if (!approved && !declined) return res.sendStatus(200);
  const transactionId = typeof payment.transaction_id === 'string' ? payment.transaction_id : '';
  if (approved && (!/^[a-zA-Z0-9_.-]{1,100}$/.test(transactionId) || transactionId === '0')) return res.sendStatus(200);

  try {
    // Both the synchronous response and webhook use the same locked, idempotent transition.
    await shoppingOrders.finishWalletCheckout(reference.slice('ORDER-'.length), body.merchant_uid, amount, approved ? 'Paid' : 'Rejected', transactionId);
  } catch (error) {
    if (typeof error === 'object' && error && 'code' in error && error.code === 'ER_DUP_ENTRY') return res.sendStatus(409);
    console.error('[WaafiPay webhook] Could not update checkout status.');
    return res.sendStatus(503);
  }
  return res.sendStatus(200);
}));
