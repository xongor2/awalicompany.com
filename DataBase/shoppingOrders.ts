import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { getMySQLPool, query } from './mysql.ts';
import type { ShopCheckoutDetails, ShopCheckoutReceipt, ShoppingBillingTransaction, ShoppingOrder, ShoppingOrderDetails, ShoppingOrderInput, ShoppingOrdersData, ShoppingOrderStatus, ShoppingPaymentStatus } from './models.ts';

interface OrderRow extends RowDataPacket {
  id: string;
  created_by_user_id: string | null;
  customer_name: string;
  customer_email: string | null;
  checkout_details: ShopCheckoutDetails | string | null;
  status: ShoppingOrderStatus;
  payment_status: ShoppingPaymentStatus | null;
  total: string;
  created_at: Date;
}

interface ProductRow extends RowDataPacket {
  id: string;
  name: string;
  price: string;
  stock_quantity: number;
}

interface ItemRow extends RowDataPacket {
  product_id: string;
  product_name: string;
  unit_price: string;
  quantity: number;
}

interface WalletPaymentRow extends RowDataPacket {
  merchant_uid: string;
  state: 'Processing' | 'Unknown' | 'Paid' | 'Rejected';
  provider_transaction_id: string | null;
  created_at: Date;
}

const MAX_TOTAL_CENTS = 999_999_999_999n;
const MAX_STOCK = 4294967295;

export class ShoppingOrderError extends Error {}

async function restoreOrderStock(connection: PoolConnection, id: string) {
  const [items] = await connection.execute<ItemRow[]>('SELECT * FROM shopping_order_items WHERE order_id = ? ORDER BY product_id', [id]);
  for (const item of items) {
    const [[product]] = await connection.execute<ProductRow[]>(
      'SELECT stock_quantity FROM shopping_products WHERE id = ? FOR UPDATE', [item.product_id]);
    if (product.stock_quantity + item.quantity > MAX_STOCK) throw new ShoppingOrderError('Restoring this order would exceed the stock limit.');
    await connection.execute('UPDATE shopping_products SET stock_quantity = stock_quantity + ? WHERE id = ?', [item.quantity, item.product_id]);
  }
}

async function queueCompletedOrder(connection: PoolConnection, order: OrderRow, paid: boolean) {
  if (!order.customer_email) return;
  await connection.execute('INSERT INTO shopping_order_emails (order_id, order_status) VALUES (?, ?)', [order.id, paid ? 'Paid' : 'Completed']);
  await connection.execute(`INSERT INTO shopping_order_notifications (order_id, user_id, event_type)
    SELECT ?, id, 'OrderCompleted' FROM users WHERE CASE WHEN ? THEN id = ? ELSE email = ? END`,
  [order.id, order.checkout_details !== null, order.created_by_user_id, order.customer_email]);
}

async function checkManualChange(connection: PoolConnection, id: string) {
  const [[payment]] = await connection.execute<WalletPaymentRow[]>('SELECT state FROM shopping_wallet_payments WHERE order_id = ?', [id]);
  if (payment) throw new ShoppingOrderError('WaafiPay controls this order’s payment status. Check the transaction in WaafiPay.');
}

const toOrder = (row: OrderRow): ShoppingOrder => ({
  id: row.id,
  customerName: row.customer_name,
  status: row.status,
  total: Number(row.total),
  createdAt: row.created_at.toISOString(),
});

async function transaction<T>(operation: (connection: PoolConnection) => Promise<T>): Promise<T> {
  const connection = await getMySQLPool().getConnection();
  try {
    await connection.beginTransaction();
    const result = await operation(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function getDetails(id: string): Promise<ShoppingOrderDetails | null> {
  const [row] = await query<(OrderRow & { wallet_state: WalletPaymentRow['state'] | null })[]>(`
    SELECT orders.*, payment.state AS wallet_state
    FROM shopping_orders orders LEFT JOIN shopping_wallet_payments payment ON payment.order_id = orders.id
    WHERE orders.id = ?`, [id]);
  if (!row) return null;
  const items = await query<ItemRow[]>('SELECT * FROM shopping_order_items WHERE order_id = ? ORDER BY product_name, product_id', [id]);
  return {
    ...toOrder(row),
    customerEmail: row.customer_email,
    checkout: typeof row.checkout_details === 'string' ? JSON.parse(row.checkout_details) : row.checkout_details ?? undefined,
    ...(row.wallet_state ? { waafiPayment: {
      reference: `ORDER-${row.id}`,
      status: row.payment_status ?? 'Pending',
      canCancelAfterVerification: row.wallet_state === 'Unknown' && row.status === 'Pending' && row.payment_status !== 'Paid',
    } } : {}),
    items: items.map(item => ({
      productId: item.product_id, productName: item.product_name, unitPrice: Number(item.unit_price), quantity: item.quantity,
    })),
  };
}

// Checkout orders stay attached to the account that placed them. Staff-entered orders use the customer email.
const customerOrderScope = '((checkout_details IS NOT NULL AND created_by_user_id = ?) OR (checkout_details IS NULL AND customer_email = ?))';

interface BillingRow extends RowDataPacket {
  id: string;
  created_at: Date;
  payment_status: ShoppingPaymentStatus;
  total: string;
  wallet_order_id: string | null;
}

export const shoppingOrders = {
  getDetails,

  async getWalletCheckout(userId: string, id?: string): Promise<ShopCheckoutReceipt | null> {
    const [row] = await query<(RowDataPacket & { id: string; status: ShoppingOrderStatus; total: string; state: WalletPaymentRow['state']; elapsed: number })[]>(
      `SELECT orders.id, orders.status, orders.total, payment.state, TIMESTAMPDIFF(SECOND, payment.created_at, NOW(3)) AS elapsed
      FROM shopping_wallet_payments payment JOIN shopping_orders orders ON orders.id = payment.order_id
      WHERE orders.created_by_user_id = ? AND ${id ? 'payment.order_id = ?' : 'payment.active_customer_id = ?'}`, [userId, id ?? userId]);
    if (!row) return null;
    const walletPayment = row.state === 'Processing' ? (row.elapsed < 65 ? 'AwaitingApproval' : 'VerificationPending')
      : row.state === 'Unknown' ? 'VerificationPending' : row.state;
    return { id: row.id, status: row.status, total: Number(row.total), walletPayment };
  },

  async finishWalletCheckout(id: string, merchantUid: string, amount: number, outcome: 'Unknown' | 'Paid' | 'Rejected', providerId?: string | null): Promise<boolean> {
    return transaction(async connection => {
      const [[order]] = await connection.execute<OrderRow[]>('SELECT * FROM shopping_orders WHERE id = ? FOR UPDATE', [id]);
      if (!order || Number(order.total) !== amount) return false;
      const [[payment]] = await connection.execute<WalletPaymentRow[]>('SELECT * FROM shopping_wallet_payments WHERE order_id = ? FOR UPDATE', [id]);
      if (!payment || payment.merchant_uid !== merchantUid) return false;
      if (payment.state === 'Paid' || payment.state === 'Rejected') {
        return payment.state === outcome && (outcome !== 'Paid' || providerId === payment.provider_transaction_id);
      }
      if (outcome === 'Unknown') {
        await connection.execute("UPDATE shopping_wallet_payments SET state = 'Unknown' WHERE order_id = ?", [id]);
        return true;
      }
      if (outcome === 'Paid' && !providerId) return false;
      await connection.execute('UPDATE shopping_wallet_payments SET state = ?, provider_transaction_id = ?, active_customer_id = NULL WHERE order_id = ?',
        [outcome, outcome === 'Paid' ? providerId ?? null : null, id]);
      if (outcome === 'Paid') {
        await connection.execute("UPDATE shopping_orders SET status = 'Completed', payment_status = 'Paid', paid_at = NOW(3) WHERE id = ?", [id]);
        await queueCompletedOrder(connection, order, true);
      } else {
        await restoreOrderStock(connection, id);
        await connection.execute("UPDATE shopping_orders SET status = 'Cancelled', payment_status = 'Rejected' WHERE id = ?", [id]);
      }
      return true;
    });
  },

  async listBillingTransactions(customerId?: string): Promise<ShoppingBillingTransaction[]> {
    const rows = await query<BillingRow[]>(`SELECT shopping_orders.id, shopping_orders.created_at, total, payment.order_id AS wallet_order_id,
      COALESCE(payment_status, CASE WHEN status = 'Cancelled' THEN 'Rejected' ELSE 'Pending' END) AS payment_status
      FROM shopping_orders LEFT JOIN shopping_wallet_payments payment ON payment.order_id = shopping_orders.id
      ${customerId === undefined ? '' : 'WHERE checkout_details IS NOT NULL AND created_by_user_id = ?'}
      ORDER BY shopping_orders.created_at DESC, shopping_orders.id DESC`, customerId === undefined ? [] : [customerId]);
    return rows.map(row => ({ id: row.id, date: row.created_at.toISOString(), status: row.payment_status, amount: Number(row.total),
      ...(row.wallet_order_id ? { waafiReference: `ORDER-${row.wallet_order_id}` } : {}),
    }));
  },

  async recordPaymentStatus(id: string, status: ShoppingPaymentStatus): Promise<boolean> {
    return transaction(async connection => {
      const [[order]] = await connection.execute<OrderRow[]>('SELECT * FROM shopping_orders WHERE id = ? FOR UPDATE', [id]);
      if (!order) return false;
      if (order.payment_status === status) return true;
      await checkManualChange(connection, id);

      if (status === 'Paid') {
        await connection.execute('UPDATE shopping_orders SET payment_status = ?, paid_at = COALESCE(paid_at, NOW(3)) WHERE id = ?', [status, id]);
        if (order.customer_email) {
          await connection.execute(`INSERT INTO shopping_order_emails (order_id, order_status) VALUES (?, 'Paid')
            ON DUPLICATE KEY UPDATE order_id = order_id`, [id]);
        }
      } else {
        await connection.execute('UPDATE shopping_orders SET payment_status = ? WHERE id = ?', [status, id]);
      }
      return true;
    });
  },

  async listForCustomer(userId: string, email: string): Promise<ShoppingOrder[]> {
    const orders = await query<OrderRow[]>(
      `SELECT * FROM shopping_orders WHERE ${customerOrderScope} ORDER BY created_at DESC, id DESC`, [userId, email],
    );
    return orders.map(toOrder);
  },

  async list(): Promise<ShoppingOrdersData> {
    const orders = await query<OrderRow[]>('SELECT * FROM shopping_orders ORDER BY created_at DESC, id DESC');
    const products = await query<ProductRow[]>('SELECT id, name, price, stock_quantity FROM shopping_products WHERE deleted_at IS NULL AND stock_quantity > 0 ORDER BY name, id');
    return {
      orders: orders.map(toOrder),
      products: products.map(product => ({ id: product.id, name: product.name, price: Number(product.price), stockQuantity: product.stock_quantity })),
    };
  },

  async create(
    input: ShoppingOrderInput,
    userId: string,
    checkout?: { billing: ShopCheckoutDetails; expectedTotalCents: number; waafiMerchantUid?: string },
  ): Promise<{ order: ShoppingOrderDetails; created: boolean }> {
    try {
      await transaction(async connection => {
        await connection.execute('INSERT INTO shopping_orders (id, customer_name, customer_email, created_by_user_id, checkout_details) VALUES (?, ?, ?, ?, ?)',
          [input.id, input.customerName, input.customerEmail, userId, checkout ? JSON.stringify(checkout.billing) : null]);
        if (checkout?.waafiMerchantUid) await connection.execute('INSERT INTO shopping_wallet_payments (order_id, active_customer_id, merchant_uid) VALUES (?, ?, ?)',
          [input.id, userId, checkout.waafiMerchantUid]);

        let totalCents = 0n;
        const sortedItems = [...input.items].sort((a, b) => a.productId.localeCompare(b.productId));
        for (const item of sortedItems) {
          const [rows] = await connection.execute<ProductRow[]>(
            'SELECT id, name, price, stock_quantity FROM shopping_products WHERE id = ? AND deleted_at IS NULL FOR UPDATE', [item.productId]);
          const product = rows[0];
          if (!product) throw new ShoppingOrderError('A selected product is no longer available.');
          if (product.stock_quantity < item.quantity) {
            throw new ShoppingOrderError(`Only ${product.stock_quantity} units of ${product.name} remain in stock.`);
          }

          totalCents += BigInt(product.price.replace('.', '')) * BigInt(item.quantity);
          if (totalCents > MAX_TOTAL_CENTS) throw new ShoppingOrderError('The order total is too large.');
          await connection.execute('UPDATE shopping_products SET stock_quantity = stock_quantity - ? WHERE id = ?', [item.quantity, product.id]);
          await connection.execute(`INSERT INTO shopping_order_items (order_id, product_id, product_name, quantity, unit_price)
            VALUES (?, ?, ?, ?, ?)`, [input.id, product.id, product.name, item.quantity, product.price]);
        }
        if (checkout && totalCents !== BigInt(checkout.expectedTotalCents)) {
          throw new ShoppingOrderError('Product prices changed. Return to your cart and review the new total.');
        }
        await connection.execute('UPDATE shopping_orders SET total = ? WHERE id = ?',
          [(Number(totalCents) / 100).toFixed(2), input.id]);
        if (!checkout?.waafiMerchantUid) await connection.execute("INSERT INTO shopping_order_emails (order_id, order_status) VALUES (?, 'Pending')", [input.id]);
        await connection.execute(`INSERT INTO shopping_order_notifications (order_id, user_id, event_type)
          SELECT ?, id, 'OrderPlaced' FROM users WHERE role = 'Admin' AND status = 'Active'`, [input.id]);
      });
    } catch (error) {
      if (typeof error !== 'object' || error === null || !('code' in error) || error.code !== 'ER_DUP_ENTRY') throw error;
      const [existing] = await query<OrderRow[]>('SELECT * FROM shopping_orders WHERE id = ? AND created_by_user_id = ?', [input.id, userId]);
      if (!existing && checkout?.waafiMerchantUid && await shoppingOrders.getWalletCheckout(userId)) {
        throw new ShoppingOrderError('You already have a mobile money payment awaiting verification. Check that payment before placing another order.');
      }
      const saved = existing && await getDetails(input.id);
      const submitted = new Map(input.items.map(item => [item.productId, item.quantity]));
      if (!saved || saved.customerName !== input.customerName || saved.customerEmail !== input.customerEmail || saved.items.length !== submitted.size ||
        saved.items.some(item => submitted.get(item.productId) !== item.quantity) ||
        Boolean(saved.checkout) !== Boolean(checkout) ||
        (checkout && (!saved.checkout || saved.checkout.country !== checkout.billing.country ||
          saved.checkout.city !== checkout.billing.city || saved.checkout.provider !== checkout.billing.provider ||
          saved.checkout.phone !== checkout.billing.phone || Math.round(saved.total * 100) !== checkout.expectedTotalCents))) {
        throw new ShoppingOrderError('This order reference has already been used. Close the form and start a new order.');
      }
      return { order: saved, created: false };
    }
    return { order: (await getDetails(input.id))!, created: true };
  },

  async setStatus(id: string, status: Exclude<ShoppingOrderStatus, 'Pending'>, verifiedNotCharged = false): Promise<ShoppingOrderDetails | null> {
    const found = await transaction(async connection => {
      const [[order]] = await connection.execute<OrderRow[]>('SELECT * FROM shopping_orders WHERE id = ? FOR UPDATE', [id]);
      if (!order) return false;
      if (order.status === status) return true;
      if (order.status !== 'Pending') throw new ShoppingOrderError('Only pending orders can change status.');
      const [[payment]] = await connection.execute<WalletPaymentRow[]>('SELECT state FROM shopping_wallet_payments WHERE order_id = ? FOR UPDATE', [id]);
      if (payment) {
        if (status !== 'Cancelled' || payment.state !== 'Unknown' || order.payment_status === 'Paid' || !verifiedNotCharged) {
          throw new ShoppingOrderError('Check the transaction in WaafiPay. Only an Admin can cancel an unconfirmed payment after verifying it was unsuccessful.');
        }
        await restoreOrderStock(connection, id);
        await connection.execute("UPDATE shopping_wallet_payments SET state = 'Rejected', active_customer_id = NULL WHERE order_id = ?", [id]);
        await connection.execute("UPDATE shopping_orders SET status = 'Cancelled', payment_status = 'Rejected' WHERE id = ?", [id]);
        return true;
      }

      if (status === 'Cancelled') {
        await restoreOrderStock(connection, id);
      }
      await connection.execute('UPDATE shopping_orders SET status = ? WHERE id = ?', [status, id]);
      if (status === 'Completed') await queueCompletedOrder(connection, order, false);
      return true;
    });
    return found ? getDetails(id) : null;
  },
};
