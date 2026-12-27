import { useEffect, useState } from 'react';
import { ReceiptText, Search } from 'lucide-react';
import { shoppingPaymentStatuses, type ShoppingBillingTransaction, type ShoppingPaymentStatus } from '../../../../DataBase/models.ts';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { useToast } from '../../components/ui/Toast';
import { api } from '../../services/api';
import { shopOrderReference } from './orderReference';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const amountFormat = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' });
const statusOptions = shoppingPaymentStatuses.map(status => ({ value: status, label: status }));
const statusVariants = { Paid: 'partner', Pending: 'pending', Rejected: 'inactive' } as const;
const cellClass = 'whitespace-nowrap px-5 py-4';

export function BillingPage({ canRecordStatus }: { canRecordStatus: boolean }) {
  const [transactions, setTransactions] = useState<ShoppingBillingTransaction[]>();
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [editing, setEditing] = useState<ShoppingBillingTransaction>();
  const [draftStatus, setDraftStatus] = useState<ShoppingPaymentStatus>('Pending');
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    const controller = new AbortController();
    api.getShoppingBilling(controller.signal).then(result => {
      if (!controller.signal.aborted) setTransactions(result);
    }).catch(() => {
      if (!controller.signal.aborted) setLoadError(true);
    });
    return () => controller.abort();
  }, [loadAttempt]);

  const searchTerm = search.trim().replace(/^#/, '').toLowerCase();
  const shown = transactions?.filter(transaction => (
    (!statusFilter || transaction.status === statusFilter) && (transaction.waafiReference ?? transaction.id).toLowerCase().includes(searchTerm)
  ));

  async function saveStatus() {
    if (!editing || !canRecordStatus || saving || draftStatus === editing.status) return;
    setSaving(true);
    try {
      await api.recordShoppingPaymentStatus(editing.id, draftStatus);
      setTransactions(current => current?.map(transaction => transaction.id === editing.id
        ? { ...transaction, status: draftStatus }
        : transaction));
      setEditing(undefined);
      showToast('Payment status recorded.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not record payment status.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Billing" subtitle="Review payment records for Shop orders." />
      <Card noPadding>
        <div className="grid gap-3 border-b border-[#D9DDE8] p-4 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto] sm:items-end dark:border-[#252B5C]">
          <Input label="Transaction" type="search" placeholder="Search by reference…" value={search}
            onChange={event => setSearch(event.target.value)} leftIcon={<Search size={16} aria-hidden="true" />} />
          <Select label="Status" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}
            options={[{ value: '', label: 'All statuses' }, ...statusOptions]} />
          {shown && <p role="status" className="pb-3 text-sm text-[#5F667A] dark:text-[#AEB4C7]">
            {shown.length} {shown.length === 1 ? 'transaction' : 'transactions'}
          </p>}
        </div>

        {loadError ? (
          <div className="space-y-3 p-5">
            <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">Could not load billing transactions.</p>
            <Button type="button" variant="secondary" onClick={() => {
              setLoadError(false);
              setLoadAttempt(attempt => attempt + 1);
            }}>Try again</Button>
          </div>
        ) : !shown ? <p role="status" className="p-5 text-sm">Loading transactions…</p>
          : shown.length === 0 ? (
            <EmptyState icon={<ReceiptText size={28} />} title={transactions?.length ? 'No matching transactions' : 'No transactions yet'}
              description={transactions?.length ? 'Try another reference or status.' : 'Payment records will appear here when Shop orders are placed.'} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead className="bg-[#F8F9FC] text-[#5F667A] dark:bg-[#101538] dark:text-[#AEB4C7]">
                  <tr>{['Transaction', 'Date', 'Status', 'Amount'].map(label => (
                    <th key={label} scope="col" className={`${cellClass} ${label === 'Amount' ? 'text-end' : 'text-start'}`}>{label}</th>
                  ))}</tr>
                </thead>
                <tbody className="divide-y divide-[#D9DDE8] dark:divide-[#252B5C]">
                  {shown.map(transaction => (
                    <tr key={transaction.id}>
                      <th scope="row" className={`${cellClass} text-start font-semibold`}>
                        {shopOrderReference(transaction.id)}
                        {transaction.waafiReference && <p className="mt-1 text-xs font-normal text-[#5F667A] dark:text-[#AEB4C7]" title={transaction.waafiReference}>WaafiPay · {transaction.waafiReference}</p>}
                      </th>
                      <td className={cellClass}><time dateTime={transaction.date}>{dateFormat.format(new Date(transaction.date))}</time></td>
                      <td className={cellClass}>
                        {canRecordStatus && !transaction.waafiReference ? (
                          <button type="button" className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF7817]"
                            aria-label={`Change payment status for ${shopOrderReference(transaction.id)} (${transaction.status})`}
                            onClick={() => { setEditing(transaction); setDraftStatus(transaction.status); }}>
                            <Badge variant={statusVariants[transaction.status]}>{transaction.status}</Badge>
                          </button>
                        ) : <Badge variant={statusVariants[transaction.status]}>{transaction.status}</Badge>}
                      </td>
                      <td className={`${cellClass} text-end tabular-nums`}>{amountFormat.format(transaction.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </Card>

      <Modal isOpen={!!editing} onClose={() => { if (!saving) setEditing(undefined); }} maxWidth="sm" title="Record Payment Status">
        {editing && <div className="space-y-4">
          <p className="text-sm">{shopOrderReference(editing.id)} · {amountFormat.format(editing.amount)}</p>
          <Select label="Payment status" value={draftStatus} options={statusOptions} disabled={saving}
            onChange={event => setDraftStatus(event.target.value as ShoppingPaymentStatus)} />
          <p className="text-sm text-[#5F667A] dark:text-[#AEB4C7]">Choose Paid after verifying receipt of the payment.</p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" disabled={saving} onClick={() => setEditing(undefined)}>Cancel</Button>
            <Button type="button" variant="accent" isLoading={saving} disabled={draftStatus === editing.status} onClick={saveStatus}>Save Status</Button>
          </div>
        </div>}
      </Modal>
    </div>
  );
}
