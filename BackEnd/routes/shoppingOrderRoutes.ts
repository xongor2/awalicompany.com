import { Router } from 'express';
import { shoppingOrders, ShoppingOrderError } from '../../DataBase/shoppingOrders.ts';
import { shoppingOrderNotifications } from '../../DataBase/shoppingOrderNotifications.ts';
import { mobileMoneyProviders, shoppingPaymentStatuses, type ShopCheckoutDetails, type ShoppingOrderInput } from '../../DataBase/models.ts';
import { asyncHandler } from '../middleware/asyncHandler.ts';
import { authMiddleware, AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { isSingleEmail } from '../services/transactionalEmail.ts';
import { COMPANY_BUSINESS_ID, getLivePaymentCredentials, paymentKeyScope } from '../../DataBase/paymentGateways.ts';
import { decryptPaymentKey, paymentsReady } from '../services/paymentSecrets.ts';
import { normalizeWaafiWalletNumber, waafiPurchase } from '../services/waafi.ts';

export const shoppingOrderRouter = Router();
export const shopCheckoutRouter = Router();
export const shoppingOrderActivityRouter = Router();
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const walletUnavailable = 'Mobile money payments are unavailable right now. Please try again later.';

shoppingOrderActivityRouter.get('/notifications', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  res.set('Cache-Control', 'no-store');
  return res.json(await shoppingOrderNotifications.list(req.user!.id, req.user!.role === 'Admin'));
}));

shoppingOrderActivityRouter.put('/notifications/:id/read', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  if (!/^\d+$/.test(req.params.id) || !Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ error: 'Invalid notification.' });
  }
  await shoppingOrderNotifications.markRead(req.user!.id, id);
  return res.sendStatus(204);
}));

shoppingOrderActivityRouter.get('/my-orders', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  res.set('Cache-Control', 'no-store');
  return res.json(await shoppingOrders.listForCustomer(req.user!.id, req.user!.email));
}));

shoppingOrderActivityRouter.get('/billing', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  if (!req.user?.pageAccess.includes('shopping-billing')) {
    return res.status(403).json({ error: 'Your role does not have access to Billing.' });
  }
  res.set('Cache-Control', 'no-store');
  const customerId = req.user.role === 'Customer' ? req.user.id : undefined;
  return res.json(await shoppingOrders.listBillingTransactions(customerId));
}));

shoppingOrderActivityRouter.put('/billing/:id/status', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  if (req.user?.role !== 'Admin' || !req.user.pageAccess.includes('shopping-billing')) {
    return res.status(403).json({ error: 'Only an Admin with Billing access can record payment status.' });
  }
  const status = shoppingPaymentStatuses.find(value => value === req.body?.status);
  if (!status || !uuid.test(req.params.id)) return res.status(400).json({ error: 'Choose a valid transaction and payment status.' });
  try {
    if (!await shoppingOrders.recordPaymentStatus(req.params.id, status)) return res.status(404).json({ error: 'Transaction not found.' });
    return res.sendStatus(204);
  } catch (error) {
    if (error instanceof ShoppingOrderError) return res.status(409).json({ error: error.message });
    throw error;
  }
}));

shoppingOrderRouter.use(authMiddleware);
shoppingOrderRouter.use((req: AuthenticatedRequest, res, next) => {
  if (!req.user?.pageAccess.includes('shopping-orders')) {
    return res.status(403).json({ error: 'Your role does not have access to Shopping Orders.' });
  }
  next();
});

function parseOrder(body: unknown): ShoppingOrderInput | null {
  if (!body || typeof body !== 'object') return null;
  const { id, customerName, customerEmail, items } = body as Record<string, unknown>;
  if (typeof id !== 'string' || !uuid.test(id)) return null;
  if (typeof customerName !== 'string' || !customerName.trim() || customerName.trim().length > 191) return null;
  if (typeof customerEmail !== 'string' || !isSingleEmail(customerEmail.trim())) return null;
  if (!Array.isArray(items) || items.length < 1 || items.length > 50) return null;

  const productIds = new Set<string>();
  const parsedItems: ShoppingOrderInput['items'] = [];
  for (const item of items) {
    if (!item || typeof item !== 'object') return null;
    const { productId, quantity } = item as Record<string, unknown>;
    if (typeof productId !== 'string' || !uuid.test(productId)) return null;
    if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > 4294967295) return null;
    if (productIds.has(productId)) return null;
    productIds.add(productId);
    parsedItems.push({ productId, quantity });
  }
  return { id, customerName: customerName.trim(), customerEmail: customerEmail.trim(), items: parsedItems };
}

function parseCheckoutDetails(value: unknown): ShopCheckoutDetails | null {
  if (!value || typeof value !== 'object') return null;
  const { country, city, provider, phone } = value as Record<string, unknown>;
  if (typeof country !== 'string' || !country.trim() || country.trim().length > 100) return null;
  if (typeof city !== 'string' || !city.trim() || city.trim().length > 100) return null;
  const mobileProvider = mobileMoneyProviders.find(option => option === provider);
  if (!mobileProvider || typeof phone !== 'string' || phone.length > 32 || !/^\+?[\d ().-]+$/.test(phone.trim())) return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 6 || digits.length > 15) return null;
  return { country: country.trim(), city: city.trim(), provider: mobileProvider, phone: phone.trim() };
}

shopCheckoutRouter.use(authMiddleware, (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

shopCheckoutRouter.get('/wallet-payment', asyncHandler(async (req: AuthenticatedRequest, res) => {
  const id = req.query.order;
  if (id !== undefined && (typeof id !== 'string' || !uuid.test(id))) return res.status(400).json({ error: 'Invalid order reference.' });
  return res.json(await shoppingOrders.getWalletCheckout(req.user!.id, id));
}));

shopCheckoutRouter.post('/', asyncHandler(async (req: AuthenticatedRequest, res) => {
  const input = parseOrder({ ...req.body, customerEmail: req.user!.email });
  const billing = parseCheckoutDetails(req.body?.billing);
  const expectedTotalCents = req.body?.expectedTotalCents;
  if (!input || !billing || !Number.isSafeInteger(expectedTotalCents) || expectedTotalCents < 0 || expectedTotalCents > 999_999_999_999) {
    return res.status(400).json({ error: 'Check the billing information, mobile money number, and your cart.' });
  }
  const userId = req.user!.id;
  try {
    if (expectedTotalCents > 0) {
      const number = normalizeWaafiWalletNumber(billing.phone, billing.provider);
      if (!number) return res.status(400).json({ error: `Enter a valid ${billing.provider} mobile money number.` });
      billing.phone = number;
      const existing = await shoppingOrders.getWalletCheckout(userId, input.id);
      if (existing) return res.json(existing);
      const active = await shoppingOrders.getWalletCheckout(userId);
      if (active) return res.json(active);

      const gateway = await getLivePaymentCredentials(COMPANY_BUSINESS_ID);
      if (!gateway || !paymentsReady()) {
        return res.status(503).json({ error: walletUnavailable });
      }
      let apiKey: string;
      try {
        apiKey = decryptPaymentKey(gateway.encryptedApiKey, paymentKeyScope(COMPANY_BUSINESS_ID));
      } catch {
        return res.status(503).json({ error: walletUnavailable });
      }
      const { order, created } = await shoppingOrders.create(input, userId, {
        billing, expectedTotalCents, waafiMerchantUid: gateway.merchantUid,
      });
      if (created) {
        const result = await waafiPurchase({ merchantUid: gateway.merchantUid, apiUserId: gateway.apiUserId, apiKey, isLive: true },
          number, order.total, `ORDER-${order.id}`);
        await shoppingOrders.finishWalletCheckout(order.id, gateway.merchantUid, order.total,
          result.ok ? 'Paid' : result.unknown ? 'Unknown' : 'Rejected', result.transactionId);
      }
      const receipt = await shoppingOrders.getWalletCheckout(userId, order.id);
      if (!receipt) return res.status(409).json({ error: 'This order reference has already been used.' });
      return res.status(created ? 201 : 200).json(receipt);
    }
    const { order } = await shoppingOrders.create(input, userId, { billing, expectedTotalCents });
    return res.status(201).json({ id: order.id, status: order.status, total: order.total });
  } catch (error) {
    if (error instanceof ShoppingOrderError) return res.status(409).json({ error: error.message });
    console.error('[Checkout] Could not finalize the order.');
    return res.status(500).json({ error: 'We could not confirm the order. Check the payment status before trying again.' });
  }
}));

shoppingOrderRouter.get('/', asyncHandler(async (_req, res) => res.json(await shoppingOrders.list())));

shoppingOrderRouter.get('/:id', asyncHandler(async (req, res) => {
  const order = await shoppingOrders.getDetails(req.params.id);
  return order ? res.json(order) : res.status(404).json({ error: 'Order not found.' });
}));

shoppingOrderRouter.post('/', asyncHandler(async (req: AuthenticatedRequest, res) => {
  const input = parseOrder(req.body);
  if (!input) return res.status(400).json({ error: 'Enter the customer name and a valid email address, then select up to 50 different products with valid quantities.' });
  try {
    const { order } = await shoppingOrders.create(input, req.user!.id);
    return res.status(201).json(order);
  } catch (error) {
    if (error instanceof ShoppingOrderError) return res.status(409).json({ error: error.message });
    throw error;
  }
}));

shoppingOrderRouter.put('/:id/status', asyncHandler(async (req: AuthenticatedRequest, res) => {
  const status = req.body?.status;
  if (status !== 'Completed' && status !== 'Cancelled') return res.status(400).json({ error: 'Choose a valid order status.' });
  try {
    const verifiedNotCharged = req.user?.role === 'Admin' && req.body?.verifiedNotCharged === true;
    const order = await shoppingOrders.setStatus(req.params.id, status, verifiedNotCharged);
    return order ? res.json(order) : res.status(404).json({ error: 'Order not found.' });
  } catch (error) {
    if (error instanceof ShoppingOrderError) return res.status(409).json({ error: error.message });
    throw error;
  }
}));
