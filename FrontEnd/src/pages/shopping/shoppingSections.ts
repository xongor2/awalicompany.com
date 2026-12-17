import { ClipboardList, CreditCard, Package, ReceiptText, ShoppingBag } from 'lucide-react';

export const shoppingHome = {
  id: 'shopping',
  path: '/shopping',
  label: 'Shopping',
  icon: ShoppingBag,
} as const;

export const shoppingChildren = [
  { id: 'shopping-products', path: '/shopping/products', label: 'Products', icon: Package, description: 'Shopping product catalog' },
  { id: 'shopping-orders', path: '/shopping/orders', label: 'Orders', icon: ClipboardList, description: 'Shopping order management' },
  { id: 'shopping-my-orders', path: '/shopping/my-orders', label: 'My Orders', icon: ReceiptText, description: 'Personal shopping orders' },
] as const;

export const shoppingBilling = {
  id: 'shopping-billing',
  path: '/admin/billing',
  label: 'Billing',
  icon: CreditCard,
} as const;

export const shoppingSections = [shoppingHome, ...shoppingChildren, shoppingBilling] as const;
export type ShoppingSection = (typeof shoppingSections)[number]['id'];
