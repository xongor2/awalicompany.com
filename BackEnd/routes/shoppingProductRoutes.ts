import { Router } from 'express';
import { shoppingCatalog } from '../../DataBase/shoppingCatalog.ts';
import type { ShoppingProductInput } from '../../DataBase/models.ts';
import { asyncHandler } from '../middleware/asyncHandler.ts';
import { authMiddleware, AuthenticatedRequest } from '../middleware/authMiddleware.ts';

export const shoppingProductRouter = Router();

shoppingProductRouter.use(authMiddleware);
shoppingProductRouter.use((req: AuthenticatedRequest, res, next) => {
  if (!req.user?.pageAccess.includes('shopping-products')) {
    return res.status(403).json({ error: 'Your role does not have access to Shopping Products.' });
  }
  next();
});

const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const hasDatabaseCode = (error: unknown, code: string) =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === code;

function parseProduct(body: Record<string, unknown> = {}): ShoppingProductInput {
  const name = text(body.name);
  const categoryId = text(body.categoryId);
  const description = text(body.description);
  const { price, stockQuantity } = body;

  if (!name || name.length > 191) throw new Error('Enter a product name up to 191 characters.');
  if (!categoryId || categoryId.length > 64) throw new Error('Choose a product category.');
  if ((body.description !== undefined && typeof body.description !== 'string') || description.length > 3000) {
    throw new Error('Enter a description up to 3,000 characters.');
  }
  if (typeof price !== 'number' || !/^\d{1,10}(\.\d{1,2})?$/.test(String(price))) {
    throw new Error('Enter a valid USD price with up to two decimal places.');
  }
  if (typeof stockQuantity !== 'number' || !Number.isInteger(stockQuantity) || stockQuantity < 0 || stockQuantity > 4294967295) {
    throw new Error('Enter a valid whole number for stock quantity.');
  }
  return { name, categoryId, description, price, stockQuantity };
}

shoppingProductRouter.get('/', asyncHandler(async (_req, res) => res.json(await shoppingCatalog.list())));

shoppingProductRouter.post('/categories', asyncHandler(async (req, res) => {
  const name = text(req.body?.name);
  if (!name || name.length > 100) return res.status(400).json({ error: 'Enter a category name up to 100 characters.' });
  try {
    return res.status(201).json(await shoppingCatalog.createCategory(name));
  } catch (error) {
    if (hasDatabaseCode(error, 'ER_DUP_ENTRY')) return res.status(409).json({ error: 'A category with this name already exists.' });
    throw error;
  }
}));

const saveProduct = (editing: boolean) => asyncHandler(async (req, res) => {
  let input: ShoppingProductInput;
  try {
    input = parseProduct(req.body ?? {});
  } catch (error) {
    return res.status(400).json({ error: (error as Error).message });
  }

  try {
    const product = editing
      ? await shoppingCatalog.updateProduct(req.params.id, input)
      : await shoppingCatalog.createProduct(input);
    if (!product) return res.status(404).json({ error: 'Product not found.' });
    return res.status(editing ? 200 : 201).json(product);
  } catch (error) {
    if (hasDatabaseCode(error, 'ER_NO_REFERENCED_ROW_2')) return res.status(400).json({ error: 'Choose an existing category.' });
    throw error;
  }
});

shoppingProductRouter.post('/', saveProduct(false));
shoppingProductRouter.put('/:id', saveProduct(true));
