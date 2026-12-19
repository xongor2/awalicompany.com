import { useEffect, useMemo, useState } from 'react';
import { ClipboardList, Eye, RefreshCw, Search } from 'lucide-react';
import type { ConsultingRecord } from '../../../../DataBase/models.ts';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { api } from '../../services/api';

const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
const cell = 'px-4 py-4 align-top text-sm';

export function ConsultingRecordPage() {
  const [records, setRecords] = useState<ConsultingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState('');
  const [service, setService] = useState('');
  const [selected, setSelected] = useState<ConsultingRecord>();

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    api.getConsultingRecords(controller.signal).then(result => {
      if (!controller.signal.aborted) setRecords(result);
    }).catch(() => {
      if (!controller.signal.aborted) {
        setRecords([]);
        setError('Could not load consulting records. Please try again.');
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [attempt]);

  const serviceOptions = useMemo(() => [...new Set(records.map(record => record.serviceName))].sort(), [records]);
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return records.filter(record =>
      (!service || record.serviceName === service) &&
      [record.fullName, record.phone, record.email, record.serviceName].some(value => value.toLowerCase().includes(term)));
  }, [records, search, service]);

  return (
    <div className="space-y-6">
      <PageHeader title="Consulting Record" subtitle="Review consultation requests submitted through the Consulting page."
        action={<Button variant="secondary" disabled={loading} onClick={() => setAttempt(value => value + 1)} leftIcon={<RefreshCw size={16} />}>Refresh</Button>} />
      <Card noPadding>
        <div className="grid gap-3 border-b border-[#D9DDE8] p-4 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto] sm:items-end dark:border-[#252B5C]">
          <Input type="search" label="Search" placeholder="Search name, phone, email or service..." value={search}
            onChange={event => setSearch(event.target.value)} leftIcon={<Search size={16} />} />
          <Select label="Consulting service" value={service} onChange={event => setService(event.target.value)}
            options={[{ value: '', label: 'All services' }, ...serviceOptions.map(value => ({ value, label: value }))]} />
          {!loading && !error && <p role="status" className="pb-3 text-sm text-[#5F667A] dark:text-[#AEB4C7]">{filtered.length} {filtered.length === 1 ? 'record' : 'records'}</p>}
        </div>
        {loading ? <p role="status" className="p-6 text-sm text-[#5F667A] dark:text-[#AEB4C7]">Loading consulting records…</p>
          : error ? <div className="space-y-3 p-6"><p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{error}</p><Button variant="secondary" onClick={() => setAttempt(value => value + 1)}>Try again</Button></div>
          : filtered.length === 0 ? <EmptyState icon={<ClipboardList size={28} />} title={records.length ? 'No matching records' : 'No consulting records yet'}
            description={records.length ? 'Try another search or service.' : 'Consultation requests will appear here after submission.'} />
          : <div className="overflow-x-auto">
            <table className="w-full min-w-[790px] text-left">
              <thead className="bg-[#F8F9FC] text-xs font-semibold text-[#5F667A] dark:bg-[#101538] dark:text-[#AEB4C7]">
                <tr>{['Full Name', 'Phone Number', 'Email Address', 'Consulting Service', 'Submitted', 'Actions'].map(label =>
                  <th key={label} scope="col" className="whitespace-nowrap px-4 py-4">{label}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-[#D9DDE8] dark:divide-[#252B5C]">
                {filtered.map(record => <tr key={record.id} className="hover:bg-[#FFF8F2] dark:hover:bg-[#1A2053]">
                  <th scope="row" className={`${cell} max-w-[190px] break-words font-semibold`}>{record.fullName}</th>
                  <td className={`${cell} whitespace-nowrap`}>{record.phone}</td>
                  <td className={`${cell} max-w-[220px] break-all`}>{record.email || '—'}</td>
                  <td className={`${cell} min-w-[150px] max-w-xs break-words`}>{record.serviceName}</td>
                  <td className={`${cell} whitespace-nowrap`}><time dateTime={record.createdAt}>{dateFormat.format(new Date(record.createdAt))}</time></td>
                  <td className={cell}><Button variant="ghost" size="sm" onClick={() => setSelected(record)}
                    aria-label={`View consulting record for ${record.fullName}`} leftIcon={<Eye size={15} />}>View</Button></td>
                </tr>)}
              </tbody>
            </table>
          </div>}
      </Card>
      <Modal isOpen={!!selected} onClose={() => setSelected(undefined)} title="Consultation Request" maxWidth="lg">
        {selected && <div className="space-y-5">
          <dl className="grid gap-4 sm:grid-cols-2">
            {[
              ['Full Name', selected.fullName],
              ['Phone Number', selected.phone],
              ['Email Address', selected.email || 'Not provided'],
              ['Consulting Service', selected.serviceName],
              ['Submitted', dateFormat.format(new Date(selected.createdAt))],
            ].map(([label, value]) => <div key={label} className="min-w-0">
              <dt className="mb-1 text-xs font-medium text-[#5F667A] dark:text-[#AEB4C7]">{label}</dt>
              <dd className="break-words text-sm font-medium">{value}</dd>
            </div>)}
          </dl>
          <section className="rounded-lg border border-[#D9DDE8] bg-[#F8F9FC] p-4 dark:border-[#252B5C] dark:bg-[#0B1030]">
            <h3 className="mb-2 text-sm font-semibold">Requirements or Specific Questions</h3>
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[#5F667A] dark:text-[#AEB4C7]">{selected.notes || 'No requirements provided.'}</p>
          </section>
          <div className="flex justify-end"><Button variant="secondary" onClick={() => setSelected(undefined)}>Close</Button></div>
        </div>}
      </Modal>
    </div>
  );
}
