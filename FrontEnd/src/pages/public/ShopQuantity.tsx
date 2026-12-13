import { Minus, Plus } from 'lucide-react';

interface ShopQuantityProps {
  label: string;
  quantity: number;
  max: number;
  onChange: (quantity: number) => void;
}

const buttonClass = 'grid min-h-11 w-11 place-items-center transition-colors hover:bg-[#FFF1E6] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#FF7817] disabled:opacity-40 disabled:hover:bg-transparent dark:hover:bg-[#252B5C]';

export function ShopQuantity({ label, quantity, max, onChange }: ShopQuantityProps) {
  return (
    <div role="group" aria-label={label} className="inline-flex items-stretch overflow-hidden rounded-lg border border-[#D8DDEC] bg-white dark:border-[#343B6A] dark:bg-[#181E44]">
      <button type="button" className={buttonClass} aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => onChange(quantity - 1)}>
        <Minus aria-hidden="true" className="size-4" />
      </button>
      <output aria-label="Quantity" className="min-w-10 self-center px-2 text-center text-sm font-semibold tabular-nums">{quantity}</output>
      <button type="button" className={buttonClass} aria-label="Increase quantity" disabled={quantity >= max} onClick={() => onChange(quantity + 1)}>
        <Plus aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}
