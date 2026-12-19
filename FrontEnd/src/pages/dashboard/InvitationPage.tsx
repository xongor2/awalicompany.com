import { useEffect, useState, type FormEvent } from 'react';
import { Download, Eye, MailPlus, Pencil, Plus, Search, Settings, Trash2 } from 'lucide-react';
import type { Invitation, InvitationGuest, InvitationInput } from '../../../../DataBase/models.ts';
import { PageHeader } from '../../components/layout/PageHeader';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ActionMenu } from '../../components/ui/Dropdown';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { TableSkeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../components/ui/Toast';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';

const emptyGuest = (): InvitationGuest => ({ name: '', passportNumber: '', nationality: '' });
const initialForm = (): InvitationInput => ({
  letterDate: new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Mogadishu' }),
  recipientSomali: 'Hoggaanka Socdaalka iyo Jinsiyadda - Aden Adde International Airport',
  recipientEnglish: 'Immigration and Naturalization Directorate - Aden Adde International Airport',
  guests: [emptyGuest()],
  signedBy: 'Authorized Representative',
});

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
const cell = 'px-5 py-4';
const message = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.';

function readPng(file: File): Promise<string> {
  if (file.type !== 'image/png' || file.size > 3_000_000) return Promise.reject(new Error('Choose a PNG file up to 3 MB.'));
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });
}

function InvitationSettings({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [signature, setSignature] = useState<File>();
  const [stamp, setStamp] = useState<File>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!signature || !stamp || saving) return;
    setSaving(true);
    setError('');
    try {
      const [signatureData, stampData] = await Promise.all([readPng(signature), readPng(stamp)]);
      await api.saveInvitationBranding(signatureData, stampData);
      onSaved();
    } catch (error) { setError(message(error)); }
    finally { setSaving(false); }
  }

  return (
    <Modal isOpen title="Invitation Settings" onClose={() => { if (!saving) onClose(); }}>
      <form className="space-y-4" onSubmit={save}>
        <p className="text-sm text-[#5F667A] dark:text-[#AEB4C7]">Upload the approved transparent PNG signature and company stamp.</p>
        <Input label="Company signature" type="file" accept="image/png" required disabled={saving} onChange={event => setSignature(event.target.files?.[0])} />
        <Input label="Company stamp" type="file" accept="image/png" required disabled={saving} onChange={event => setStamp(event.target.files?.[0])} />
        {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
        <div className="flex justify-end gap-3"><Button type="button" variant="secondary" disabled={saving} onClick={onClose}>Cancel</Button><Button type="submit" variant="accent" isLoading={saving} disabled={!signature || !stamp}>Save Settings</Button></div>
      </form>
    </Modal>
  );
}

function InvitationPreview({ invitation, onClose }: { invitation: Invitation; onClose: () => void }) {
  const [pdfUrl, setPdfUrl] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let url = '';
    setPdfUrl('');
    setError('');
    api.getInvitationPdf(invitation.id, controller.signal).then(pdf => {
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(pdf);
      setPdfUrl(url);
    }).catch(error => {
      if (!controller.signal.aborted) setError(message(error));
    });
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  }, [invitation.id, attempt]);

  return (
    <Modal isOpen title={`Invitation ${invitation.invitationNumber}`} onClose={onClose} maxWidth="4xl">
      {error ? <div className="space-y-3"><p role="alert" className="text-sm text-rose-600">{error}</p><Button variant="secondary" onClick={() => setAttempt(value => value + 1)}>Try again</Button></div>
        : pdfUrl ? <div className="space-y-4">
          <div className="flex justify-end"><a href={pdfUrl} download={`${invitation.invitationNumber}.pdf`} className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#FF7817] px-4 text-sm font-semibold text-white hover:bg-[#E66606]"><Download size={16} /> Download PDF</a></div>
          <iframe src={pdfUrl} title={`Preview of ${invitation.invitationNumber}`} className="h-[65vh] w-full rounded-lg border border-[#D9DDE8] bg-white" />
        </div> : <p role="status" className="py-10 text-center text-sm">Preparing invitation PDF…</p>}
    </Modal>
  );
}

export function InvitationPage() {
  const { user } = useAuth();
  const [brandingConfigured, setBrandingConfigured] = useState<boolean>();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [invitations, setInvitations] = useState<Invitation[]>();
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [form, setForm] = useState<InvitationInput>(initialForm);
  const [editing, setEditing] = useState<Invitation>();
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [previewing, setPreviewing] = useState<Invitation>();
  const [deleting, setDeleting] = useState<Invitation>();
  const [isDeleting, setIsDeleting] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    const controller = new AbortController();
    api.getInvitationBranding(controller.signal).then(result => {
      if (!controller.signal.aborted) setBrandingConfigured(result.configured);
    }).catch(error => { if (!controller.signal.aborted) showToast(message(error), 'error'); });
    return () => controller.abort();
  }, [showToast]);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    api.getInvitations(controller.signal).then(result => {
      if (!controller.signal.aborted) setInvitations(result);
    }).catch(error => {
      if (!controller.signal.aborted) setError(message(error));
    });
    return () => controller.abort();
  }, [refresh]);

  function openForm(invitation?: Invitation) {
    setEditing(invitation);
    setForm(invitation ? {
      letterDate: invitation.letterDate, recipientSomali: invitation.recipientSomali,
      recipientEnglish: invitation.recipientEnglish, guests: invitation.guests.map(guest => ({ ...guest })),
      signedBy: invitation.signedBy,
    } : initialForm());
    setFormError('');
    setFormOpen(true);
  }

  function setField<K extends keyof InvitationInput>(field: K, value: InvitationInput[K]) {
    setForm(current => ({ ...current, [field]: value }));
  }

  function setGuest(index: number, field: keyof InvitationGuest, value: string) {
    setForm(current => ({ ...current, guests: current.guests.map((guest, i) => i === index ? { ...guest, [field]: value } : guest) }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setFormError('');
    try {
      const saved = await api.saveInvitation(form, editing?.id);
      setInvitations(current => current ? [saved, ...current.filter(row => row.id !== saved.id)].sort((a, b) => b.id.length - a.id.length || b.id.localeCompare(a.id)) : current);
      setRefresh(current => current + 1);
      setFormOpen(false);
      showToast(editing ? 'Invitation updated.' : 'Invitation created.', 'success');
      setPreviewing(saved);
    } catch (error) {
      setFormError(message(error));
    } finally { setSaving(false); }
  }

  async function download(invitation: Invitation) {
    try {
      const pdf = await api.getInvitationPdf(invitation.id);
      const url = URL.createObjectURL(pdf);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${invitation.invitationNumber}.pdf`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) { showToast(message(error), 'error'); }
  }

  async function remove() {
    if (!deleting || isDeleting) return;
    setIsDeleting(true);
    try {
      await api.deleteInvitation(deleting.id);
      setInvitations(current => current?.filter(row => row.id !== deleting.id));
      setRefresh(current => current + 1);
      setDeleting(undefined);
      showToast('Invitation deleted.', 'success');
    } catch (error) { showToast(message(error), 'error'); }
    finally { setIsDeleting(false); }
  }

  const term = search.trim().toLowerCase();
  const shown = invitations?.filter(invitation => !term || [invitation.invitationNumber, invitation.recipientSomali, invitation.recipientEnglish,
    ...invitation.guests.flatMap(guest => [guest.name, guest.passportNumber, guest.nationality])].some(value => value.toLowerCase().includes(term)));

  return (
    <div className="space-y-5">
      <PageHeader title="Invitation" subtitle="Create, manage and download bilingual invitation letters." action={<>
        {user?.role === 'Admin' && <Button variant="secondary" leftIcon={<Settings size={16} />} onClick={() => setSettingsOpen(true)}>Settings</Button>}
        <Button variant="accent" leftIcon={<Plus size={18} />} onClick={() => openForm()}>Add Invitation</Button>
      </>} />
      {brandingConfigured === false && <Card className="border-amber-300"><p className="text-sm text-amber-800 dark:text-amber-300">{user?.role === 'Admin' ? 'Configure the company signature and stamp in Settings before downloading PDFs.' : 'The company signature and stamp must be configured by an Admin before downloading PDFs.'}</p></Card>}
      <Card noPadding>
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D9DDE8] p-4 dark:border-[#252B5C]">
          <div className="w-full max-w-lg"><Input type="search" placeholder="Search invitation number, guest or passport…" aria-label="Search invitations" leftIcon={<Search size={16} />} value={search} onChange={event => setSearch(event.target.value)} /></div>
          {shown && <p className="text-sm text-[#5F667A] dark:text-[#AEB4C7]" role="status">{shown.length} {shown.length === 1 ? 'invitation' : 'invitations'}</p>}
        </div>
        {error ? <div className="space-y-3 p-5"><p role="alert" className="text-sm text-rose-600">{error}</p><Button variant="secondary" onClick={() => setRefresh(value => value + 1)}>Try again</Button></div>
          : !shown ? <TableSkeleton rows={3} cols={5} />
          : !shown.length ? <EmptyState icon={<MailPlus size={28} />} title={invitations?.length ? 'No matching invitations' : 'No invitations yet'} description={invitations?.length ? 'Try another search.' : 'Create your first invitation letter.'} actionLabel={invitations?.length ? undefined : 'Add Invitation'} onAction={() => openForm()} />
          : <div className="overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead className="bg-[#F8F9FC] text-xs font-semibold uppercase text-[#5F667A] dark:bg-[#101538] dark:text-[#AEB4C7]">
                <tr>{['Invitation', 'Guest', 'Recipient', 'Date', 'Actions'].map(label => <th key={label} scope="col" className={`whitespace-nowrap px-5 py-3 ${label === 'Actions' ? 'text-center' : 'text-start'}`}>{label}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-[#D9DDE8] dark:divide-[#252B5C]">
                {shown.map(invitation => (
                  <tr key={invitation.id}>
                    <th scope="row" className={`${cell} whitespace-nowrap text-start font-semibold text-[#0F4C81] dark:text-blue-300`}>{invitation.invitationNumber}</th>
                    <td className={cell}><p className="font-semibold">{invitation.guests[0].name}</p><p className="mt-1 text-xs text-[#5F667A] dark:text-[#AEB4C7]">{invitation.guests.length > 1 ? `${invitation.guests.length} guests` : invitation.guests[0].nationality}</p></td>
                    <td className={`${cell} min-w-48 text-[#5F667A] dark:text-[#AEB4C7]`}>{invitation.recipientEnglish}</td>
                    <td className={`${cell} whitespace-nowrap`}>{dateFormat.format(new Date(`${invitation.letterDate}T00:00:00Z`))}</td>
                    <td className={`${cell} text-center`}><ActionMenu floating actions={[
                      { label: 'View', icon: <Eye size={16} />, onClick: () => setPreviewing(invitation) },
                      { label: 'Download PDF', icon: <Download size={16} />, onClick: () => void download(invitation) },
                      { label: 'Edit', icon: <Pencil size={16} />, onClick: () => openForm(invitation) },
                      { label: 'Delete', icon: <Trash2 size={16} />, variant: 'danger', onClick: () => setDeleting(invitation) },
                    ]} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>}
      </Card>

      <Modal isOpen={formOpen} onClose={() => { if (!saving) setFormOpen(false); }} title={editing ? `Edit ${editing.invitationNumber}` : 'Add Invitation'} maxWidth="3xl">
        <form className="space-y-5" onSubmit={save}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Invitation number" value={editing?.invitationNumber ?? 'Assigned automatically'} readOnly />
            <Input label="Date" type="date" value={form.letterDate} onChange={event => setField('letterDate', event.target.value)} required disabled={saving} />
          </div>
          <Input label="Ku (Somali)" value={form.recipientSomali} onChange={event => setField('recipientSomali', event.target.value)} maxLength={240} required disabled={saving} />
          <Input label="To (English)" value={form.recipientEnglish} onChange={event => setField('recipientEnglish', event.target.value)} maxLength={240} required disabled={saving} />
          <fieldset className="space-y-3 rounded-xl border border-[#D9DDE8] p-4 dark:border-[#252B5C]">
            <legend className="px-2 font-semibold">Guest details</legend>
            {form.guests.map((guest, index) => <div key={index} className="space-y-3 rounded-lg bg-[#F8F9FC] p-3 dark:bg-[#101538]">
              <div className="flex items-center justify-between"><span className="text-sm font-semibold">Guest {index + 1}</span>{form.guests.length > 1 && <Button type="button" size="sm" variant="ghost" disabled={saving} onClick={() => setField('guests', form.guests.filter((_, i) => i !== index))} leftIcon={<Trash2 size={14} />}>Remove</Button>}</div>
              <Input id={`guest-name-${index}`} label="Full name" value={guest.name} onChange={event => setGuest(index, 'name', event.target.value)} maxLength={150} required disabled={saving} />
              <div className="grid gap-3 sm:grid-cols-2">
                <Input id={`guest-passport-${index}`} label="Passport No" value={guest.passportNumber} onChange={event => setGuest(index, 'passportNumber', event.target.value)} maxLength={40} required disabled={saving} />
                <Input id={`guest-nationality-${index}`} label="Nationality" value={guest.nationality} onChange={event => setGuest(index, 'nationality', event.target.value)} maxLength={80} required disabled={saving} />
              </div>
            </div>)}
            <Button type="button" variant="secondary" size="sm" leftIcon={<Plus size={16} />} disabled={saving || form.guests.length >= 30} onClick={() => setField('guests', [...form.guests, emptyGuest()])}>Add Guest</Button>
          </fieldset>
          <Input label="Signed by" value={form.signedBy} onChange={event => setField('signedBy', event.target.value)} maxLength={150} required disabled={saving} helperText="The approved bilingual letter, company signature and stamp are included in the PDF." />
          {formError && <p role="alert" className="text-sm text-rose-600">{formError}</p>}
          <div className="flex justify-end gap-3 border-t border-[#D9DDE8] pt-4 dark:border-[#252B5C]">
            <Button type="button" variant="secondary" disabled={saving} onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent" isLoading={saving}>{editing ? 'Save Changes' : 'Create Invitation'}</Button>
          </div>
        </form>
      </Modal>

      {previewing && <InvitationPreview invitation={previewing} onClose={() => setPreviewing(undefined)} />}
      {settingsOpen && <InvitationSettings onClose={() => setSettingsOpen(false)} onSaved={() => { setSettingsOpen(false); setBrandingConfigured(true); showToast('Invitation settings saved.', 'success'); }} />}
      <ConfirmModal isOpen={!!deleting} title="Delete invitation?" message={`Remove ${deleting?.invitationNumber ?? 'this invitation'} from your invitation records?`} confirmText="Delete Invitation" isLoading={isDeleting} onClose={() => { if (!isDeleting) setDeleting(undefined); }} onConfirm={remove} />
    </div>
  );
}
