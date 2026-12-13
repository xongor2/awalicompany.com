import { useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { mobileMoneyProviders, type ShopCheckoutDetails, type ShopCheckoutInput, type ShoppingOrder } from '../../../../DataBase/models.ts';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { api } from '../../services/api';
import type { ShopCart } from './useShopCart';
import { useShopCatalog } from './useShopCatalog';

interface ShopCheckoutPageProps {
  shopCart: ShopCart;
  onBackToCart: () => void;
  onSignIn: () => void;
}

const cardClass = 'rounded-2xl border border-[#E2E6EF] bg-white p-5 dark:border-[#202754] dark:bg-[#101537] sm:p-6';

export function ShopCheckoutPage({ shopCart, onBackToCart, onSignIn }: ShopCheckoutPageProps) {
  const { user } = useAuth();
  const { language } = useLanguage();
  const { cart, removeOrderedItems } = shopCart;
  const { state, retry } = useShopCatalog(cart.size > 0);
  const [customerName, setCustomerName] = useState(user?.name ?? '');
  const [billing, setBilling] = useState<ShopCheckoutDetails>({
    country: '', city: '', phone: user?.phone ?? '', provider: 'EVC Plus',
  });
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<Pick<ShoppingOrder, 'id' | 'status' | 'total'> | null>(null);
  const request = useRef<{ key: string; id: string } | null>(null);
  const submitting = useRef(false);
  const formatPrice = new Intl.NumberFormat(language, { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol' });
  const catalog = new Map(state.status === 'ready' ? state.catalog.products.map(product => [product.id, product]) : []);
  const items = [...cart].map(([productId, quantity]) => ({ productId, quantity, product: catalog.get(productId) }));
  const hasUnavailableItems = items.some(({ product, quantity }) => !product || quantity > product.availableQuantity);
  const totalCents = items.reduce((total, { product, quantity }) =>
    total + (product ? Math.round(product.price * 100) * Math.min(quantity, product.availableQuantity) : 0), 0);
  const canPlace = state.status === 'ready' && !hasUnavailableItems && items.length > 0 && items.length <= 50;

  async function placeOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !canPlace || submitting.current) return;
    const phone = billing.phone.trim();
    const phoneLength = phone.replace(/\D/g, '').length;
    if (!customerName.trim() || !billing.country.trim() || !billing.city.trim()) {
      setError('Enter your full name, country, and city.');
      return;
    }
    if (!/^\+?[\d ().-]+$/.test(phone) || phoneLength < 6 || phoneLength > 15) {
      setError('Enter a valid mobile money phone number.');
      return;
    }
    const draft: Omit<ShopCheckoutInput, 'id'> = {
      customerName: customerName.trim(),
      billing: { country: billing.country.trim(), city: billing.city.trim(), provider: billing.provider, phone },
      items: items.map(({ productId, quantity }) => ({ productId, quantity })),
      expectedTotalCents: totalCents,
    };
    const key = JSON.stringify(draft);
    if (request.current?.key !== key) request.current = { key, id: crypto.randomUUID() };
    submitting.current = true;
    setPlacing(true);
    setError('');
    try {
      const order = await api.placeShopOrder({ id: request.current.id, ...draft });
      setReceipt(order);
      removeOrderedItems(draft.items);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The order could not be placed. Try again.');
    } finally {
      submitting.current = false;
      setPlacing(false);
    }
  }

  return (
    <section className="mx-auto max-w-[1240px] px-4 py-10 sm:px-8 sm:py-14 lg:px-12">
      <Button type="button" variant="ghost" className="-ms-3 mb-4" disabled={placing}
        leftIcon={<ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />} onClick={onBackToCart}>
        Back to cart
      </Button>
      <h1 className="font-heading text-4xl font-black tracking-tight sm:text-5xl">Checkout</h1>
      {!receipt && cart.size > 0 && (
        <p className="mb-8 mt-2 text-sm text-[#5F667A] dark:text-[#AEB4C7]">Review your cart and choose a payment method.</p>
      )}

      {receipt ? (
        <div className={`${cardClass} mt-7 max-w-xl`} role="status">
          <CheckCircle2 aria-hidden="true" className="mb-3 size-8 text-emerald-600 dark:text-emerald-300" />
          <h2 className="font-heading text-2xl font-bold">Order placed</h2>
          <p className="mt-2">Order #{receipt.id.slice(0, 8).toUpperCase()} · {formatPrice.format(receipt.total)}</p>
          <p className="mt-2 text-sm text-[#5F667A] dark:text-[#AEB4C7]">
            {receipt.status === 'Pending' ? 'Payment pending. You have not been charged.' : `Order status: ${receipt.status}.`}
          </p>
        </div>
      ) : cart.size === 0 ? (
        <p role="status" className={`${cardClass} mt-7`}>Your cart is empty.</p>
      ) : (
        <form onSubmit={placeOrder} className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(17rem,1fr)]">
          <div className="min-w-0 space-y-5">
            <section aria-labelledby="billing-title" className={cardClass}>
              <h2 id="billing-title" className="mb-5 font-heading text-2xl font-bold">Billing info</h2>
              <fieldset disabled={!user || placing} className="grid min-w-0 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Input label="Full name" id="checkout-name" autoComplete="name" required maxLength={191}
                    value={customerName} onChange={event => setCustomerName(event.target.value)} />
                </div>
                <Input label="Country" id="checkout-country" autoComplete="country-name" required maxLength={100}
                  value={billing.country} onChange={event => setBilling(previous => ({ ...previous, country: event.target.value }))} />
                <Input label="City" id="checkout-city" autoComplete="address-level2" required maxLength={100}
                  value={billing.city} onChange={event => setBilling(previous => ({ ...previous, city: event.target.value }))} />
              </fieldset>
            </section>

            <section aria-labelledby="payment-title" className={cardClass}>
              <h2 id="payment-title" className="mb-5 font-heading text-2xl font-bold">Payment method</h2>
              <div className="mb-5 grid grid-cols-2 items-center gap-2 rounded-xl bg-[#F0F2F7] p-1.5 text-center text-sm font-semibold dark:bg-[#181E44]">
                <span className="rounded-lg bg-[#B84A00] px-3 py-3 text-white dark:bg-[#C55200]">Local Payment</span>
                <span className="px-3 py-3 text-[#5F667A] dark:text-[#AEB4C7]">Online Payment · Unavailable</span>
              </div>
              <fieldset disabled={!user || placing} className="min-w-0">
                <legend className="mb-2 text-sm font-semibold">Mobile money provider</legend>
                <div className="mb-5 grid gap-2 sm:grid-cols-3">
                  {mobileMoneyProviders.map(provider => (
                    <label key={provider} className={`flex min-w-0 cursor-pointer items-center gap-2 rounded-lg border px-3 py-3 text-sm font-medium ${billing.provider === provider
                      ? 'border-[#FF7817] bg-[#FFF1E6] text-[#A84100] dark:bg-[#FF7817]/15 dark:text-[#FFB680]'
                      : 'border-[#D9DDE8] dark:border-[#343B6A]'}`}>
                      <input type="radio" name="mobile-money-provider" value={provider} checked={billing.provider === provider}
                        onChange={() => setBilling(previous => ({ ...previous, provider }))} className="accent-[#E66606]" />
                      {provider}
                    </label>
                  ))}
                </div>
                <Input label="Mobile money phone number" id="checkout-phone" type="tel" autoComplete="tel"
                  placeholder="Your payment phone number" required maxLength={32}
                  value={billing.phone} onChange={event => setBilling(previous => ({ ...previous, phone: event.target.value }))} />
              </fieldset>
              <p className="mt-4 rounded-lg border border-[#E2E6EF] p-3 text-sm leading-relaxed text-[#5F667A] dark:border-[#343B6A] dark:text-[#AEB4C7]">
                Your order will be saved as pending payment. No money is collected at checkout.
              </p>
            </section>
          </div>

          <aside aria-labelledby="order-summary-title" className={`${cardClass} lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto`}>
            <h2 id="order-summary-title" className="font-heading text-2xl font-bold">Order summary</h2>
            {state.status === 'ready' ? (
              <ul aria-label="Order items" className="my-4 divide-y divide-[#E2E6EF] text-sm dark:divide-[#343B6A]">
                {items.map(({ productId, product, quantity }) => (
                  <li key={productId} className="flex items-start justify-between gap-3 py-3">
                    <span className="min-w-0 break-words">{product?.name ?? 'Unavailable product'} <span className="whitespace-nowrap text-[#5F667A] dark:text-[#AEB4C7]">× {quantity}</span></span>
                    <span className="shrink-0 font-semibold tabular-nums">
                      {product && quantity <= product.availableQuantity ? formatPrice.format(product.price * quantity) : 'Unavailable'}
                    </span>
                  </li>
                ))}
              </ul>
            ) : state.status === 'loading' ? <p role="status" className="my-4 text-sm">Loading order items…</p> : (
              <div className="my-4 space-y-2 text-sm">
                <p role="alert">Order items couldn’t be loaded.</p>
                <Button type="button" variant="secondary" onClick={retry}>Try again</Button>
              </div>
            )}
            <div className="border-y border-[#E2E6EF] py-4 dark:border-[#343B6A]">
              <Input label="Coupon code" id="checkout-coupon" placeholder="Enter coupon code" disabled
                rightElement={<Button type="button" variant="secondary" size="sm" disabled>Apply</Button>} className="pr-22" />
              <p className="mt-2 text-xs text-[#5F667A] dark:text-[#AEB4C7]">Coupons aren’t available at checkout yet.</p>
            </div>
            <div className="my-5 flex items-center justify-between gap-3 font-bold">
              <span>Total</span>
              <span className="text-xl tabular-nums">{state.status === 'ready' && !hasUnavailableItems ? formatPrice.format(totalCents / 100) : '—'}</span>
            </div>
            {state.status === 'ready' && !canPlace && (
              <p role="alert" className="mb-3 text-sm text-[#A84100] dark:text-[#FFB680]">
                {items.length > 50 ? 'Checkout supports up to 50 different products.' : 'Return to your cart to update unavailable items.'}
              </p>
            )}
            {error && <p role="alert" className="mb-3 text-sm text-rose-700 dark:text-rose-300">{error}</p>}
            {user ? (
              <Button type="submit" variant="accent" size="lg" className="w-full" disabled={!canPlace} isLoading={placing}>
                Place order
              </Button>
            ) : (
              <Button type="button" variant="accent" size="lg" className="w-full" onClick={onSignIn}>Sign in to place order</Button>
            )}
          </aside>
        </form>
      )}
    </section>
  );
}
