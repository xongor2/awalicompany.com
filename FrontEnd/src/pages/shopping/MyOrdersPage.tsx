import { PageHeader } from '../../components/layout/PageHeader';
import { Card } from '../../components/ui/Card';
import { MyOrdersList } from './MyOrdersList';
import { useMyOrders } from './useMyOrders';

export function MyOrdersPage() {
  const orderData = useMyOrders();
  const selectedOrder = new URLSearchParams(window.location.search).get('order');

  return (
    <div className="space-y-5">
      <PageHeader title="My Orders" />
      <Card noPadding>
        <MyOrdersList {...orderData} selectedOrder={selectedOrder} />
      </Card>
    </div>
  );
}
