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
  stock_quantity: number;
}

export const shoppingCatalog = {
  async list(): Promise<ShoppingCatalog> {
    const rows = await query<ProductRow[]>(`SELECT id, category_id, name, description, price, stock_quantity
      FROM shopping_products ORDER BY created_at DESC, id DESC`);
    const categories = await query<ShoppingProductCategory[]>('SELECT id, name FROM shopping_product_categories ORDER BY name');
    const products = rows.map(row => ({
      id: row.id,
      categoryId: row.category_id,
      name: row.name,
      description: row.description,
      price: Number(row.price),
      stockQuantity: row.stock_quantity,
    }));
    return { products, categories };
  },

  async createCategory(name: string): Promise<ShoppingProductCategory> {
    const id = randomUUID();
    await query('INSERT INTO shopping_product_categories (id, name) VALUES (?, ?)', [id, name]);
    return { id, name };
  },

  async createProduct(product: ShoppingProductInput): Promise<ShoppingProduct> {
    const id = randomUUID();
    await query(`INSERT INTO shopping_products (id, category_id, name, description, price, stock_quantity)
      VALUES (?, ?, ?, ?, ?, ?)`, [id, product.categoryId, product.name, product.description, product.price, product.stockQuantity]);
    return { id, ...product };
  },

  async updateProduct(id: string, product: ShoppingProductInput): Promise<ShoppingProduct | null> {
    const result = await query<ResultSetHeader>(`UPDATE shopping_products
      SET category_id = ?, name = ?, description = ?, price = ?, stock_quantity = ? WHERE id = ?`,
    [product.categoryId, product.name, product.description, product.price, product.stockQuantity, id]);
    return result.affectedRows > 0 ? { id, ...product } : null;
  },
};
