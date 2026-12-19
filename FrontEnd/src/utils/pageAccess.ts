import type { NavSection } from '../components/layout/Sidebar';
import { shoppingSections } from '../pages/shopping/shoppingSections';

const SECTION_PERMISSION: Partial<Record<NavSection, string>> = {
  'property-form': 'properties',
  countries: 'properties',
  cities: 'properties',
};

const PAGE_ORDER: NavSection[] = [
  'dashboard',
  'quotations',
  'invitation',
  'health',
  'health-record',
  'education',
  'properties',
  'property-record',
  'services',
  'consulting-record',
  ...shoppingSections.map(page => page.id),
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
  'payment-api',
];

export const canAccessSection = (pageAccess: readonly string[], section: NavSection): boolean =>
  pageAccess.includes(SECTION_PERMISSION[section] ?? section);

export const firstAccessibleSection = (pageAccess: readonly string[]): NavSection =>
  PAGE_ORDER.find(section => canAccessSection(pageAccess, section)) ?? 'dashboard';
