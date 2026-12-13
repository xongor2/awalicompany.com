import { ArrowLeft, Package, ShoppingCart, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useLanguage } from '../../context/LanguageContext';
import { ShopQuantity } from './ShopQuantity';
import type { ShopCart } from './useShopCart';
import { useShopCatalog } from './useShopCatalog';

interface ShopCartPageProps {
  shopCart: ShopCart;
  onBackToShop: () => void;
  onCheckout: () => void;
}

export function ShopCartPage({ shopCart, onBackToShop, onCheckout }: ShopCartPageProps) {
  const { language } = useLanguage();
  const { cart, changeQuantity, count } = shopCart;
  const { state, retry } = useShopCatalog(cart.size > 0);
  const formatPrice = new Intl.NumberFormat(language, { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol' });
  const products = new Map(state.status === 'ready' ? state.catalog.products.map(product => [product.id, product]) : []);
  const canCheckout = cart.size <= 50 && [...cart].every(([id, quantity]) => quantity <= (products.get(id)?.availableQuantity ?? 0));
  const subtotal = [...cart].reduce((total, [id, quantity]) => {
    const product = products.get(id);
    return product ? total + Math.min(quantity, product.availableQuantity) * Math.round(product.price * 100) : total;
  }, 0) / 100;

  return (
    <section className="mx-auto max-w-[1440px] px-4 py-10 sm:px-8 sm:py-14 lg:px-12">
      <Button
        type="button"
        variant="ghost"
        className="-ms-3 mb-4"
        leftIcon={<ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />}
        onClick={onBackToShop}
      >
        Continue shopping
      </Button>
      <h1 className="mb-8 font-heading text-4xl font-black tracking-tight sm:text-5xl">Your cart</h1>

      {cart.size === 0 ? (
        <div className="rounded-2xl border border-[#E2E6EF] bg-white px-6 py-16 text-center dark:border-[#202754] dark:bg-[#101537]">
          <ShoppingCart aria-hidden="true" className="mx-auto mb-4 size-8 text-[#E66606]" />
          <p role="status" className="font-semibold">Your cart is empty.</p>
        </div>
      ) : state.status !== 'ready' ? (
        <div className="rounded-2xl border border-[#E2E6EF] bg-white px-6 py-16 text-center dark:border-[#202754] dark:bg-[#101537]">
          {state.status === 'loading' ? <p role="status">Loading your cart…</p> : (
            <>
              <p role="alert">Cart details couldn’t be loaded.</p>
              <Button type="button" className="mt-4" onClick={retry}>Try again</Button>
            </>
          )}
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,0.42fr)]">
          <ul aria-label="Cart items" className="divide-y divide-[#E2E6EF] rounded-2xl border border-[#E2E6EF] bg-white dark:divide-[#343B6A] dark:border-[#202754] dark:bg-[#101537]">
            {[...cart].map(([id, quantity]) => {
              const product = products.get(id);
              const availableQuantity = product?.availableQuantity ?? 0;
              const availableInCart = Math.min(quantity, availableQuantity);
              const name = product?.name ?? 'Unavailable product';
              return (
                <li key={id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 p-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:p-5">
                  <div className="grid size-18 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#F0F2F7] text-[#8A90A2] sm:size-22 dark:bg-[#1B2147]">
                    {product?.thumbnail
                      ? <img src={product.thumbnail} alt="" className="size-full object-cover" loading="lazy" decoding="async" />
                      : <Package aria-hidden="true" className="size-7" />}
                  </div>
                  <div className="min-w-0">
                    <h2 className="break-words font-bold">{name}</h2>
                    {product && <p className="mt-1 text-sm tabular-nums text-[#5F667A] dark:text-[#AEB4C7]">{formatPrice.format(product.price)} each</p>}
                    {quantity > availableInCart && (
                      <p className="mt-1 text-sm text-[#A84100] dark:text-[#FFB680]">
                        {availableQuantity > 0 ? `Only ${availableQuantity} available` : 'Currently unavailable'}
                      </p>
                    )}
                  </div>
                  <div className="col-span-2 flex flex-wrap items-center justify-between gap-3 sm:col-span-1">
                    {availableQuantity > 0 ? (
                      <ShopQuantity
                        label={`Quantity for ${name}`}
                        quantity={quantity}
                        max={availableQuantity}
                        onChange={next => changeQuantity(id, () => Math.min(next, availableQuantity))}
                      />
                    ) : (
                      <span className="text-sm text-[#5F667A] dark:text-[#AEB4C7]">Quantity {quantity}</span>
                    )}
                    {product && availableInCart > 0 && (
                      <span className="whitespace-nowrap font-bold tabular-nums">{formatPrice.format(product.price * availableInCart)}</span>
                    )}
                    <Button type="button" variant="ghost" aria-label={`Remove ${name} from cart`} onClick={() => changeQuantity(id, () => 0)}>
                      <Trash2 aria-hidden="true" className="size-4" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>

          <aside aria-labelledby="cart-summary-title" className="rounded-2xl border border-[#E2E6EF] bg-white p-5 dark:border-[#202754] dark:bg-[#101537]">
            <h2 id="cart-summary-title" className="font-heading text-xl font-bold">Cart summary</h2>
            <dl className="mt-4 grid grid-cols-[1fr_auto] items-baseline gap-3">
              <dt className="text-sm text-[#5F667A] dark:text-[#AEB4C7]">Items in cart</dt>
              <dd className="text-end font-semibold tabular-nums">{count}</dd>
              <dt className="border-t border-[#E2E6EF] pt-3 font-semibold dark:border-[#343B6A]">Subtotal</dt>
              <dd className="border-t border-[#E2E6EF] pt-3 text-end text-xl font-bold tabular-nums dark:border-[#343B6A]">{formatPrice.format(subtotal)}</dd>
            </dl>
            <Button type="button" variant="accent" size="lg" className="mt-5 w-full" disabled={!canCheckout} onClick={onCheckout}>
              Proceed to Checkout
            </Button>
            {!canCheckout && <p className="mt-2 text-sm text-[#5F667A] dark:text-[#AEB4C7]">
              {cart.size > 50 ? 'Checkout supports up to 50 different products.' : 'Update unavailable quantities before checkout.'}
            </p>}
          </aside>
        </div>
      )}
    </section>
  );
}
