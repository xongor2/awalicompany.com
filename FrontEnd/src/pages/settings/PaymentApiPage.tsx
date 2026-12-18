import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Pencil, ShieldAlert, ShieldCheck, Smartphone, Unplug } from 'lucide-react';
import type { PaymentGateway, PaymentGatewayInput, PaymentGatewaySettings, PaymentGatewayTestResult } from '../../../../DataBase/models.ts';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { api } from '../../services/api';

const blankForm: PaymentGatewayInput = { merchantUid: '', apiUserId: '', apiKey: '', isLive: true };
const modeOptions = [
  { value: 'live', label: 'Dhab — lacag dhab ah' },
  { value: 'sandbox', label: 'Tijaabo — sandbox, lacag ma dhaqaaqdo' },
];
const muted = 'text-sm leading-relaxed text-[#5F667A] dark:text-[#AEB4C7]';
const heading = 'font-heading text-lg font-bold text-[#171A2B] dark:text-white';
const dangerNotice = 'flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/30 dark:text-rose-200';
const accentNotice = 'flex items-start gap-3 rounded-lg border border-[#FF7817]/30 bg-[#FFF6EF] p-3.5 text-sm text-[#9A450B] dark:bg-[#FF7817]/10 dark:text-[#FFA057]';
const successNotice = 'flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800 dark:border-emerald-700/50 dark:bg-emerald-950/30 dark:text-emerald-200';
const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Mogadishu' });

function SecretInput({ label, value, placeholder, required, onChange, disabled, helper }: {
  label: string;
  value: string;
  placeholder: string;
  required: boolean;
  onChange: (value: string) => void;
  disabled: boolean;
  helper?: string;
}) {
  const [visible, setVisible] = useState(false);
  const id = `payment-${label.toLowerCase()}`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">
        {label} {required && <span className="text-[#E66606]" aria-hidden="true">*</span>}
      </label>
      <Input id={id} type={visible ? 'text' : 'password'} value={value} placeholder={placeholder}
        required={required} autoComplete="new-password" autoCapitalize="none" spellCheck={false}
        disabled={disabled} onChange={event => onChange(event.target.value)} helperText={helper}
        rightElement={<button type="button" onClick={() => setVisible(current => !current)} aria-label={`${visible ? 'Qari' : 'Muuji'} ${label}`}
          aria-pressed={visible} className="rounded p-1 text-[#5F667A] hover:text-[#FF7817] focus-visible:outline-2 focus-visible:outline-[#FF7817] dark:text-[#AEB4C7]">
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>} />
    </div>
  );
}

function ConnectionStatus({ gateway, disabled, onEdit, onDisconnect }: {
  gateway: PaymentGateway;
  disabled: boolean;
  onEdit: () => void;
  onDisconnect: () => void;
}) {
  const [showIds, setShowIds] = useState(false);
  const Icon = gateway.connected ? ShieldCheck : ShieldAlert;
  return (
    <Card>
      <div className="flex flex-wrap items-start gap-4">
        <div className={`grid size-12 shrink-0 place-items-center rounded-xl ${gateway.connected ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-[#FFF0E4] text-[#E66606] dark:bg-[#FF7817]/10 dark:text-[#FFA057]'}`}>
          <Icon size={25} aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className={heading}>{gateway.connected ? 'Hormuud — waa la xiriiriyay' : 'Weli lama xirin'}</h2>
          <p className={`${muted} mt-1`}>{gateway.connected ? 'Koontada ganacsiga ee AW Ali Company' : 'Saddexda xog ee Hormuud kuu soo diray ku qor hoosta.'}</p>
        </div>
        {gateway.connected && <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" size="sm" disabled={disabled} onClick={onEdit} leftIcon={<Pencil size={14} />}>Beddel</Button>
          <Button type="button" variant="secondary" size="sm" disabled={disabled} onClick={onDisconnect} leftIcon={<Unplug size={15} />} className="text-rose-700 dark:text-rose-300">Goo</Button>
        </div>}
      </div>
      {gateway.connected && <div className="mt-5 border-t border-[#D9DDE8] pt-5 dark:border-[#252B5C]">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Xogta xiriirka</h3>
          <button type="button" className="flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium text-[#E66606] focus-visible:outline-2 focus-visible:outline-[#FF7817] dark:text-[#FFA057]"
            aria-label={showIds ? 'Qari aqoonsiyada Hormuud' : 'Muuji aqoonsiyada Hormuud'} aria-pressed={showIds} onClick={() => setShowIds(value => !value)}>
            {showIds ? <EyeOff size={16} /> : <Eye size={16} />} {showIds ? 'Qari' : 'Muuji'}
          </button>
        </div>
        <dl className="grid gap-4 rounded-lg bg-[#F8F9FC] p-4 text-sm sm:grid-cols-2 dark:bg-[#0B1030]">
          <div><dt className={muted}>MERCHANT_U_ID</dt><dd className="mt-1 break-all font-medium">{showIds ? gateway.merchantUid : '••••••••'}</dd></div>
          <div><dt className={muted}>MERCHANT_API_USER_ID</dt><dd className="mt-1 break-all font-medium">{showIds ? gateway.apiUserId : '••••••••'}</dd></div>
          <div><dt className={muted}>MERCHANT_API_KEY</dt><dd className="mt-1 break-all font-medium">••••••••{gateway.apiKeyTail}</dd></div>
          <div><dt className={muted}>Nooca</dt><dd className="mt-1 font-medium">{gateway.isLive ? 'Dhab' : 'Sandbox'}</dd></div>
          <div className="sm:col-span-2"><dt className={muted}>Tijaabadii ugu dambaysay</dt><dd className="mt-1 font-medium">{gateway.verifiedAt ? dateFormat.format(new Date(gateway.verifiedAt)) : 'Weli lama tijaabin'}</dd></div>
        </dl>
      </div>}
    </Card>
  );
}

export function PaymentApiPage() {
  const [settings, setSettings] = useState<PaymentGatewaySettings>();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<PaymentGatewayInput>({ ...blankForm });
  const [operation, setOperation] = useState<'save' | 'delete' | 'test' | null>(null);
  const operationRef = useRef(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [phone, setPhone] = useState('');
  const [amount, setAmount] = useState('0.01');
  const [testResult, setTestResult] = useState<PaymentGatewayTestResult>();
  const [testError, setTestError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');
    api.getPaymentGateway(controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setSettings(result);
      setEditing(!result.gateway.connected);
      setForm({ ...blankForm, isLive: result.gateway.connected ? result.gateway.isLive : true });
    }).catch((failure) => {
      if (!controller.signal.aborted) setLoadError(failure instanceof Error ? failure.message : 'Xogta Hormuud lama soo qaadi karin.');
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [attempt]);

  const gateway = settings?.gateway;
  const busy = operation !== null;
  const setGateway = (value: PaymentGateway) => setSettings(current => current ? { ...current, gateway: value } : current);

  function beginEdit() {
    if (!gateway?.connected) return;
    setForm({ merchantUid: gateway.merchantUid, apiUserId: gateway.apiUserId, apiKey: '', isLive: gateway.isLive });
    setMessage('');
    setError('');
    setEditing(true);
  }

  function cancelEdit() {
    setForm({ ...blankForm, isLive: gateway?.connected ? gateway.isLive : true });
    setError('');
    setEditing(false);
  }

  function startOperation(value: 'save' | 'delete' | 'test') {
    if (operationRef.current) return false;
    operationRef.current = true;
    setOperation(value);
    return true;
  }

  function finishOperation() {
    operationRef.current = false;
    setOperation(null);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!settings?.ready || !startOperation('save')) return;
    setMessage('');
    setError('');
    try {
      const result = await api.savePaymentGateway({
        ...form, merchantUid: form.merchantUid.trim(), apiUserId: form.apiUserId.trim(), apiKey: form.apiKey.trim(),
      });
      setGateway(result.gateway);
      setMessage(result.message);
      setForm({ ...blankForm, isLive: result.gateway.connected ? result.gateway.isLive : true });
      setEditing(false);
      setTestResult(undefined);
      setTestError('');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Xogta lama kaydin.');
    } finally {
      finishOperation();
    }
  }

  async function disconnect() {
    if (!startOperation('delete')) return;
    setError('');
    setMessage('');
    try {
      const result = await api.disconnectPaymentGateway();
      setGateway(result.gateway);
      setConfirmDisconnect(false);
      setForm({ ...blankForm });
      setPhone('');
      setAmount('0.01');
      setTestResult(undefined);
      setTestError('');
      setEditing(true);
      setMessage(result.message);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Xiriirka lama goyn.');
      setConfirmDisconnect(false);
    } finally {
      finishOperation();
    }
  }

  async function test(event: FormEvent) {
    event.preventDefault();
    if (!gateway?.connected || !settings?.ready || !startOperation('test')) return;
    setTestResult(undefined);
    setTestError('');
    try {
      const result = await api.testPaymentGateway(phone.trim(), Number(amount), gateway.isLive);
      setTestResult(result);
      setGateway(result.gateway);
    } catch (failure) {
      setTestError(`${failure instanceof Error ? failure.message : 'Codsiga waa fashilmay.'} Hubi transaction-ka ka hor intaadan mar kale tijaabin.`);
    } finally {
      finishOperation();
    }
  }

  return (
    <div className="w-full max-w-[820px] min-w-0 space-y-6">
      <PageHeader title="API" subtitle="Ku xir koontadaada ganacsi ee Hormuud, si lacagta macaamiishu toos kuugu soo gasho." />
      {loading ? <Card><p role="status" className={muted}>Waa la soo qaadayaa...</p></Card>
        : loadError ? <Card><p role="alert" className="mb-3 text-sm text-rose-700 dark:text-rose-300">{loadError}</p><Button variant="secondary" onClick={() => setAttempt(value => value + 1)}>Dib u tijaabi</Button></Card>
          : settings && gateway && <>
            {!settings.ready && <div role="alert" className={dangerNotice}>
              <AlertCircle size={20} className="shrink-0" aria-hidden="true" />
              <span>Server-ku weli diyaar uma aha xogta lacag-bixinta. La xiriir AW Ali Company.</span>
            </div>}
            <ConnectionStatus key={gateway.connected ? gateway.updatedAt : 'disconnected'} gateway={gateway} disabled={busy || editing} onEdit={beginEdit} onDisconnect={() => setConfirmDisconnect(true)} />
            {message && <div role="status" className={successNotice}><CheckCircle2 size={19} className="shrink-0" />{message}</div>}
            {error && <div role="alert" className={dangerNotice}><AlertCircle size={19} className="shrink-0" />{error}</div>}
            {editing && <Card>
              <div className="mb-5 flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#FFF0E4] text-[#E66606] dark:bg-[#FF7817]/10 dark:text-[#FFA057]"><KeyRound size={20} /></span>
                <h2 className={heading}>{gateway.connected ? 'Beddel xogta Hormuud' : 'Ku xir Hormuud'}</h2>
              </div>
              <form className="space-y-5" onSubmit={save}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <SecretInput label="MERCHANT_U_ID" value={form.merchantUid} placeholder="Tusaale: M0910291" required disabled={busy}
                    onChange={merchantUid => setForm(current => ({ ...current, merchantUid }))} />
                  <SecretInput label="MERCHANT_API_USER_ID" value={form.apiUserId} placeholder="Tusaale: 1000416" required disabled={busy}
                    onChange={apiUserId => setForm(current => ({ ...current, apiUserId }))} />
                </div>
                <SecretInput label="MERCHANT_API_KEY" value={form.apiKey} placeholder={gateway.connected ? 'Bannaan ka tag haddii aanad beddelayn' : 'API Key-gaaga'}
                  required={!gateway.connected} disabled={busy} onChange={apiKey => setForm(current => ({ ...current, apiKey }))}
                  helper="Afarta xaraf ee ugu dambeeya oo keliya ayaa laga arki karaa API Key-ga kaydsan." />
                <Select label="Nooca" value={form.isLive ? 'live' : 'sandbox'} options={modeOptions} disabled={busy}
                  onChange={event => setForm(current => ({ ...current, isLive: event.target.value === 'live' }))} />
                <div className="rounded-lg border border-[#D9DDE8] bg-[#F8F9FC] p-3 dark:border-[#252B5C] dark:bg-[#0B1030]">
                  <p className="text-xs font-semibold text-[#5F667A] dark:text-[#AEB4C7]">API Endpoint</p>
                  <p className="mt-1 break-all font-mono text-xs text-[#151A46] dark:text-[#D9DDE8]">{form.isLive ? settings.endpoints.live : settings.endpoints.sandbox}</p>
                </div>
                <div className="flex flex-wrap justify-end gap-2 border-t border-[#D9DDE8] pt-4 dark:border-[#252B5C]">
                  {gateway.connected && <Button type="button" variant="secondary" disabled={busy} onClick={cancelEdit}>Ka noqo</Button>}
                  <Button type="submit" variant="accent" isLoading={operation === 'save'} disabled={!settings.ready || busy}>{operation === 'save' ? 'Waa la kaydinayaa...' : 'Kaydi'}</Button>
                </div>
              </form>
            </Card>}
            {gateway.connected && !editing && <Card>
              <h2 className={`${heading} mb-4 flex items-center gap-2`}><Smartphone size={21} className="text-[#E66606] dark:text-[#FFA057]" /> Tijaabi xiriirka</h2>
              <div className={gateway.isLive ? accentNotice : 'rounded-lg border border-[#D9DDE8] bg-[#F8F9FC] p-3.5 text-sm dark:border-[#252B5C] dark:bg-[#0B1030]'}>
                {gateway.isLive && <AlertCircle size={19} className="shrink-0" aria-hidden="true" />}
                <span>{gateway.isLive ? 'Tanu waa lacag dhab ah. Numberkaaga ayaa laga qaadayaa, koontadaada ganacsina way gelaysaa.' : 'Sandbox — lacag dhab ah ma dhaqaaqayso.'}</span>
              </div>
              <form onSubmit={test} className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input label="Numberkaaga" type="tel" placeholder="0611234567" required value={phone} disabled={busy} onChange={event => setPhone(event.target.value)} />
                  <Input label="Qiimaha (USD)" type="number" min="0.01" step="0.01" max="9999999999.99" required value={amount} disabled={busy} onChange={event => setAmount(event.target.value)} />
                </div>
                <p className={muted}>Codsiga ku ansixi taleefankaaga. Tijaabadani ma abuurayso iib ama diiwaan xisaabeed.</p>
                {testResult && <div className={testResult.ok ? successNotice : testResult.unknown ? accentNotice : dangerNotice} role="status">
                  {testResult.ok ? <CheckCircle2 size={19} className="shrink-0" /> : <AlertCircle size={19} className="shrink-0" />}
                  <div className="min-w-0 space-y-1">
                    <p>{testResult.message}</p>
                    {testResult.transactionId && <p className="break-all text-xs">Transaction ID: {testResult.transactionId}</p>}
                    <p className="break-all text-xs">Reference: {testResult.referenceId}</p>
                  </div>
                </div>}
                {testError && <p role="alert" className={dangerNotice}>{testError}</p>}
                <Button type="submit" variant="accent" isLoading={operation === 'test'} disabled={!settings.ready || busy}>
                  {operation === 'test' ? 'Waa la sugayaa...' : 'Tijaabi'}
                </Button>
              </form>
            </Card>}
            <Card>
              <h2 className={heading}>Xaggee laga helaa?</h2>
              <p className={`${muted} mt-2`}>Hormuud ayaa ku siinaya saddexdan xog markaad diiwaangeliso koontada ganacsiga. Ganacsi kastaa wuxuu leeyahay koonto u gaar ah. Lacagta waxay toos ugu dhacaysaa koontada ganacsiga ee AW Ali Company. API Key-gaaga meel ammaan ah ku hay, hana la wadaagin cid kale.</p>
            </Card>
          </>}
      <ConfirmModal isOpen={confirmDisconnect} onClose={() => { if (!busy) setConfirmDisconnect(false); }} onConfirm={disconnect}
        title="Goo xiriirka Hormuud" message="Ma hubtaa? Xogta Hormuud waa la tirtirayaa, waana inaad dib u galisaa."
        confirmText="Goo" cancelText="Ka noqo" isLoading={operation === 'delete'} />
    </div>
  );
}
