import { useEffect, useState } from 'react';
import { ClipboardList } from 'lucide-react';
import type { ShoppingOrder } from '../../../../DataBase/models.ts';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { api } from '../../services/api';
import { shopOrderReference } from './orderReference';

const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const price = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' });

export function MyOrdersPage() {
  const [orders, setOrders] = useState<ShoppingOrder[]>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const selectedOrder = new URLSearchParams(window.location.search).get('order');

  useEffect(() => {
    const controller = new AbortController();
    api.getMyShoppingOrders(controller.signal).then(result => {
      if (!controller.signal.aborted) setOrders(result);
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [attempt]);

  return (
    <div className="space-y-5">
      <PageHeader title="My Orders" />
      <Card noPadding>
        {error ? (
          <div className="space-y-3 p-5">
            <p role="alert">Your orders couldn’t be loaded.</p>
            <Button type="button" variant="secondary" onClick={() => {
              setError(false);
              setAttempt(previous => previous + 1);
            }}>Try again</Button>
          </div>
        ) : !orders ? <p role="status" className="p-5 text-sm">Loading your orders…</p>
          : orders.length === 0 ? <EmptyState icon={<ClipboardList size={28} />} title="No orders yet" description="Your Shop orders will appear here." />
            : (
              <div className="overflow-x-auto">
                <table className="w-full whitespace-nowrap text-start text-sm">
                  <thead className="bg-[#F8F9FC] text-[#5F667A] dark:bg-[#101538] dark:text-[#AEB4C7]">
                    <tr>{['Order', 'Date', 'Status', 'Total'].map(label => <th key={label} scope="col" className="px-5 py-3 text-start">{label}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-[#D9DDE8] dark:divide-[#252B5C]">
                    {orders.map(order => (
                      <tr key={order.id} className={selectedOrder === order.id ? 'bg-[#FFF7F0] dark:bg-[#FF7817]/10' : undefined}>
                        <th scope="row" className="px-5 py-4 text-start font-semibold">{shopOrderReference(order.id)}</th>
                        <td className="px-5 py-4">{date.format(new Date(order.createdAt))}</td>
                        <td className="px-5 py-4">{order.status}</td>
                        <td className="px-5 py-4 tabular-nums">{price.format(order.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
      </Card>
    </div>
  );
}
