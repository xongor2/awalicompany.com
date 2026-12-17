import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Package, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { PublicShopCatalog } from '../../../../DataBase/models.ts';
import { Button } from '../../components/ui/Button';
import { api } from '../../services/api';
import { ShopQuantity } from './ShopQuantity';

interface ShopProductDetailsProps {
  product: PublicShopCatalog['products'][number];
  category?: string;
  formattedPrice: string;
  formattedOriginalPrice?: string;
  quantityInCart: number;
  onAddToCart: (quantity: number) => void;
  onViewCart: () => void;
  onClose: () => void;
}

const slideVariants = {
  enter: (direction: number) => ({ x: direction > 0 ? '100%' : '-100%' }),
  active: { x: 0 },
  exit: (direction: number) => ({ x: direction > 0 ? '-100%' : '100%' }),
};

const slideButtonClass =
  'absolute top-1/2 z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-[#E2E6EF] bg-white/95 text-[#171A2B] shadow-sm transition-colors hover:bg-[#FFF1E6] focus-visible:outline-2 focus-visible:outline-[#FF7817] dark:border-[#343B6A] dark:bg-[#181E44] dark:text-white dark:hover:bg-[#252B5C]';

export default function ShopProductDetails({ product, category, formattedPrice, formattedOriginalPrice, quantityInCart, onAddToCart, onViewCart, onClose }: ShopProductDetailsProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const reduceMotion = useReducedMotion();
  const [gallery, setGallery] = useState<string[]>([]);
  const [galleryStatus, setGalleryStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [slide, setSlide] = useState({ index: 0, direction: 1 });
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  useEffect(() => {
    const request = new AbortController();
    api.getPublicProductGallery(product.id, request.signal).then(images => {
      if (request.signal.aborted) return;
      setGallery(images);
      setGalleryStatus('ready');
    }).catch(() => {
      if (!request.signal.aborted) setGalleryStatus('error');
    });
    return () => request.abort();
  }, [product.id, attempt]);

  const images = [...new Set([...(product.thumbnail ? [product.thumbnail] : []), ...gallery])];
  const currentImage = images[slide.index];
  const hasMultipleImages = images.length > 1;
  const remainingQuantity = Math.max(0, product.availableQuantity - quantityInCart);
  const selectedQuantity = Math.min(quantity, remainingQuantity);

  function moveSlide(direction: number) {
    if (!hasMultipleImages) return;
    setSlide(previous => ({
      index: (previous.index + direction + images.length) % images.length,
      direction,
    }));
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="shop-product-title"
      onClose={event => {
        if (!event.currentTarget.open) onClose();
      }}
      className="m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-7xl overflow-y-auto overscroll-contain rounded-2xl border border-[#E2E6EF] bg-white text-[#171A2B] shadow-2xl backdrop:bg-[#0B1030]/65 sm:w-[calc(100%-3rem)] dark:border-[#343B6A] dark:bg-[#101537] dark:text-white"
    >
      <header className="sticky top-0 z-20 flex justify-end bg-white px-4 pt-3 sm:px-6 dark:bg-[#101537]">
        <form method="dialog">
          <button
            type="submit"
            autoFocus
            aria-label="Close product details"
            className="grid size-10 place-items-center rounded-full border border-[#E2E6EF] hover:bg-[#F0F2F7] focus-visible:outline-2 focus-visible:outline-[#FF7817] dark:border-[#343B6A] dark:hover:bg-[#252B5C]"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </form>
      </header>

      <div className="grid gap-8 px-4 pb-7 pt-3 sm:px-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-10 lg:px-8 lg:pb-10">
        <section
          aria-label="Product photos"
          aria-busy={galleryStatus === 'loading'}
          onKeyDown={event => {
            if (!hasMultipleImages || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
            event.preventDefault();
            moveSlide(event.key === 'ArrowLeft' ? -1 : 1);
          }}
          className="min-w-0"
        >
          <div className={`grid min-w-0 gap-3 ${hasMultipleImages ? 'lg:grid-cols-[auto_minmax(0,1fr)]' : ''}`} dir="ltr">
            {hasMultipleImages && (
              <div className="order-last flex gap-2 overflow-auto p-0.5 sm:gap-3 lg:order-first lg:max-h-[min(55dvh,34rem)] lg:flex-col" aria-label="Choose a product photo">
                {images.map((image, index) => (
                  <button
                    key={index}
                    type="button"
                    aria-label={`Show photo ${index + 1}`}
                    aria-current={index === slide.index ? 'true' : undefined}
                    onClick={() => setSlide(previous => ({
                      index,
                      direction: index >= previous.index ? 1 : -1,
                    }))}
                    className={`aspect-square w-16 shrink-0 overflow-hidden rounded-lg border bg-[#F8F9FC] focus-visible:outline-2 focus-visible:outline-[#FF7817] sm:w-20 dark:bg-[#181E44] ${index === slide.index
                      ? 'border-[#FF7817] ring-1 ring-[#FF7817]'
                      : 'border-[#E2E6EF] hover:border-[#FF7817] dark:border-[#343B6A]'}`}
                  >
                    <img src={image} alt="" className="size-full object-contain" />
                  </button>
                ))}
              </div>
            )}

            <div
              className="relative isolate aspect-square max-h-[min(55dvh,34rem)] w-full touch-pan-y overflow-hidden rounded-xl border border-[#E2E6EF] bg-[#F8F9FC] dark:border-[#343B6A] dark:bg-[#181E44]"
              onTouchStart={event => {
                const { clientX, clientY } = event.touches[0];
                touchStart.current = { x: clientX, y: clientY };
              }}
              onTouchEnd={event => {
                const start = touchStart.current;
                touchStart.current = null;
                if (!start) return;
                const { clientX, clientY } = event.changedTouches[0];
                const distance = clientX - start.x;
                if (Math.abs(distance) > 40 && Math.abs(distance) > Math.abs(clientY - start.y)) {
                  moveSlide(distance < 0 ? 1 : -1);
                }
              }}
              onTouchCancel={() => { touchStart.current = null; }}
            >
              {currentImage ? (
                <AnimatePresence initial={false} custom={slide.direction}>
                  <motion.img
                    key={slide.index}
                    src={currentImage}
                    alt={`${product.name}, photo ${slide.index + 1}`}
                    custom={slide.direction}
                    variants={slideVariants}
                    initial={reduceMotion ? false : 'enter'}
                    animate="active"
                    exit={reduceMotion ? undefined : 'exit'}
                    transition={{ duration: reduceMotion ? 0 : 0.28, ease: 'easeInOut' }}
                    draggable={false}
                    className="absolute inset-0 size-full object-contain"
                  />
                </AnimatePresence>
              ) : (
                <div className="absolute inset-0 grid place-items-center text-[#8A90A2]">
                  <Package aria-hidden="true" className="size-12" />
                </div>
              )}
              {hasMultipleImages && (
                <>
                  <button type="button" aria-label="Previous photo" onClick={() => moveSlide(-1)} className={`${slideButtonClass} left-2 sm:left-4`}>
                    <ChevronLeft aria-hidden="true" className="size-5" />
                  </button>
                  <button type="button" aria-label="Next photo" onClick={() => moveSlide(1)} className={`${slideButtonClass} right-2 sm:right-4`}>
                    <ChevronRight aria-hidden="true" className="size-5" />
                  </button>
                  <p className="sr-only" aria-live="polite">Photo {slide.index + 1} of {images.length}</p>
                </>
              )}
            </div>
          </div>
          {galleryStatus === 'error' && (
            <p role="status" className="mt-3 text-sm text-[#5F667A] dark:text-[#AEB4C7]">
              Gallery photos couldn’t be loaded.{' '}
              <button
                type="button"
                className="font-semibold underline focus-visible:outline-2 focus-visible:outline-[#FF7817]"
                onClick={() => {
                  setGalleryStatus('loading');
                  setAttempt(previous => previous + 1);
                }}
              >
                Try again
              </button>
            </p>
          )}
        </section>

        <div className="min-w-0 border-b border-[#E2E6EF] pb-6 lg:self-start dark:border-[#343B6A]">
          <p className={`mb-5 inline-flex rounded-full px-3 py-1 text-sm font-bold ${product.inStock
            ? 'bg-[#FFF1E6] text-[#A84100] dark:bg-[#FF7817]/20 dark:text-[#FFC599]'
            : 'bg-[#F0F2F7] text-[#5F667A] dark:bg-[#252B5C] dark:text-[#AEB4C7]'}`}>
            {product.inStock ? 'In stock' : 'Out of stock'}
          </p>
          {category && <p className="mb-2 break-words text-sm text-[#5F667A] dark:text-[#AEB4C7]">{category}</p>}
          <h2 id="shop-product-title" className="break-words font-heading text-2xl font-bold tracking-tight sm:text-3xl xl:text-4xl">
            {product.name}
          </h2>
          <p className="mt-4 flex flex-wrap items-baseline gap-x-3 tabular-nums">
            <span className="text-2xl font-bold sm:text-3xl">{formattedPrice}</span>
            {formattedOriginalPrice && <s className="text-base text-[#5F667A] dark:text-[#AEB4C7]">
              <span className="sr-only">Original price </span>{formattedOriginalPrice}
            </s>}
          </p>
          {product.description && (
            <p className="mt-6 whitespace-pre-line break-words leading-relaxed text-[#5F667A] dark:text-[#AEB4C7]">
              {product.description}
            </p>
          )}
          {product.inStock && (
            <div className="mt-7 flex flex-wrap items-stretch gap-3">
              <ShopQuantity label="Quantity to add" quantity={selectedQuantity} max={remainingQuantity} onChange={setQuantity} />
              <Button
                type="button"
                variant="accent"
                size="lg"
                className="min-w-37 flex-1"
                disabled={selectedQuantity === 0}
                onClick={() => {
                  onAddToCart(selectedQuantity);
                  dialog.current?.close();
                }}
              >
                Add to Cart
              </Button>
            </div>
          )}
          {product.inStock && remainingQuantity === 0 && (
            <p role="status" className="mt-2 text-sm text-[#5F667A] dark:text-[#AEB4C7]">
              All available units are in your cart.
            </p>
          )}
          {quantityInCart > 0 && (
            <Button type="button" variant="secondary" className="mt-3" onClick={onViewCart}>
              View Cart
            </Button>
          )}
        </div>
      </div>
    </dialog>
  );
}
