import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { Bell, CheckCircle2, Package } from 'lucide-react';
import type { ShoppingOrderNotification, ShoppingOrderNotifications } from '../../../../DataBase/models.ts';
import { api } from '../../services/api';
import { shopOrderReference } from '../../pages/shopping/orderReference';

interface OrderNotificationsProps {
  canOpenOrders: boolean;
  canOpenMyOrders: boolean;
}

const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function OrderNotifications({ canOpenOrders, canOpenMyOrders }: OrderNotificationsProps) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<ShoppingOrderNotifications>();
  const [error, setError] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const bell = useRef<HTMLButtonElement>(null);
  const activeRequest = useRef<AbortController | null>(null);
  const reading = useRef(new Set<number>());

  const refresh = useCallback(async () => {
    activeRequest.current?.abort();
    const request = new AbortController();
    activeRequest.current = request;
    try {
      const inbox = await api.getOrderNotifications(request.signal);
      if (!request.signal.aborted) {
        setData(inbox);
        setError(false);
      }
    } catch {
      if (!request.signal.aborted) setError(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, 15_000);
    window.addEventListener('focus', refresh);
    return () => {
      activeRequest.current?.abort();
      window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  async function markRead(notice: ShoppingOrderNotification) {
    if (notice.read || reading.current.has(notice.id)) return;
    reading.current.add(notice.id);
    try {
      await api.markOrderNotificationRead(notice.id);
      await refresh();
    } catch {
      setError(true);
    } finally {
      reading.current.delete(notice.id);
    }
  }

  async function openOrder(event: MouseEvent<HTMLAnchorElement>, notice: ShoppingOrderNotification) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || notice.read) return;
    event.preventDefault();
    if (reading.current.has(notice.id)) return;
    const href = event.currentTarget.href;
    await markRead(notice);
    window.location.assign(href);
  }

  const unread = data?.unreadCount ?? 0;
  const rowClass = 'flex w-full items-start gap-3 px-4 py-3 text-start hover:bg-[#F8F9FC] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#FF7817] dark:hover:bg-[#252B5C]/60';

  return (
    <div ref={wrapper} className="relative" onKeyDown={event => {
      if (event.key !== 'Escape' || !open) return;
      setOpen(false);
      bell.current?.focus();
    }}>
      <button
        ref={bell}
        type="button"
        className="relative rounded-lg p-2 text-[#5F667A] transition-colors hover:bg-[#EEF0F5] hover:text-[#171A2B] focus-visible:outline-2 focus-visible:outline-[#FF7817] dark:text-[#D9DDE8] dark:hover:bg-[#252B5C] dark:hover:text-white"
        aria-label={unread ? `Notifications (${unread} unread)` : 'Notifications'}
        aria-expanded={open}
        aria-controls="order-notifications"
        title="Notifications"
        onClick={() => {
          if (!open) void refresh();
          setOpen(!open);
        }}
      >
        <Bell aria-hidden="true" className="size-5" />
        {unread > 0 && <span aria-hidden="true" className="absolute -end-1 -top-1 min-w-[18px] rounded-full bg-[#B84A00] px-1 text-center text-[10px] font-bold leading-[18px] text-white ring-2 ring-white dark:ring-[#0B1030]">{unread > 99 ? '99+' : unread}</span>}
      </button>
      {open && (
        <section id="order-notifications" aria-label="Order notifications" className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-xl border border-[#D9DDE8] bg-white shadow-xl dark:border-[#343B6A] dark:bg-[#151A46] sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-2 sm:w-88">
          <div className="flex items-center justify-between gap-2 border-b border-[#E2E6EF] px-4 py-3 dark:border-[#343B6A]">
            <h2 className="font-heading text-base font-bold">Notifications</h2>
            {unread > 0 && <span className="text-xs font-semibold text-[#A84100] dark:text-[#FFB680]">{unread} unread</span>}
          </div>
          {error && <p role="status" className="px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
            Notifications couldn’t be updated. <button type="button" className="font-semibold underline" onClick={refresh}>Try again</button>
          </p>}
          {!data && !error && <p role="status" className="px-4 py-6 text-sm text-[#5F667A] dark:text-[#AEB4C7]">Loading notifications…</p>}
          {data?.notifications.length === 0 && !error && <p className="px-4 py-6 text-sm text-[#5F667A] dark:text-[#AEB4C7]">You have no notifications yet.</p>}
          {data && data.notifications.length > 0 && (
            <ul className="max-h-[min(60dvh,26rem)] divide-y divide-[#E2E6EF] overflow-y-auto dark:divide-[#343B6A]">
              {data.notifications.map(notice => {
                const placed = notice.type === 'OrderPlaced';
                const Icon = placed ? Package : CheckCircle2;
                const reference = shopOrderReference(notice.orderId);
                const path = placed ? (canOpenOrders ? '/shopping/orders' : '') : (canOpenMyOrders ? '/shopping/my-orders' : '');
                const content = (
                  <>
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#FFF1E6] text-[#A84100] dark:bg-[#FF7817]/15 dark:text-[#FFB680]">
                      <Icon aria-hidden="true" className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{placed ? `New order ${reference}` : `Order ${reference} completed`}</span>
                      {notice.customerName && <span className="block break-words text-xs text-[#5F667A] dark:text-[#AEB4C7]">{notice.customerName}</span>}
                      <time className="mt-1 block text-xs text-[#5F667A] dark:text-[#AEB4C7]" dateTime={notice.createdAt}>{date.format(new Date(notice.createdAt))}</time>
                    </span>
                    {!notice.read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-[#FF7817]"><span className="sr-only">Unread</span></span>}
                  </>
                );
                const className = `${rowClass} ${notice.read ? '' : 'bg-[#FFF7F0] dark:bg-[#FF7817]/10'}`;
                return (
                  <li key={notice.id}>
                    {path ? <a href={`${path}?order=${encodeURIComponent(notice.orderId)}`} className={className} onClick={event => { void openOrder(event, notice); }}>{content}</a>
                      : <button type="button" className={className} onClick={() => { void markRead(notice); }}>{content}</button>}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
