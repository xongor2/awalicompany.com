import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ClipboardList, Eye, Plus, Search, X } from 'lucide-react';
import type { ShoppingOrderDetails, ShoppingOrdersData, ShoppingOrderStatus } from '../../../../DataBase/models.ts';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { shopOrderReference as reference } from './orderReference';

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });
const statuses = ['Pending', 'Completed', 'Cancelled'] as const;
const blankItem = { productId: '', quantity: '1' };
const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.';

export function OrdersPage() {
  const { user } = useAuth();
  const [data, setData] = useState<ShoppingOrdersData>();
  const [loadError, setLoadError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [orderId, setOrderId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [items, setItems] = useState([blankItem]);
  const [viewingId, setViewingId] = useState('');
  const [details, setDetails] = useState<ShoppingOrderDetails>();
  const [action, setAction] = useState<Exclude<ShoppingOrderStatus, 'Pending'>>();
  const [verifiedNotCharged, setVerifiedNotCharged] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api.getShoppingOrders(controller.signal).then(result => {
      if (!controller.signal.aborted) setData(result);
    }).catch(error => {
      if (!controller.signal.aborted) setLoadError(errorMessage(error));
    });
    return () => controller.abort();
  }, [refresh]);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('order');
    if (id) void viewOrder(id);
  }, []);

  function reload() {
    setLoadError('');
    setRefresh(current => current + 1);
  }

  function startOrder() {
    setOrderId(crypto.randomUUID());
    setCustomerName('');
    setCustomerEmail('');
    setItems([blankItem]);
    setError('');
  }

  function closeDialog() {
    if (saving) return;
    setOrderId('');
    setViewingId('');
    setDetails(undefined);
    setAction(undefined);
    setVerifiedNotCharged(false);
    setError('');
  }

  async function saveOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.createShoppingOrder({
        id: orderId,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        items: items.map(item => ({ productId: item.productId, quantity: Number(item.quantity) })),
      });
      setOrderId('');
      setSearch('');
      setStatusFilter('');
      reload();
    } catch (error) {
      setError(errorMessage(error));
      reload();
    } finally {
      setSaving(false);
    }
  }

  async function viewOrder(id: string) {
    setViewingId(id);
    setDetails(undefined);
    setAction(undefined);
    setVerifiedNotCharged(false);
    setError('');
    setSaving(true);
    try {
      const current = await api.getShoppingOrder(id);
      setDetails(current);
      if (details?.id === id && details.status !== current.status) reload();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function applyStatus() {
    if (!details || !action || (details.waafiPayment && (action !== 'Cancelled' || !canCancelWaafi || !verifiedNotCharged))) return;
    setError('');
    setSaving(true);
    try {
      setDetails(await api.updateShoppingOrderStatus(details.id, action, Boolean(details.waafiPayment && verifiedNotCharged)));
      setAction(undefined);
      setVerifiedNotCharged(false);
      reload();
    } catch (error) {
      setError(errorMessage(error));
      reload();
    } finally {
      setSaving(false);
    }
  }

  const canCancelWaafi = user?.role === 'Admin' && details?.waafiPayment?.canCancelAfterVerification === true;
  const products = data?.products ?? [];
  const productById = new Map(products.map(product => [product.id, product]));
  const selectedIds = new Set(items.map(item => item.productId));
  const estimate = items.reduce((total, item) => total + (productById.get(item.productId)?.price ?? 0) * Number(item.quantity), 0);
  const term = search.trim().toLowerCase();
  const orders = data?.orders.filter(order => (!statusFilter || order.status === statusFilter) &&
    (!term || order.customerName.toLowerCase().includes(term) || reference(order.id).toLowerCase().includes(term))) ?? [];
  const cell = 'whitespace-nowrap px-5 py-3.5 text-left';

  return (
    <div className="space-y-5">
      <PageHeader title="Orders" action={
        <Button type="button" variant="accent" disabled={!data} onClick={startOrder} leftIcon={<Plus size={16} />}>Add Order</Button>
      } />
      <Card noPadding>
        <div className="grid gap-3 border-b border-[#D9DDE8] p-4 sm:grid-cols-2 dark:border-[#252B5C]">
          <Input type="search" aria-label="Search orders" placeholder="Search by customer or order number…" value={search}
            onChange={event => setSearch(event.target.value)} leftIcon={<Search size={16} />} />
          <Select aria-label="Filter by order status" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}
            options={[{ value: '', label: 'All Statuses' }, ...statuses.map(status => ({ value: status, label: status }))]} />
        </div>
        {loadError && <div className="space-y-3 p-5">
          <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{loadError}</p>
          <Button type="button" variant="secondary" onClick={reload}>Retry</Button>
        </div>}
        {!data && !loadError && <p role="status" className="p-5 text-sm">Loading orders…</p>}
        {data && <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#F8F9FC] text-xs font-semibold uppercase tracking-wide text-[#5F667A] dark:bg-[#101538] dark:text-[#AEB4C7]">
              <tr>{['Order', 'Customer', 'Date', 'Status', 'Total (USD)', 'Actions'].map(label => <th key={label} scope="col" className={cell}>{label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-[#D9DDE8] dark:divide-[#252B5C]">
              {orders.map(order => <tr key={order.id}>
                <td className={`${cell} font-semibold`}>{reference(order.id)}</td>
                <td className="min-w-36 break-words px-5 py-3.5">{order.customerName}</td>
                <td className={cell}>{date.format(new Date(order.createdAt))}</td>
                <td className={cell}>{order.status}</td>
                <td className={cell}>{money.format(order.total)}</td>
                <td className={cell}><Button type="button" size="sm" variant="ghost" onClick={() => viewOrder(order.id)}
                  aria-label={`View order ${reference(order.id)}`} leftIcon={<Eye size={14} />}>View</Button></td>
              </tr>)}
              {orders.length === 0 && <tr><td colSpan={6}><EmptyState icon={<ClipboardList size={28} />}
                title={term || statusFilter ? 'No matching orders' : 'No orders yet'}
                description={term || statusFilter ? 'Try another search or status.' : 'Add an order to get started.'} /></td></tr>}
            </tbody>
          </table>
        </div>}
      </Card>

      <Modal isOpen={Boolean(orderId)} onClose={closeDialog} maxWidth="2xl" title="Add Order">
        <form className="space-y-4" onSubmit={saveOrder}>
          <fieldset disabled={saving} className="min-w-0 space-y-4">
            <Input label="Customer Name" required maxLength={191} value={customerName} placeholder="Enter the customer’s name"
              onChange={event => setCustomerName(event.target.value)} />
            <Input label="Customer Email" type="email" required maxLength={191} value={customerEmail} placeholder="customer@example.com"
              helperText="Order updates will be sent to this address."
              onChange={event => setCustomerEmail(event.target.value)} />
            {products.length === 0 && <p className="text-sm text-[#5F667A] dark:text-[#AEB4C7]">Add products with available stock before creating an order.</p>}
            {items.map((item, index) => {
              const product = productById.get(item.productId);
              const options = products.filter(candidate => candidate.id === item.productId || !selectedIds.has(candidate.id));
              return <div key={index} className="grid items-start gap-2 sm:grid-cols-[minmax(0,1fr)_8rem_auto]">
                <Select label={`Product ${index + 1}`} required value={item.productId}
                  options={[
                    { value: '', label: 'Select a product' },
                    ...options.map(option => ({ value: option.id, label: `${option.name} (${option.stockQuantity} in stock)` })),
                    ...(item.productId && !product ? [{ value: item.productId, label: 'Previously selected product (out of stock)' }] : []),
                  ]}
                  onChange={event => setItems(current => current.map((line, i) => i === index ? { productId: event.target.value, quantity: '1' } : line))} />
                <Input label="Quantity" id={`order-quantity-${index}`} type="number" required min="1" max={product?.stockQuantity} step="1" value={item.quantity}
                  onChange={event => setItems(current => current.map((line, i) => i === index ? { ...line, quantity: event.target.value } : line))} />
                <Button type="button" variant="ghost" className="sm:mt-6" disabled={items.length === 1} aria-label={`Remove product ${index + 1}`}
                  onClick={() => setItems(current => current.filter((_, i) => i !== index))}><X size={16} /></Button>
              </div>;
            })}
            <Button type="button" variant="secondary" disabled={items.length >= Math.min(50, products.length)}
              onClick={() => setItems(current => [...current, blankItem])} leftIcon={<Plus size={16} />}>Add Another Product</Button>
          </fieldset>
          {error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{error}</p>}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D9DDE8] pt-4 dark:border-[#252B5C]">
            <p className="text-sm font-semibold">Estimated total {money.format(estimate)}</p>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" disabled={saving} onClick={closeDialog}>Close</Button>
              <Button type="submit" variant="accent" isLoading={saving} disabled={items.some(item => !item.productId)}>Save Order</Button>
            </div>
          </div>
        </form>
      </Modal>

      <Modal isOpen={Boolean(viewingId)} onClose={closeDialog} maxWidth="xl" title={`Order ${reference(viewingId)}`}>
        {details && <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><strong>{details.customerName}</strong><span>{details.status}</span></div>
          {details.customerEmail && <p className="break-all text-sm">{details.customerEmail}</p>}
          {details.checkout && (
            <dl className="grid gap-3 rounded-lg border border-[#D9DDE8] p-3 text-sm sm:grid-cols-2 dark:border-[#252B5C]">
              <div><dt className="font-semibold">Billing location</dt><dd className="break-words">{details.checkout.city}, {details.checkout.country}</dd></div>
              <div><dt className="font-semibold">Mobile money</dt><dd>{details.checkout.provider} · {details.checkout.phone}</dd></div>
            </dl>
          )}
          <ul className="divide-y divide-[#D9DDE8] rounded-lg border border-[#D9DDE8] text-sm dark:divide-[#252B5C] dark:border-[#252B5C]">
            {details.items.map(item => <li key={item.productId} className="flex justify-between gap-3 px-4 py-3">
              <span>{item.productName} · {item.quantity} × {money.format(item.unitPrice)}</span>
              <span className="whitespace-nowrap font-medium">{money.format(item.quantity * item.unitPrice)}</span>
            </li>)}
          </ul>
          <p className="text-right font-semibold">Total {money.format(details.total)}</p>
          {details.waafiPayment && (
            <section aria-label="WaafiPay payment" className="space-y-2 rounded-lg border border-[#D9DDE8] p-3 text-sm dark:border-[#252B5C]">
              <p className="font-semibold">WaafiPay payment · {details.waafiPayment.status}</p>
              <p className="break-all">Reference {details.waafiPayment.reference}</p>
              {details.waafiPayment.status === 'Pending' && (
                <>
                  <p className="text-[#5F667A] dark:text-[#AEB4C7]">Check this reference in WaafiPay before taking action.</p>
                  <Button type="button" size="sm" variant="secondary" disabled={saving} onClick={() => viewOrder(details.id)}>Refresh status</Button>
                </>
              )}
            </section>
          )}
          {details.status === 'Pending' && (!details.waafiPayment || canCancelWaafi) && <div className="flex flex-wrap items-center justify-end gap-2">
            {action ? <>
              <p className="mr-auto text-sm">{action === 'Cancelled' ? 'Cancel this order and return its items to stock?' : 'Mark this order as completed?'}</p>
              {canCancelWaafi && <label className="flex w-full items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1 accent-[#E66606]" checked={verifiedNotCharged}
                  onChange={event => setVerifiedNotCharged(event.target.checked)} disabled={saving} />
                <span>I checked WaafiPay and verified that this payment failed or was cancelled and the customer was not charged.</span>
              </label>}
              <Button type="button" variant="secondary" onClick={() => { setAction(undefined); setVerifiedNotCharged(false); }} disabled={saving}>Back</Button>
              <Button type="button" variant={action === 'Cancelled' ? 'danger' : 'accent'} onClick={applyStatus} isLoading={saving}
                disabled={canCancelWaafi && !verifiedNotCharged}>Confirm</Button>
            </> : <>
              <Button type="button" variant="secondary" onClick={() => setAction('Cancelled')}>Cancel Order</Button>
              {!details.waafiPayment && <Button type="button" variant="accent" onClick={() => setAction('Completed')}>Mark Completed</Button>}
            </>}
          </div>}
        </div>}
        {!details && saving && <p role="status" className="text-sm">Loading order…</p>}
        {!details && !saving && error && <Button type="button" variant="secondary" onClick={() => viewOrder(viewingId)}>Retry</Button>}
        {error && Boolean(viewingId) && <p role="alert" className="mt-3 text-sm text-rose-700 dark:text-rose-300">{error}</p>}
      </Modal>
    </div>
  );
}
