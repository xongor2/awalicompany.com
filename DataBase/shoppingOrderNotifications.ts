import { query } from './mysql.ts';
import type { ShoppingOrderNotification, ShoppingOrderNotifications } from './models.ts';

interface NotificationRow {
  id: number;
  order_id: string;
  event_type: ShoppingOrderNotification['type'];
  customer_name: string;
  created_at: Date;
  read_at: Date | null;
}

export const shoppingOrderNotifications = {
  async list(userId: string, isAdmin: boolean): Promise<ShoppingOrderNotifications> {
    const rows = await query<NotificationRow[]>(`SELECT notice.id, notice.order_id, notice.event_type,
      notice.created_at, notice.read_at, orders.customer_name
      FROM shopping_order_notifications notice
      JOIN shopping_orders orders ON orders.id = notice.order_id
      WHERE notice.user_id = ? AND (? OR notice.event_type = 'OrderCompleted')
      ORDER BY notice.read_at IS NOT NULL, notice.id DESC LIMIT 50`, [userId, isAdmin]);
    const [count] = await query<{ unread_count: number }[]>(
      "SELECT COUNT(*) AS unread_count FROM shopping_order_notifications WHERE user_id = ? AND (? OR event_type = 'OrderCompleted') AND read_at IS NULL", [userId, isAdmin],
    );
    return {
      notifications: rows.map(row => ({
        id: row.id,
        orderId: row.order_id,
        type: row.event_type,
        customerName: row.event_type === 'OrderPlaced' ? row.customer_name : undefined,
        createdAt: row.created_at.toISOString(),
        read: row.read_at !== null,
      })),
      unreadCount: Number(count.unread_count),
    };
  },

  async markRead(userId: string, id: number): Promise<void> {
    await query('UPDATE shopping_order_notifications SET read_at = NOW(3) WHERE user_id = ? AND id = ? AND read_at IS NULL', [userId, id]);
  },
};
