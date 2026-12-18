import { randomUUID } from 'node:crypto';
import type { ResultSetHeader } from 'mysql2';
import { query } from '../../DataBase/mysql.ts';
import { shoppingOrders } from '../../DataBase/shoppingOrders.ts';
import { isSmtpConfigured, sendTransactionalEmail } from './transactionalEmail.ts';
import { createPaymentReceiptPdf } from './paymentReceipt.ts';

interface QueuedOrderEmail {
  order_id: string;
  order_status: 'Pending' | 'Completed' | 'Paid';
  failed_attempts: number;
  customer_name: string;
  customer_email: string;
  total: string;
}

const MAX_ATTEMPTS = 6;
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export async function sendQueuedOrderEmails(): Promise<void> {
  if (!isSmtpConfigured()) return;

  const emails = await query<QueuedOrderEmail[]>(`SELECT notice.order_id, notice.order_status, notice.failed_attempts,
      orders.customer_name, orders.customer_email, orders.total
    FROM shopping_order_emails notice
    JOIN shopping_orders orders ON orders.id = notice.order_id
    WHERE notice.sent_at IS NULL AND notice.available_at <= NOW(3) AND notice.failed_attempts < ?
      AND (notice.order_status <> 'Paid' OR orders.payment_status = 'Paid')
      AND (notice.order_status <> 'Completed' OR NOT EXISTS (
        SELECT 1 FROM shopping_order_emails pending
        WHERE pending.order_id = notice.order_id AND pending.order_status = 'Pending'
          AND pending.sent_at IS NULL AND pending.failed_attempts < ?
      ))
    ORDER BY notice.available_at, notice.order_id, notice.order_status LIMIT 10`, [MAX_ATTEMPTS, MAX_ATTEMPTS]);

  for (const email of emails) {
    const lease = randomUUID();
    const key = [email.order_id, email.order_status];
    const claim = await query<ResultSetHeader>(`UPDATE shopping_order_emails
      SET available_at = DATE_ADD(NOW(3), INTERVAL 5 MINUTE), lease_token = ?
      WHERE order_id = ? AND order_status = ? AND sent_at IS NULL AND available_at <= NOW(3) AND failed_attempts < ?`,
    [lease, ...key, MAX_ATTEMPTS]);
    if (claim.affectedRows === 0) continue;

    const reference = `#${email.order_id.slice(0, 8).toUpperCase()}`;
    const completed = email.order_status === 'Completed';
    const firstName = email.customer_name.trim().split(/\s+/, 1)[0] || 'there';
    const paid = email.order_status === 'Paid';
    const subject = paid ? `Payment receipt for order ${reference}` : completed ? `Order ${reference} is complete` : `Order ${reference} received`;
    const statusText = completed
      ? 'Your order has been marked Completed. Thank you for shopping with us.'
      : 'We received your order. Its status is Pending while we process it. We’ll email you when it’s completed.';

    try {
      let attachments: { filename: string; content: Buffer; contentType: string }[] | undefined;
      let message = statusText;
      if (paid) {
        const [payment] = await query<{ paid_at: Date | null }[]>(
          "SELECT paid_at FROM shopping_orders WHERE id = ? AND payment_status = 'Paid'", [email.order_id],
        );
        if (!payment?.paid_at) {
          await query(`UPDATE shopping_order_emails SET available_at = NOW(3), lease_token = NULL
            WHERE order_id = ? AND order_status = ? AND lease_token = ?`, [...key, lease]);
          continue;
        }
        const order = await shoppingOrders.getDetails(email.order_id);
        if (!order) throw new Error('Order receipt details are unavailable.');
        attachments = [{
          filename: `AW-Receipt-${email.order_id.slice(0, 8).toUpperCase()}.pdf`,
          content: await createPaymentReceiptPdf(order, payment.paid_at),
          contentType: 'application/pdf',
        }];
        message = 'Your payment has been confirmed. Your PDF receipt is attached, with the items you purchased and the amount paid.';
      }
      const sent = await sendTransactionalEmail({
        recipient: email.customer_email,
        subject,
        messageId: `<order-${email.order_id}-${email.order_status.toLowerCase()}@awalicompany.com>`,
        text: [`Hi ${firstName},`, message, `Order: ${reference}\nTotal: ${money.format(Number(email.total))}`,
          'If you have any questions, reply to this email.', 'Best,\nThe AW Ali Company Team'].join('\n\n'),
        attachments,
      });
      if (!sent) return;
    } catch (error) {
      const retryMinutes = 2 ** email.failed_attempts;
      await query(`UPDATE shopping_order_emails SET failed_attempts = failed_attempts + 1,
        available_at = DATE_ADD(NOW(3), INTERVAL ? MINUTE), lease_token = NULL
        WHERE order_id = ? AND order_status = ? AND lease_token = ?`, [retryMinutes, ...key, lease]);
      const code = error instanceof Error && 'code' in error && typeof error.code === 'string' && /^[A-Z0-9_]{1,32}$/.test(error.code)
        ? error.code : 'UNKNOWN';
      console.error('[Order email] Delivery attempt failed:', reference, email.order_status, code);
      continue;
    }

    await query(`UPDATE shopping_order_emails SET sent_at = NOW(3), lease_token = NULL
      WHERE order_id = ? AND order_status = ? AND lease_token = ?`, [...key, lease]);
  }
}

export function startOrderEmailDelivery(): () => void {
  if (!isSmtpConfigured()) {
    if (process.env.NODE_ENV === 'production') console.warn('[Order email] Delivery is waiting for SMTP settings.');
    return () => {};
  }

  let running = false;
  const deliver = async () => {
    if (running) return;
    running = true;
    try {
      await sendQueuedOrderEmails();
    } catch {
      console.error('[Order email] Could not process queued updates.');
    } finally {
      running = false;
    }
  };
  void deliver();
  const timer = setInterval(() => { void deliver(); }, 10_000);
  timer.unref();
  return () => clearInterval(timer);
}
