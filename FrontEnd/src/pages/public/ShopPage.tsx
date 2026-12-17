import { lazy, Suspense, useState } from 'react';
import { Package, ShoppingBag } from 'lucide-react';
import type { PublicShopCatalog } from '../../../../DataBase/models.ts';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import { useLanguage } from '../../context/LanguageContext';
import type { ShopCart } from './useShopCart';
import { useShopCatalog } from './useShopCatalog';

const ShopProductDetails = lazy(() => import('./ShopProductDetails'));
interface ShopPageProps {
  shopCart: ShopCart;
  onOpenCart: () => void;
}

export function ShopPage({ shopCart, onOpenCart }: ShopPageProps) {
  const { language, t } = useLanguage();
  const { showToast } = useToast();
  const { state, retry } = useShopCatalog();
  const [categoryId, setCategoryId] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<PublicShopCatalog['products'][number] | null>(null);

  const catalog = state.status === 'ready' ? state.catalog : undefined;
  const products = catalog?.products.filter(product => !categoryId || product.categoryId === categoryId) ?? [];
  const categoryNames = new Map(catalog?.categories.map(category => [category.id, category.name]));
  const priceFormatter = new Intl.NumberFormat(language, { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol' });
  return (
    <section className="mx-auto max-w-[1440px] px-4 py-10 sm:px-8 sm:py-14 lg:px-12">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
        <h1 className="font-heading text-4xl font-black tracking-tight sm:text-5xl">
          {t('nav.shop')}
        </h1>
        {catalog && catalog.products.length > 0 && (
          <label className="flex items-center gap-3 text-sm font-semibold">
            Category
            <select
              value={categoryId}
              onChange={event => setCategoryId(event.target.value)}
              className="min-w-36 rounded-lg border border-[#D8DDEC] bg-white px-3 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-[#FF7817] dark:border-[#343B6A] dark:bg-[#181E44]"
            >
              <option value="">All categories</option>
              {catalog.categories.map(category => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
          </label>
        )}
      </div>

      {state.status === 'loading' ? (
        <p role="status" className="py-16 text-center text-[#5F667A] dark:text-[#AEB4C7]">Loading products…</p>
      ) : state.status === 'error' ? (
        <div className="rounded-2xl border border-[#E2E6EF] bg-white px-6 py-16 text-center dark:border-[#202754] dark:bg-[#101537]">
          <p role="alert" className="font-semibold">Products couldn’t be loaded.</p>
          <button
            type="button"
            onClick={retry}
            className="mt-4 rounded-lg bg-[#151A46] px-4 py-2 text-sm font-semibold text-white hover:bg-[#252B5C]"
          >
            Try again
          </button>
        </div>
      ) : products.length === 0 ? (
        <div role="status" className="rounded-2xl border border-[#E2E6EF] bg-white px-6 py-16 text-center dark:border-[#202754] dark:bg-[#101537]">
          <ShoppingBag aria-hidden="true" className="mx-auto mb-4 size-8 text-[#E66606]" />
          <p className="font-semibold">{categoryId ? 'No products in this category.' : 'No products available yet.'}</p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-label="Products">
          {products.map(product => (
            <li key={product.id}>
              <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#E2E6EF] bg-white shadow-sm dark:border-[#202754] dark:bg-[#101537]">
                <div className="relative aspect-square shrink-0 overflow-hidden bg-[#F0F2F7] dark:bg-[#1B2147]">
                  {product.thumbnail ? (
                    <img
                      src={product.thumbnail}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="absolute inset-0 size-full object-cover"
                    />
                  ) : (
                    <div className="absolute inset-0 grid place-items-center text-[#8A90A2]">
                      <Package aria-hidden="true" className="size-10" />
                    </div>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-5">
                  {categoryNames.has(product.categoryId) && (
                    <p className="mb-1 text-xs font-semibold text-[#5F667A] dark:text-[#AEB4C7]">
                      {categoryNames.get(product.categoryId)}
                    </p>
                  )}
                  <h2 className="break-words font-heading text-lg font-bold">{product.name}</h2>
                  {product.description && (
                    <p className="mt-2 line-clamp-3 break-words text-sm leading-relaxed text-[#5F667A] dark:text-[#AEB4C7]">
                      {product.description}
                    </p>
                  )}
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-5">
                    <span className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
                      <span className="text-xl font-bold">{priceFormatter.format(product.price)}</span>
                      {product.originalPrice != null && <s className="text-sm text-[#5F667A] dark:text-[#AEB4C7]">
                        <span className="sr-only">Original price </span>{priceFormatter.format(product.originalPrice)}
                      </s>}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="shrink-0 whitespace-nowrap"
                      aria-haspopup="dialog"
                      aria-label={`View Product: ${product.name}`}
                      onClick={() => setSelectedProduct(product)}
                    >
                      View Product
                    </Button>
                  </div>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
      {selectedProduct && (
        <Suspense fallback={null}>
          <ShopProductDetails
            key={selectedProduct.id}
            product={selectedProduct}
            category={categoryNames.get(selectedProduct.categoryId)}
            formattedPrice={priceFormatter.format(selectedProduct.price)}
            formattedOriginalPrice={selectedProduct.originalPrice == null ? undefined : priceFormatter.format(selectedProduct.originalPrice)}
            quantityInCart={shopCart.cart.get(selectedProduct.id) ?? 0}
            onAddToCart={quantity => {
              shopCart.changeQuantity(selectedProduct.id, current =>
                Math.min(current + quantity, selectedProduct.availableQuantity));
              showToast(`Added ${quantity} to your cart.`, 'success');
            }}
            onViewCart={onOpenCart}
            onClose={() => setSelectedProduct(null)}
          />
        </Suspense>
      )}
    </section>
  );
}
