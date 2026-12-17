import { Router } from 'express';
import { shoppingCatalog } from '../../DataBase/shoppingCatalog.ts';
import type { PublicShopCatalog, ShoppingProductInput } from '../../DataBase/models.ts';
import { MAX_PRODUCT_GALLERY_IMAGES, MAX_PRODUCT_GALLERY_IMAGE_LENGTH, MAX_PRODUCT_THUMBNAIL_LENGTH } from '../../DataBase/shoppingProductMedia.ts';
import { asyncHandler } from '../middleware/asyncHandler.ts';
import { authMiddleware, AuthenticatedRequest } from '../middleware/authMiddleware.ts';

export const shoppingProductRouter = Router();
export const publicShopRouter = Router();

const getProductGallery = asyncHandler(async (req, res) => {
  const gallery = await shoppingCatalog.getGallery(req.params.id);
  if (!gallery) return res.status(404).json({ error: 'Product not found.' });
  return res.json(gallery);
});

publicShopRouter.get('/products', asyncHandler(async (_req, res) => {
  const { products, categories } = await shoppingCatalog.list();
  const catalog: PublicShopCatalog = {
    products: products.map(({ stockQuantity, ...product }) => ({
      ...product,
      inStock: stockQuantity > 0,
      availableQuantity: stockQuantity,
    })),
    categories,
  };
  return res.json(catalog);
}));

publicShopRouter.get('/products/:id/gallery', getProductGallery);

shoppingProductRouter.use(authMiddleware);
shoppingProductRouter.use((req: AuthenticatedRequest, res, next) => {
  if (!req.user?.pageAccess.includes('shopping-products')) {
    return res.status(403).json({ error: 'Your role does not have access to Shopping Products.' });
  }
  next();
});

const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const isValidPrice = (value: unknown): value is number =>
  typeof value === 'number' && /^\d{1,10}(\.\d{1,2})?$/.test(String(value));
const hasDatabaseCode = (error: unknown, code: string) =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === code;

function isProductImage(value: unknown, maxLength: number): value is string {
  if (typeof value !== 'string' || value.length > maxLength) return false;
  const prefix = /^data:image\/(jpeg|png|webp);base64,/.exec(value);
  if (!prefix) return false;
  const encoded = value.slice(prefix[0].length);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) || encoded.length % 4 !== 0) return false;
  const bytes = Buffer.from(encoded, 'base64');
  if (prefix[1] === 'jpeg') return bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  if (prefix[1] === 'png') return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
}

function parseProduct(body: Record<string, unknown>, editing: boolean): ShoppingProductInput {
  const name = text(body.name);
  const categoryId = text(body.categoryId);
  const description = text(body.description);
  const { price, originalPrice, stockQuantity, thumbnail, gallery } = body;

  if (!name || name.length > 191) throw new Error('Enter a product name up to 191 characters.');
  if (!categoryId || categoryId.length > 64) throw new Error('Choose a product category.');
  if ((body.description !== undefined && typeof body.description !== 'string') || description.length > 3000) {
    throw new Error('Enter a description up to 3,000 characters.');
  }
  if (!isValidPrice(price)) {
    throw new Error('Enter a valid USD price with up to two decimal places.');
  }
  if (originalPrice != null && (!isValidPrice(originalPrice) || originalPrice <= price)) {
    throw new Error('Original price must be greater than current price and have up to two decimal places.');
  }
  if (typeof stockQuantity !== 'number' || !Number.isInteger(stockQuantity) || stockQuantity < 0 || stockQuantity > 4294967295) {
    throw new Error('Enter a valid whole number for stock quantity.');
  }
  if ((!editing || thumbnail !== undefined) && !isProductImage(thumbnail, MAX_PRODUCT_THUMBNAIL_LENGTH)) {
    throw new Error('Choose a valid JPG, PNG, or WebP thumbnail.');
  }
  if (gallery !== undefined && (!Array.isArray(gallery) || gallery.length > MAX_PRODUCT_GALLERY_IMAGES ||
    !gallery.every(image => isProductImage(image, MAX_PRODUCT_GALLERY_IMAGE_LENGTH)))) {
    throw new Error(`The gallery accepts up to ${MAX_PRODUCT_GALLERY_IMAGES} valid JPG, PNG, or WebP photos.`);
  }
  return { name, categoryId, description, price, originalPrice, stockQuantity, thumbnail: thumbnail as string | undefined, gallery };
}

shoppingProductRouter.get('/', asyncHandler(async (_req, res) => res.json(await shoppingCatalog.list())));

shoppingProductRouter.get('/:id/gallery', getProductGallery);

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
    input = parseProduct(req.body ?? {}, editing);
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

shoppingProductRouter.delete('/:id', asyncHandler(async (req, res) => {
  await shoppingCatalog.deleteProduct(req.params.id);
  return res.sendStatus(204);
}));
