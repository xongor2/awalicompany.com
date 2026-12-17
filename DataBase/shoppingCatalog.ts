import { randomUUID } from 'node:crypto';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import type { ShoppingCatalog, ShoppingProduct, ShoppingProductCategory, ShoppingProductInput } from './models.ts';
import { query } from './mysql.ts';

interface ProductRow extends RowDataPacket {
  id: string;
  category_id: string;
  name: string;
  description: string;
  price: string;
  original_price: string | null;
  stock_quantity: number;
  thumbnail: string | null;
}

const productColumns = 'id, category_id, name, description, price, original_price, stock_quantity, thumbnail';

const toProduct = (row: ProductRow): ShoppingProduct => ({
  id: row.id,
  categoryId: row.category_id,
  name: row.name,
  description: row.description,
  price: Number(row.price),
  originalPrice: row.original_price === null ? null : Number(row.original_price),
  stockQuantity: row.stock_quantity,
  thumbnail: row.thumbnail,
});

async function getProduct(id: string): Promise<ShoppingProduct | null> {
  const [row] = await query<ProductRow[]>(`SELECT ${productColumns} FROM shopping_products WHERE id = ? AND deleted_at IS NULL`, [id]);
  return row ? toProduct(row) : null;
}

export const shoppingCatalog = {
  async list(): Promise<ShoppingCatalog> {
    const rows = await query<ProductRow[]>(`SELECT ${productColumns}
      FROM shopping_products WHERE deleted_at IS NULL ORDER BY created_at DESC, id DESC`);
    const categories = await query<ShoppingProductCategory[]>('SELECT id, name FROM shopping_product_categories ORDER BY name');
    return { products: rows.map(toProduct), categories };
  },

  async getGallery(id: string): Promise<string[] | null> {
    const [row] = await query<{ gallery: string | string[] | null }[]>('SELECT gallery FROM shopping_products WHERE id = ? AND deleted_at IS NULL', [id]);
    if (!row) return null;
    // MySQL returns JSON as an array, while MariaDB can return JSON as text.
    return typeof row.gallery === 'string' ? JSON.parse(row.gallery) : (row.gallery ?? []);
  },

  async createCategory(name: string): Promise<ShoppingProductCategory> {
    const id = randomUUID();
    await query('INSERT INTO shopping_product_categories (id, name) VALUES (?, ?)', [id, name]);
    return { id, name };
  },

  async createProduct(product: ShoppingProductInput): Promise<ShoppingProduct> {
    const id = randomUUID();
    const { categoryId, name, description, price, originalPrice = null, stockQuantity, thumbnail, gallery } = product;
    await query(`INSERT INTO shopping_products (id, category_id, name, description, price, original_price, stock_quantity, thumbnail, gallery)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, [id, categoryId, name, description, price, originalPrice, stockQuantity, thumbnail ?? null, JSON.stringify(gallery ?? [])]);
    return { id, categoryId, name, description, price, originalPrice, stockQuantity, thumbnail: thumbnail ?? null };
  },

  async updateProduct(id: string, product: ShoppingProductInput): Promise<ShoppingProduct | null> {
    const result = await query<ResultSetHeader>(`UPDATE shopping_products SET
      category_id = ?, name = ?, description = ?, price = ?, stock_quantity = ?,
      original_price = CASE WHEN ? THEN ? WHEN original_price > ? THEN original_price ELSE NULL END,
      thumbnail = COALESCE(?, thumbnail), gallery = COALESCE(?, gallery) WHERE id = ? AND deleted_at IS NULL`,
    [product.categoryId, product.name, product.description, product.price, product.stockQuantity,
      product.originalPrice !== undefined, product.originalPrice ?? null, product.price,
      product.thumbnail ?? null, product.gallery === undefined ? null : JSON.stringify(product.gallery), id]);
    return result.affectedRows > 0 ? getProduct(id) : null;
  },

  async deleteProduct(id: string): Promise<void> {
    await query('UPDATE shopping_products SET deleted_at = CURRENT_TIMESTAMP(3) WHERE id = ? AND deleted_at IS NULL', [id]);
  },
};
