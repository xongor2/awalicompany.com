import { ArrowRight, CircleCheck, Clock, Package, ShoppingBag, UserRound } from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import type { NavSection } from '../../components/layout/Sidebar';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Skeleton } from '../../components/ui/Skeleton';
import { canAccessSection } from '../../utils/pageAccess';
import { MyOrdersList } from '../shopping/MyOrdersList';
import { useMyOrders } from '../shopping/useMyOrders';

export function CustomerDashboardPage({ user, onNavigate }: {
  user: { name: string; pageAccess: string[] };
  onNavigate: (section: NavSection) => void;
}) {
  const canViewOrders = canAccessSection(user.pageAccess, 'shopping-my-orders');

  return (
    <div>
      <PageHeader
        title={`Welcome, ${user.name}`}
        action={(
          <>
            {canAccessSection(user.pageAccess, 'profile') && (
              <Button type="button" variant="secondary" leftIcon={<UserRound size={16} />} onClick={() => onNavigate('profile')}>
                My Profile
              </Button>
            )}
            <a href="/shop" className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#B84A00] px-4 text-sm font-semibold text-white hover:bg-[#953A00] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF7817]">
              <ShoppingBag size={16} aria-hidden="true" /> Shop
            </a>
          </>
        )}
      />
      {canViewOrders && <CustomerOrders onViewAll={() => onNavigate('shopping-my-orders')} />}
    </div>
  );
}

function CustomerOrders({ onViewAll }: { onViewAll: () => void }) {
  const { orders, error, retry } = useMyOrders();
  const metrics = [
    { label: 'Total orders', count: orders?.length, icon: Package },
    { label: 'Pending orders', count: orders?.filter(order => order.status === 'Pending').length, icon: Clock },
    { label: 'Completed orders', count: orders?.filter(order => order.status === 'Completed').length, icon: CircleCheck },
  ];

  return (
    <div className="space-y-6">
      {!error && <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {metrics.map(({ label, count, icon: Icon }) => (
          <Card key={label}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <dt className="text-sm font-semibold text-[#5F667A] dark:text-[#AEB4C7]">{label}</dt>
                <dd className="mt-2 font-heading text-3xl font-bold tabular-nums">
                  {count ?? <Skeleton className="h-9 w-12" />}
                </dd>
              </div>
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#FFF1E6] text-[#A84100] dark:bg-[#FF7817]/15 dark:text-[#FFB680]">
                <Icon size={20} aria-hidden="true" />
              </span>
            </div>
          </Card>
        ))}
      </dl>}
      <Card
        title={<h2 className="font-heading text-base font-semibold">Recent orders</h2>}
        action={<Button type="button" size="sm" variant="ghost" onClick={onViewAll} rightIcon={<ArrowRight size={14} />}>My Orders</Button>}
        noPadding
      >
        <MyOrdersList orders={orders?.slice(0, 5)} error={error} retry={retry} />
      </Card>
    </div>
  );
}
