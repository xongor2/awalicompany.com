import { useEffect, useMemo, useState } from 'react';
import { ClipboardList, Eye, RefreshCw, Search } from 'lucide-react';
import { healthRecordUrgencies, type HealthRecord } from '../../../../DataBase/models.ts';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { api } from '../../services/api';

const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
const cell = 'px-5 py-4 align-top text-sm';
const urgencyColors: Record<HealthRecord['urgency'], string> = {
  'Normal (Planning ahead)': 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  'Urgent (Within 1 to 2 weeks)': 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
  'Emergency (Immediate medical evaluation)': 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300',
};

function UrgencyBadge({ urgency }: { urgency: HealthRecord['urgency'] }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${urgencyColors[urgency]}`}>{urgency.split(' (')[0]}</span>;
}

export function HealthRecordPage() {
  const [records, setRecords] = useState<HealthRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState('');
  const [urgency, setUrgency] = useState('');
  const [selected, setSelected] = useState<HealthRecord>();

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    api.getHealthRecords(controller.signal).then(result => {
      if (!controller.signal.aborted) setRecords(result);
    }).catch(() => {
      if (!controller.signal.aborted) {
        setRecords([]);
        setError('Could not load health records. Please try again.');
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [attempt]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return records.filter(record =>
      (!urgency || record.urgency === urgency) &&
      [record.patientName, record.phone, record.specialty, record.preferredDestination].some(value => value.toLowerCase().includes(term)));
  }, [records, search, urgency]);

  return (
    <div className="space-y-6">
      <PageHeader title="Health Record" subtitle="Review medical consultation requests submitted through the Health page."
        action={<Button variant="secondary" disabled={loading} onClick={() => setAttempt(value => value + 1)} leftIcon={<RefreshCw size={16} />}>Refresh</Button>} />
      <Card noPadding>
        <div className="grid gap-3 border-b border-[#D9DDE8] p-4 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto] sm:items-end dark:border-[#252B5C]">
          <Input type="search" label="Search" placeholder="Search name, phone, specialty..." value={search}
            onChange={event => setSearch(event.target.value)} leftIcon={<Search size={16} />} />
          <Select label="Case urgency" value={urgency} onChange={event => setUrgency(event.target.value)}
            options={[{ value: '', label: 'All urgencies' }, ...healthRecordUrgencies.map(value => ({ value, label: value }))]} />
          {!loading && !error && <p role="status" className="pb-3 text-sm text-[#5F667A] dark:text-[#AEB4C7]">{filtered.length} {filtered.length === 1 ? 'record' : 'records'}</p>}
        </div>
        {loading ? <p role="status" className="p-6 text-sm text-[#5F667A] dark:text-[#AEB4C7]">Loading health records…</p>
          : error ? <div className="space-y-3 p-6"><p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{error}</p><Button variant="secondary" onClick={() => setAttempt(value => value + 1)}>Try again</Button></div>
          : filtered.length === 0 ? <EmptyState icon={<ClipboardList size={28} />} title={records.length ? 'No matching records' : 'No health records yet'}
            description={records.length ? 'Try another search or urgency.' : 'Medical consultation requests will appear here after submission.'} />
          : <div className="overflow-x-auto">
            <table className="w-full min-w-[890px] text-left">
              <thead className="bg-[#F8F9FC] text-xs font-semibold text-[#5F667A] dark:bg-[#101538] dark:text-[#AEB4C7]">
                <tr>{['Patient / Guardian', 'Phone / WhatsApp', 'Clinical Specialty', 'Destination', 'Urgency', 'Submitted', 'Actions'].map(label =>
                  <th key={label} scope="col" className="whitespace-nowrap px-5 py-4">{label}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-[#D9DDE8] dark:divide-[#252B5C]">
                {filtered.map(record => <tr key={record.id} className="hover:bg-[#FFF8F2] dark:hover:bg-[#1A2053]">
                  <th scope="row" className={`${cell} max-w-[190px] break-words font-semibold`}>{record.patientName}</th>
                  <td className={`${cell} whitespace-nowrap`}>{record.phone}</td>
                  <td className={`${cell} min-w-[165px] max-w-xs break-words`}>{record.specialty}</td>
                  <td className={`${cell} min-w-[145px]`}>{record.preferredDestination}</td>
                  <td className={cell}><UrgencyBadge urgency={record.urgency} /></td>
                  <td className={`${cell} whitespace-nowrap`}><time dateTime={record.createdAt}>{dateFormat.format(new Date(record.createdAt))}</time></td>
                  <td className={cell}><Button variant="ghost" size="sm" onClick={() => setSelected(record)}
                    aria-label={`View health record for ${record.patientName}`} leftIcon={<Eye size={15} />}>View</Button></td>
                </tr>)}
              </tbody>
            </table>
          </div>}
      </Card>
      <Modal isOpen={!!selected} onClose={() => setSelected(undefined)} title="Medical Consultation Request" maxWidth="lg">
        {selected && <div className="space-y-5">
          <dl className="grid gap-4 sm:grid-cols-2">
            {[
              ['Patient or Guardian Name', selected.patientName],
              ['Phone / WhatsApp Number', selected.phone],
              ['Clinical Specialty', selected.specialty],
              ['Preferred Destination', selected.preferredDestination],
              ['Case Urgency', selected.urgency],
              ['Submitted', dateFormat.format(new Date(selected.createdAt))],
            ].map(([label, value]) => <div key={label} className="min-w-0">
              <dt className="mb-1 text-xs font-medium text-[#5F667A] dark:text-[#AEB4C7]">{label}</dt>
              <dd className="break-words text-sm font-medium">{value}</dd>
            </div>)}
          </dl>
          <section className="rounded-lg border border-[#D9DDE8] bg-[#F8F9FC] p-4 dark:border-[#252B5C] dark:bg-[#0B1030]">
            <h3 className="mb-2 text-sm font-semibold">Medical Condition / Notes</h3>
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[#5F667A] dark:text-[#AEB4C7]">{selected.medicalNotes || 'No notes provided.'}</p>
          </section>
          <div className="flex justify-end"><Button variant="secondary" onClick={() => setSelected(undefined)}>Close</Button></div>
        </div>}
      </Modal>
    </div>
  );
}
