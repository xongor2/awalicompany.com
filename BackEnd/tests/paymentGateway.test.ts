import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import { createExpressApp } from '../app.ts';
import { dbConfig, query, closeMySQLPool } from '../../DataBase/mysql.ts';
import { db, initializeDatabase } from '../../DataBase/repository.ts';
import { COMPANY_BUSINESS_ID, getPaymentGateway, paymentKeyScope } from '../../DataBase/paymentGateways.ts';
import { decryptPaymentKey, encryptPaymentKey } from '../services/paymentSecrets.ts';
import { waafiEndpoints } from '../services/waafi.ts';

test('Hormuud settings and mocked purchase lifecycle', async () => {
  // Use only a disposable local database, with a unique test schema.
  assert.equal(dbConfig.host, '127.0.0.1');
  assert.match(dbConfig.database, /^awali_gateway_test(?:_[a-z0-9]+)?$/);
  const oldSecret = process.env.PAYMENTS_SECRET;
  const originalFetch = globalThis.fetch;
  const server = createExpressApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}/api/payment-gateway`;
  const testSecret = randomBytes(32).toString('hex');
  const firstKey = 'mock-only-first-api-key-1234';
  const replacementKey = 'mock-only-next-api-key-5678';
  let merchant = { merchantUid: 'M0910291', apiUserId: '1000416', apiKey: firstKey, isLive: true };
  let providerCalls = 0;
  let mode: 'approve' | 'decline' | 'unknown' | 'hold' = 'approve';
  let releaseHold: (() => void) | undefined;
  let notifyHold: (() => void) | undefined;

  try {
    await initializeDatabase();
    await initializeDatabase();
    await query("UPDATE roles SET page_access = JSON_ARRAY_APPEND(page_access, '$', 'payment-api') WHERE name = 'Customer' AND NOT JSON_CONTAINS(page_access, JSON_QUOTE('payment-api'))");
    for (const [id, role, status] of [['gateway-admin', 'Admin', 'Active'], ['gateway-admin-2', 'Admin', 'Active'], ['gateway-buyer', 'Customer', 'Active'], ['gateway-inactive', 'Admin', 'Inactive']]) {
      await query('INSERT INTO users (id, name, email, password_hash, password_salt, role, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [id, id, `${id}@example.invalid`, 'mock', 'mock', role, status]);
    }
    const admin = await db.createSession('gateway-admin');
    const admin2 = await db.createSession('gateway-admin-2');
    const buyer = await db.createSession('gateway-buyer');
    const inactive = await db.createSession('gateway-inactive');
    const request = async (method: string, token?: string, body?: unknown, suffix = '') => {
      const response = await originalFetch(base + suffix, {
        method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
      assert.equal(response.headers.get('cache-control'), token ? 'no-store' : null);
      return { status: response.status, body: await response.json() };
    };

    globalThis.fetch = async (url, options) => {
      providerCalls++;
      assert.equal(url, merchant.isLive ? waafiEndpoints.live : waafiEndpoints.sandbox);
      const payload = JSON.parse(String(options?.body));
      assert.equal(payload.serviceName, 'API_PURCHASE');
      assert.equal(payload.serviceParams.apiKey, merchant.apiKey);
      assert.equal(payload.serviceParams.merchantUid, merchant.merchantUid);
      assert.equal(payload.serviceParams.apiUserId, merchant.apiUserId);
      assert.equal(payload.serviceParams.payerInfo.accountNo, '252611234567');
      assert.equal(payload.serviceParams.transactionInfo.invoiceId, 'TEST');
      assert.equal(payload.serviceParams.transactionInfo.amount, '0.01');
      assert.match(payload.serviceParams.transactionInfo.referenceId, /^TEST-[a-f0-9-]{36}$/);
      if (mode === 'unknown') throw new Error('Mock network timeout');
      if (mode === 'hold') {
        notifyHold?.();
        await new Promise<void>(resolve => { releaseHold = resolve; });
      }
      return new Response(JSON.stringify({
        responseCode: '2001',
        params: { state: mode === 'decline' ? 'DECLINED' : 'APPROVED', transactionId: 'mock-transaction', referenceId: payload.serviceParams.transactionInfo.referenceId, txAmount: '0.01' },
      }), { status: 200 });
    };

    process.env.PAYMENTS_SECRET = '';
    assert.equal((await request('GET', admin)).body.ready, false);
    assert.equal((await request('PUT', admin, merchant)).status, 503);
    process.env.PAYMENTS_SECRET = testSecret;
    assert.equal((await request('GET')).status, 401);
    for (const token of [buyer, inactive]) {
      for (const [method, suffix] of [['GET', ''], ['PUT', ''], ['DELETE', ''], ['POST', '/test']]) {
        assert.equal((await request(method, token, method === 'GET' || method === 'DELETE' ? undefined : {}, suffix)).status, 403);
      }
    }
    assert.equal((await request('GET', admin)).body.gateway.connected, false);
    assert.equal((await request('PUT', admin, { ...merchant, apiKey: '' })).status, 400);
    assert.equal((await request('POST', admin, { accountNo: '0611234567', amount: 0.01 }, '/test')).status, 409);

    const otherScope = paymentKeyScope('different-business');
    const otherKey = 'mock-isolated-business-key-9999';
    await query('INSERT INTO payment_gateways (business_id, provider, merchant_uid, api_user_id, encrypted_api_key, api_key_tail, is_live) VALUES (?, ?, ?, ?, ?, ?, ?)',
      ['different-business', 'hormuud', 'M1234567', '7654321', encryptPaymentKey(otherKey, otherScope), '9999', true]);
    const saved = await request('PUT', admin, { ...merchant, merchantUid: ' M0910291 ', businessId: 'different-business' });
    assert.equal(saved.status, 200);
    assert.equal(saved.body.gateway.apiKeyTail, '1234');
    assert.equal(saved.body.gateway.verifiedAt, null);
    assert.ok(!JSON.stringify(saved.body).includes(firstKey));
    const [stored] = await query('SELECT encrypted_api_key FROM payment_gateways WHERE business_id = ?', [COMPANY_BUSINESS_ID]);
    assert.notEqual(stored.encrypted_api_key, firstKey);
    assert.equal(decryptPaymentKey(stored.encrypted_api_key, paymentKeyScope(COMPANY_BUSINESS_ID)), firstKey);
    assert.throws(() => decryptPaymentKey(stored.encrypted_api_key, otherScope));
    assert.deepEqual((await request('GET', admin2)).body.gateway, saved.body.gateway);
    assert.equal(providerCalls, 0);

    const testBody = { accountNo: '0611234567', amount: 0.01, expectedIsLive: true };
    assert.equal((await request('POST', admin, { ...testBody, amount: 0.001 }, '/test')).status, 400);
    assert.equal((await request('POST', admin, { ...testBody, expectedIsLive: false }, '/test')).status, 409);
    const approved = await request('POST', admin, testBody, '/test');
    assert.equal(approved.body.ok, true);
    assert.equal(approved.body.unknown, false);
    assert.ok(approved.body.gateway.verifiedAt);
    assert.equal(approved.body.transactionId, 'mock-transaction');
    const retained = await request('PUT', admin, { ...merchant, apiKey: '' });
    assert.equal(retained.body.gateway.verifiedAt, approved.body.gateway.verifiedAt);
    assert.equal(retained.body.gateway.apiKeyTail, '1234');
    merchant = { ...merchant, apiKey: replacementKey, isLive: false };
    const changed = await request('PUT', admin, merchant);
    assert.equal(changed.body.gateway.apiKeyTail, '5678');
    assert.equal(changed.body.gateway.verifiedAt, null);

    mode = 'decline';
    const sandboxBody = { ...testBody, expectedIsLive: false };
    const declined = await request('POST', admin, sandboxBody, '/test');
    assert.equal(declined.body.ok, false);
    assert.equal(declined.body.unknown, false);
    assert.equal(declined.body.gateway.verifiedAt, null);
    mode = 'unknown';
    const unknown = await request('POST', admin, sandboxBody, '/test');
    assert.equal(unknown.body.unknown, true);
    assert.match(unknown.body.referenceId, /^TEST-/);
    assert.equal(unknown.body.gateway.verifiedAt, null);
    assert.equal(providerCalls, 3);

    mode = 'hold';
    const started = new Promise<void>(resolve => { notifyHold = resolve; });
    const firstTest = request('POST', admin, sandboxBody, '/test');
    await started;
    assert.equal((await request('POST', admin2, sandboxBody, '/test')).status, 409);
    assert.equal((await request('DELETE', admin2)).status, 409);
    releaseHold?.();
    const held = await firstTest;
    assert.equal(held.body.ok, true);
    assert.ok(held.body.gateway.verifiedAt);
    assert.equal(providerCalls, 4);
    assert.equal((await request('DELETE', admin)).body.gateway.connected, false);
    const isolated = await getPaymentGateway('different-business');
    assert.equal(isolated.connected && isolated.apiKeyTail, '9999');
    const [orders] = await query('SELECT COUNT(*) AS count FROM shopping_orders');
    assert.equal(orders.count, 0);
  } finally {
    releaseHold?.();
    globalThis.fetch = originalFetch;
    if (oldSecret === undefined) delete process.env.PAYMENTS_SECRET;
    else process.env.PAYMENTS_SECRET = oldSecret;
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await closeMySQLPool();
  }
});

test('checkout uses one WaafiPay gateway for EVC Plus, ZAAD and Sahal', async () => {
  assert.equal(dbConfig.host, '127.0.0.1');
  assert.match(dbConfig.database, /^awali_gateway_test(?:_[a-z0-9]+)?$/);
  const originalFetch = globalThis.fetch;
  const oldEncryptionSecret = process.env.PAYMENTS_SECRET;
  process.env.PAYMENTS_SECRET = randomBytes(32).toString('hex');
  const server = createExpressApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}/api`;

  try {
    await initializeDatabase();
    for (const [id, role] of [['wallet-admin', 'Admin'], ['wallet-buyer', 'Customer'], ['wallet-other', 'Customer']]) {
      await query('INSERT INTO users (id, name, email, password_hash, password_salt, role, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [id, id, `${id}@example.invalid`, 'mock', 'mock', role, 'Active']);
    }
    const admin = await db.createSession('wallet-admin');
    const buyer = await db.createSession('wallet-buyer');
    const other = await db.createSession('wallet-other');
    const request = (path: string, method: string, token: string, body?: unknown) => originalFetch(base + path, {
      method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const merchant = { merchantUid: 'M1234567', apiUserId: '1234567', apiKey: 'checkout-mock-api-key-1234567', isLive: true };
    assert.equal((await request('/payment-gateway', 'PUT', admin, merchant)).status, 200);
    const categoryId = randomUUID(), productId = randomUUID();
    await query('INSERT INTO shopping_product_categories (id, name) VALUES (?, ?)', [categoryId, 'Wallet checkout test']);
    await query('INSERT INTO shopping_products (id, category_id, name, description, price, stock_quantity) VALUES (?, ?, ?, ?, ?, ?)',
      [productId, categoryId, 'Test product', '', '0.05', 8]);
    const order = (provider = 'EVC Plus', phone = '0611234567') => ({
      id: randomUUID(), customerName: 'Test Buyer', items: [{ productId, quantity: 1 }], expectedTotalCents: 5,
      billing: { country: 'Somalia', city: 'Mogadishu', provider, phone },
    });
    const submit = (body: ReturnType<typeof order>) => request('/shop/checkout', 'POST', buyer, body);
    const status = async (id: string, token = buyer) => (await request(`/shop/checkout/wallet-payment?order=${id}`, 'GET', token)).json();
    const stock = async () => (await query<{ stock_quantity: number }[]>('SELECT stock_quantity FROM shopping_products WHERE id = ?', [productId]))[0].stock_quantity;
    let response: 'approve' | 'reject' | 'timeout' | 'expired' | 'unreachable' = 'approve';
    let providerCalls = 0;
    let expectedAccount = '252611234567';
    globalThis.fetch = async (url, options) => {
      assert.equal(url, waafiEndpoints.live);
      providerCalls++;
      const { serviceName, serviceParams } = JSON.parse(String(options?.body));
      assert.equal(serviceName, 'API_PURCHASE');
      assert.equal(serviceParams.paymentMethod, 'MWALLET_ACCOUNT');
      assert.equal(serviceParams.payerInfo.accountNo, expectedAccount);
      assert.equal(serviceParams.apiKey, merchant.apiKey);
      assert.equal(serviceParams.transactionInfo.amount, '0.05');
      assert.match(serviceParams.transactionInfo.description, /^AW Ali Company order /);
      if (response === 'timeout') throw new Error('simulated deadline');
      if (response === 'expired') return Response.json({ responseCode: '5309' });
      if (response === 'unreachable') throw new TypeError('fetch failed', { cause: { code: 'ENOTFOUND' } });
      return Response.json({ responseCode: '2001', params: {
        state: response === 'approve' ? 'APPROVED' : 'DECLINED',
        referenceId: serviceParams.transactionInfo.referenceId, txAmount: '0.05', transactionId: `mock-${providerCalls}`,
      } });
    };
    const changedPrice = { ...order(), expectedTotalCents: 6 };
    assert.equal((await submit(changedPrice)).status, 409);
    assert.equal((await submit(order('ZAAD'))).status, 400);
    assert.equal(providerCalls, 0);
    const first = order();
    const results = await Promise.all([submit(first), submit(first)]);
    for (const result of results) assert.ok(result.ok);
    assert.equal(providerCalls, 1);
    assert.equal((await status(first.id)).status, 'Completed');
    assert.equal((await status(first.id)).walletPayment, 'Paid');
    assert.equal(await status(first.id, other), null);
    assert.equal(await stock(), 7);
    const billing = await (await request('/shopping/billing', 'GET', admin)).json();
    assert.ok(billing.some((record: { id: string; status: string; waafiReference?: string }) =>
      record.id === first.id && record.status === 'Paid' && record.waafiReference === `ORDER-${first.id}`));
    assert.equal((await request(`/shopping/billing/${first.id}/status`, 'PUT', admin, { status: 'Rejected' })).status, 409);

    response = 'reject';
    expectedAccount = '252631234567';
    const declined = order('ZAAD', '+252 63 123 4567');
    assert.equal((await (await submit(declined)).json()).walletPayment, 'Rejected');
    assert.equal((await status(declined.id)).status, 'Cancelled');
    assert.equal(await stock(), 7);

    const orderDetails = async (id: string) => (await request(`/shopping/orders/${id}`, 'GET', admin)).json();
    assert.equal((await orderDetails(first.id)).waafiPayment.status, 'Paid');
    const queued = await query<{ order_status: string }[]>('SELECT order_status FROM shopping_order_emails WHERE order_id = ?', [first.id]);
    assert.deepEqual(queued.map(row => row.order_status), ['Paid']);

    response = 'approve';
    for (const [provider, phone, normalized] of [
      ['ZAAD', '631234567', '252631234567'],
      ['Sahal', '252901234567', '252901234567'],
    ]) {
      expectedAccount = normalized;
      const checkout = await submit(order(provider, phone));
      assert.equal(checkout.status, 201);
      const receipt = await checkout.json();
      assert.equal(receipt.status, 'Completed');
      assert.equal(receipt.walletPayment, 'Paid');
    }
    assert.equal(await stock(), 5);

    response = 'timeout';
    expectedAccount = '252901234567';
    const unconfirmed = order('Sahal', '0901234567');
    assert.equal((await (await submit(unconfirmed)).json()).walletPayment, 'VerificationPending');
    assert.deepEqual((await orderDetails(unconfirmed.id)).waafiPayment, {
      reference: `ORDER-${unconfirmed.id}`, status: 'Pending', canCancelAfterVerification: true,
    });
    assert.equal((await request(`/shopping/orders/${unconfirmed.id}/status`, 'PUT', admin, { status: 'Completed' })).status, 409);
    response = 'approve';
    expectedAccount = '252611234567';
    const newOrder = order();
    const newPayment = await submit(newOrder);
    assert.equal(newPayment.status, 201);
    const newReceipt = await newPayment.json();
    assert.equal(newReceipt.id, newOrder.id);
    assert.equal(newReceipt.walletPayment, 'Paid');
    assert.equal((await (await submit(unconfirmed)).json()).id, unconfirmed.id);
    assert.equal((await status(unconfirmed.id)).walletPayment, 'VerificationPending');
    assert.equal(await stock(), 3);
    const cancel = (id: string, verifiedNotCharged: boolean) =>
      request(`/shopping/orders/${id}/status`, 'PUT', admin, { status: 'Cancelled', verifiedNotCharged });
    assert.equal((await cancel(first.id, true)).status, 409);
    assert.equal((await cancel(unconfirmed.id, false)).status, 409);
    const cancellations = await Promise.all([cancel(unconfirmed.id, true), cancel(unconfirmed.id, true)]);
    for (const result of cancellations) assert.equal(result.status, 200);
    assert.equal((await status(unconfirmed.id)).walletPayment, 'Rejected');
    assert.equal(await (await request('/shop/checkout/wallet-payment', 'GET', buyer)).json(), null);
    assert.equal(await stock(), 4);
    for (const failure of ['expired', 'unreachable'] as const) {
      response = failure;
      const failedOrder = order();
      const receipt = await (await submit(failedOrder)).json();
      assert.equal(receipt.status, 'Cancelled');
      assert.equal(receipt.walletPayment, 'Rejected');
      assert.equal(await stock(), 4);
    }
    await query('UPDATE shopping_products SET price = 0 WHERE id = ?', [productId]);
    const free = await (await submit({ ...order('ZAAD', '0631234567'), expectedTotalCents: 0 })).json();
    assert.equal(free.status, 'Pending');
    assert.equal(free.walletPayment, undefined);
    assert.equal((await orderDetails(free.id)).waafiPayment, undefined);
    assert.equal(providerCalls, 8);
  } finally {
    globalThis.fetch = originalFetch;
    if (oldEncryptionSecret === undefined) delete process.env.PAYMENTS_SECRET;
    else process.env.PAYMENTS_SECRET = oldEncryptionSecret;
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await closeMySQLPool();
  }
});
