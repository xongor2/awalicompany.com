import { BadgePercent, Building2, ClipboardList, ContactRound, CreditCard, Globe2, GraduationCap, Handshake, HeartPulse, KeyRound, LayoutDashboard, MailPlus, MapPin, Megaphone, Newspaper, ReceiptText, ScrollText, Settings, ShieldCheck, User, Users, type LucideIcon } from 'lucide-react';
import type { NavSection } from '../../components/layout/Sidebar';
import { shoppingBilling, shoppingChildren, shoppingHome } from '../shopping/shoppingSections';

interface RolePage {
  id: NavSection;
  label: string;
  description: string;
  icon: LucideIcon;
  accessNote?: string;
}

export const ROLE_PAGE_GROUPS: { name: string; pages: readonly RolePage[] }[] = [
  {
    name: 'Dashboard',
    pages: [
      { id: 'dashboard', label: 'Dashboard', description: 'Overview and reporting', icon: LayoutDashboard },
      { id: 'quotations', label: 'Quotations', description: 'Customer quotation management', icon: ScrollText },
      { id: 'invitation', label: 'Invitation', description: 'Invitation page access', icon: MailPlus },
    ],
  },
  {
    name: 'Main Pages',
    pages: [
      { id: 'education', label: 'Education', description: 'Education programs and student records', icon: GraduationCap },
    ],
  },
  {
    name: 'Health',
    pages: [
      { id: 'health', label: 'Health', description: 'Clinical specialty management', icon: HeartPulse },
      { id: 'health-record', label: 'Health Record', description: 'Submitted medical consultation requests', icon: ClipboardList },
    ],
  },
  {
    name: 'Properties',
    pages: [
      { id: 'properties', label: 'Properties', description: 'Property listings and details', icon: Building2 },
      { id: 'countries', label: 'Countries', description: 'Property countries', icon: Globe2, accessNote: 'Via Properties' },
      { id: 'cities', label: 'Cities', description: 'Property cities', icon: MapPin, accessNote: 'Via Properties' },
      { id: 'property-record', label: 'Properties Record', description: 'Submitted property viewing requests', icon: ClipboardList },
    ],
  },
  {
    name: 'Consulting',
    pages: [
      { id: 'services', label: 'Consulting', description: 'Consulting service management', icon: Handshake },
      { id: 'consulting-record', label: 'Consulting Record', description: 'Submitted consulting requests', icon: ClipboardList },
    ],
  },
  {
    name: 'Shopping',
    pages: [
      { ...shoppingHome, description: 'Shopping section access' },
      ...shoppingChildren,
      { ...shoppingBilling, description: 'Shopping billing' },
    ],
  },
  {
    name: 'Partners',
    pages: [
      { id: 'partners', label: 'Partners', description: 'Partner directory', icon: ShieldCheck },
      { id: 'payments', label: 'Payments', description: 'Partner payment records', icon: CreditCard },
      { id: 'customers', label: 'Customers', description: 'Partner customer records', icon: ContactRound },
      { id: 'commissions', label: 'Commissions', description: 'Partner service commission rules', icon: BadgePercent },
      { id: 'invoices', label: 'Invoices', description: 'Partner billing and invoices', icon: ReceiptText },
    ],
  },
  {
    name: 'Settings',
    pages: [
      { id: 'settings', label: 'Settings', description: 'System preferences and configuration', icon: Settings },
      { id: 'blogs', label: 'Blogs', description: 'Articles and categories', icon: Newspaper },
      { id: 'quick-popup', label: 'Quick Pop Up', description: 'Website popup campaigns and display rules', icon: Megaphone },
      { id: 'users', label: 'Users', description: 'User account management', icon: Users },
      { id: 'roles', label: 'Roles', description: 'Roles and page permissions', icon: KeyRound },
      { id: 'profile', label: 'Profile', description: 'Personal account settings', icon: User },
      { id: 'payment-api', label: 'API', description: 'Hormuud merchant connection (Admin only)', icon: KeyRound },
    ],
  },
];

export const ROLE_PAGES = ROLE_PAGE_GROUPS.flatMap(group => group.pages);
