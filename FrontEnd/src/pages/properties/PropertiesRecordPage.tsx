import { useEffect, useMemo, useState } from 'react';
import { ClipboardList, Eye, RefreshCw, Search } from 'lucide-react';
import type { PropertyRecord } from '../../../../DataBase/models.ts';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { api } from '../../services/api';

const submittedDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
const preferredDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
const formatTourDate = (date: string | null) => date ? preferredDate.format(new Date(`${date}T00:00:00Z`)) : 'Not specified';
const cell = 'px-4 py-4 align-top text-sm';

export function PropertiesRecordPage() {
  const [records, setRecords] = useState<PropertyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState('');
  const [propertyId, setPropertyId] = useState('');
  const [selected, setSelected] = useState<PropertyRecord>();

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    api.getPropertyRecords(controller.signal).then(result => {
      if (!controller.signal.aborted) setRecords(result);
    }).catch(() => {
      if (!controller.signal.aborted) {
        setRecords([]);
        setError('Could not load property records. Please try again.');
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [attempt]);

  const propertyOptions = useMemo(() => {
    const options = new Map<string, string>();
    for (const record of records) {
      if (!options.has(record.propertyId)) options.set(record.propertyId, `${record.propertyTitle} · ${record.propertyLocation}`);
    }
    return [...options].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
  }, [records]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return records.filter(record =>
      (!propertyId || propertyId === record.propertyId) &&
      [record.fullName, record.phone, record.email, record.propertyTitle, record.propertyLocation, `AW-${record.propertyId}`]
        .some(value => value.toLowerCase().includes(term)));
  }, [records, search, propertyId]);

  return (
    <div className="space-y-6">
      <PageHeader title="Properties Record" subtitle="Review private viewing requests submitted through property listings."
        action={<Button variant="secondary" disabled={loading} onClick={() => setAttempt(value => value + 1)} leftIcon={<RefreshCw size={16} />}>Refresh</Button>} />
      <Card noPadding>
        <div className="grid gap-3 border-b border-[#D9DDE8] p-4 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto] sm:items-end dark:border-[#252B5C]">
          <Input type="search" label="Search" placeholder="Search name, phone, email or property…" value={search} onChange={event => setSearch(event.target.value)} leftIcon={<Search size={16} />} />
          <Select label="Property" value={propertyId} onChange={event => setPropertyId(event.target.value)} options={[{ value: '', label: 'All properties' }, ...propertyOptions]} />
          {!loading && !error && <p role="status" className="pb-3 text-sm text-[#5F667A] dark:text-[#AEB4C7]">{filtered.length} {filtered.length === 1 ? 'record' : 'records'}</p>}
        </div>
        {loading ? <p role="status" className="p-6 text-sm text-[#5F667A] dark:text-[#AEB4C7]">Loading property records…</p>
          : error ? <div className="space-y-3 p-6"><p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{error}</p><Button variant="secondary" onClick={() => setAttempt(value => value + 1)}>Try again</Button></div>
          : filtered.length === 0 ? <EmptyState icon={<ClipboardList size={28} />} title={records.length ? 'No matching records' : 'No property records yet'} description={records.length ? 'Try another search or property.' : 'Private viewing requests will appear here after submission.'} />
          : <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left">
              <thead className="bg-[#F8F9FC] text-xs font-semibold text-[#5F667A] dark:bg-[#101538] dark:text-[#AEB4C7]">
                <tr>{['Full Name', 'Phone / WhatsApp', 'Email Address', 'Property', 'Tour Date', 'Submitted', 'Actions'].map(label => <th key={label} scope="col" className="whitespace-nowrap px-4 py-4">{label}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-[#D9DDE8] dark:divide-[#252B5C]">
                {filtered.map(record => <tr key={record.id} className="hover:bg-[#FFF8F2] dark:hover:bg-[#1A2053]">
                  <th scope="row" className={`${cell} max-w-[190px] break-words font-semibold`}>{record.fullName}</th>
                  <td className={`${cell} whitespace-nowrap`}>{record.phone}</td>
                  <td className={`${cell} max-w-[220px] break-all`}>{record.email || '—'}</td>
                  <td className={`${cell} min-w-[170px] max-w-xs break-words`}><p className="font-medium">{record.propertyTitle}</p><p className="mt-1 text-xs text-[#5F667A] dark:text-[#AEB4C7]">{record.propertyLocation}</p></td>
                  <td className={`${cell} whitespace-nowrap`}>{formatTourDate(record.tourDate)}</td>
                  <td className={`${cell} whitespace-nowrap`}><time dateTime={record.createdAt}>{submittedDate.format(new Date(record.createdAt))}</time></td>
                  <td className={cell}><Button variant="ghost" size="sm" onClick={() => setSelected(record)} aria-label={`View property record for ${record.fullName}`} leftIcon={<Eye size={15} />}>View</Button></td>
                </tr>)}
              </tbody>
            </table>
          </div>}
      </Card>
      <Modal isOpen={!!selected} onClose={() => setSelected(undefined)} title="Private Viewing Request" maxWidth="lg">
        {selected && <div className="space-y-5">
          <dl className="grid gap-4 sm:grid-cols-2">
            {[
              ['Full Name', selected.fullName],
              ['Phone / WhatsApp', selected.phone],
              ['Email Address', selected.email || 'Not provided'],
              ['Preferred Tour Date', formatTourDate(selected.tourDate)],
              ['Property', selected.propertyTitle],
              ['Location', selected.propertyLocation],
              ['Property Reference', `AW-${selected.propertyId.toUpperCase()}`],
              ['Submitted', submittedDate.format(new Date(selected.createdAt))],
            ].map(([label, value]) => <div key={label} className="min-w-0"><dt className="mb-1 text-xs font-medium text-[#5F667A] dark:text-[#AEB4C7]">{label}</dt><dd className="break-words text-sm font-medium">{value}</dd></div>)}
          </dl>
          <section className="rounded-lg border border-[#D9DDE8] bg-[#F8F9FC] p-4 dark:border-[#252B5C] dark:bg-[#0B1030]">
            <h3 className="mb-2 text-sm font-semibold">Notes / Financing Inquiries</h3>
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[#5F667A] dark:text-[#AEB4C7]">{selected.notes || 'No notes provided.'}</p>
          </section>
          <div className="flex justify-end"><Button variant="secondary" onClick={() => setSelected(undefined)}>Close</Button></div>
        </div>}
      </Modal>
    </div>
  );
}
