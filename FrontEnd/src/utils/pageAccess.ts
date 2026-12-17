import type { NavSection } from '../components/layout/Sidebar';
import { shoppingSections } from '../pages/shopping/shoppingSections';

const SECTION_PERMISSION: Partial<Record<NavSection, string>> = {
  'property-form': 'properties',
  countries: 'properties',
  cities: 'properties',
};

const PAGE_ORDER: NavSection[] = [
  'dashboard',
  'health',
  'education',
  'properties',
  'services',
  ...shoppingSections.map(page => page.id),
  'quotations',
  'partners',
  'payments',
  'customers',
  'commissions',
  'invoices',
  'settings',
  'blogs',
  'quick-popup',
  'users',
  'roles',
  'profile',
];

export const canAccessSection = (pageAccess: readonly string[], section: NavSection, role?: string): boolean =>
  section === 'shopping-billing' ? role === 'Admin' : pageAccess.includes(SECTION_PERMISSION[section] ?? section);

export const firstAccessibleSection = (pageAccess: readonly string[], role?: string): NavSection =>
  PAGE_ORDER.find(section => canAccessSection(pageAccess, section, role)) ?? 'dashboard';
