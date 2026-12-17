import { ClipboardList } from 'lucide-react';
import type { ShoppingOrder } from '../../../../DataBase/models.ts';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { shopOrderReference } from './orderReference';

const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const price = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' });
const statusVariants = { Pending: 'pending', Completed: 'active', Cancelled: 'inactive' } as const;

export function MyOrdersList({ orders, error, retry, selectedOrder }: {
  orders?: ShoppingOrder[];
  error: boolean;
  retry: () => void;
  selectedOrder?: string | null;
}) {
  if (error) return (
    <div className="space-y-3 p-5">
      <p role="alert">Your orders couldn’t be loaded.</p>
      <Button type="button" variant="secondary" onClick={retry}>Try again</Button>
    </div>
  );

  if (!orders) return <p role="status" className="p-5 text-sm">Loading your orders…</p>;
  if (orders.length === 0) return (
    <EmptyState icon={<ClipboardList size={28} />} title="No orders yet" description="Your Shop orders will appear here." />
  );

  return (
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
              <td className="px-5 py-4"><Badge variant={statusVariants[order.status]}>{order.status}</Badge></td>
              <td className="px-5 py-4 tabular-nums">{price.format(order.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
