import { Router } from 'express';
import { shoppingOrders, ShoppingOrderError } from '../../DataBase/shoppingOrders.ts';
import type { ShoppingOrderInput } from '../../DataBase/models.ts';
import { asyncHandler } from '../middleware/asyncHandler.ts';
import { authMiddleware, AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { isSingleEmail } from '../services/transactionalEmail.ts';

export const shoppingOrderRouter = Router();
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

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

shoppingOrderRouter.get('/', asyncHandler(async (_req, res) => res.json(await shoppingOrders.list())));

shoppingOrderRouter.get('/:id', asyncHandler(async (req, res) => {
  const order = await shoppingOrders.getDetails(req.params.id);
  return order ? res.json(order) : res.status(404).json({ error: 'Order not found.' });
}));

shoppingOrderRouter.post('/', asyncHandler(async (req: AuthenticatedRequest, res) => {
  const input = parseOrder(req.body);
  if (!input) return res.status(400).json({ error: 'Enter the customer name and a valid email address, then select up to 50 different products with valid quantities.' });
  try {
    return res.status(201).json(await shoppingOrders.create(input, req.user!.id));
  } catch (error) {
    if (error instanceof ShoppingOrderError) return res.status(409).json({ error: error.message });
    throw error;
  }
}));

shoppingOrderRouter.put('/:id/status', asyncHandler(async (req, res) => {
  const status = req.body?.status;
  if (status !== 'Completed' && status !== 'Cancelled') return res.status(400).json({ error: 'Choose a valid order status.' });
  try {
    const order = await shoppingOrders.setStatus(req.params.id, status);
    return order ? res.json(order) : res.status(404).json({ error: 'Order not found.' });
  } catch (error) {
    if (error instanceof ShoppingOrderError) return res.status(409).json({ error: error.message });
    throw error;
  }
}));
