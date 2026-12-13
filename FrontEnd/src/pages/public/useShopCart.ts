import { useEffect, useState } from 'react';

const cartStorageKey = 'aw_ali_shop_cart';

function readCart(): Map<string, number> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(cartStorageKey) ?? '[]');
    if (!Array.isArray(saved)) return new Map();
    return new Map(saved.filter((entry): entry is [string, number] =>
      Array.isArray(entry) && typeof entry[0] === 'string' && Number.isSafeInteger(entry[1]) && entry[1] > 0,
    ));
  } catch {
    return new Map();
  }
}

export function useShopCart() {
  const [cart, setCart] = useState(readCart);

  useEffect(() => {
    try {
      localStorage.setItem(cartStorageKey, JSON.stringify([...cart]));
    } catch {
      // The cart is still available for the current visit.
    }
  }, [cart]);

  function changeQuantity(id: string, change: (current: number) => number) {
    setCart(current => {
      const quantity = change(current.get(id) ?? 0);
      const next = new Map(current);
      if (quantity > 0) next.set(id, quantity);
      else next.delete(id);
      return next;
    });
  }

  function removeOrderedItems(items: ReadonlyArray<{ productId: string; quantity: number }>) {
    setCart(current => {
      const next = new Map(current);
      for (const { productId, quantity } of items) {
        const remaining = (next.get(productId) ?? 0) - quantity;
        if (remaining > 0) next.set(productId, remaining);
        else next.delete(productId);
      }
      return next;
    });
  }

  const count = [...cart.values()].reduce((total, quantity) => total + quantity, 0);
  return { cart, changeQuantity, removeOrderedItems, count };
}

export type ShopCart = ReturnType<typeof useShopCart>;
