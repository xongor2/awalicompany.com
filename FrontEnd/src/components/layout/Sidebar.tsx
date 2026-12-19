import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Building2,
  Users,
  User,
  LogOut,
  Newspaper,
  ShieldCheck,
  KeyRound,
  HeartPulse,
  ClipboardList,
  Handshake,
  GraduationCap,
  ChevronDown,
  Globe2,
  MapPin,
  Settings,
  Megaphone,
  ContactRound,
  ReceiptText,
  ScrollText,
  MailPlus,
  BadgePercent,
  CreditCard,
  X
} from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import { useAuth } from '../../context/AuthContext';
import { canAccessSection } from '../../utils/pageAccess';
import { shoppingBilling, shoppingChildren, shoppingHome, shoppingSections } from '../../pages/shopping/shoppingSections';
import type { ShoppingSection } from '../../pages/shopping/shoppingSections';

export type NavSection = 'dashboard' | 'health' | 'health-record' | 'education' | 'properties' | 'property-form' | 'property-record' | 'countries' | 'cities' | 'services' | 'consulting-record' | ShoppingSection | 'quotations' | 'invitation' | 'partners' | 'payments' | 'customers' | 'commissions' | 'invoices' | 'settings' | 'blogs' | 'quick-popup' | 'users' | 'roles' | 'profile' | 'payment-api';

interface SidebarProps {
  currentSection: NavSection;
  onNavigate: (section: NavSection) => void;
  isMobileOpen: boolean;
  onMobileClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentSection,
  onNavigate,
  isMobileOpen,
  onMobileClose
}) => {
  const { user, logout } = useAuth();
  const isCustomer = user?.role === 'Customer';
  const isDashboardSection = currentSection === 'dashboard' || currentSection === 'quotations' || currentSection === 'invitation';
  const isHealthSection = currentSection === 'health' || currentSection === 'health-record';
  const isConsultingSection = currentSection === 'services' || currentSection === 'consulting-record';
  const isPropertySection = currentSection === 'properties' || currentSection === 'property-form' || currentSection === 'property-record' || currentSection === 'countries' || currentSection === 'cities';
  const isShoppingSection = shoppingSections.some(section => section.id === currentSection);
  const isPartnersSection = currentSection === 'partners' || currentSection === 'payments' || currentSection === 'customers' || currentSection === 'commissions' || currentSection === 'invoices';
  const isSettingsSection = currentSection === 'settings' || currentSection === 'blogs' || currentSection === 'quick-popup' || currentSection === 'users' || currentSection === 'roles' || currentSection === 'profile' || currentSection === 'payment-api';
  const [expandedSection, setExpandedSection] = useState<'dashboard' | 'health' | 'services' | 'properties' | 'shopping' | 'partners' | 'settings' | null>(() => {
    if (isDashboardSection) return 'dashboard';
    if (isHealthSection) return 'health';
    if (isConsultingSection) return 'services';
    if (isPropertySection) return 'properties';
    if (isShoppingSection) return 'shopping';
    if (isPartnersSection) return 'partners';
    if (isSettingsSection) return 'settings';
    return null;
  });
  const isPropertiesExpanded = expandedSection === 'properties';
  const isSettingsExpanded = expandedSection === 'settings';
  const pageAccess = user?.pageAccess ?? [];
  const canAccess = (section: NavSection) =>
    (section !== 'payment-api' || (user?.role === 'Admin' && user.status === 'Active')) &&
    (!['health-record', 'consulting-record', 'property-record'].includes(section) || user?.status === 'Active') && canAccessSection(pageAccess, section);

  useEffect(() => {
    if (isDashboardSection) {
      setExpandedSection('dashboard');
    } else if (isHealthSection) {
      setExpandedSection('health');
    } else if (isConsultingSection) {
      setExpandedSection('services');
    } else if (isPropertySection) {
      setExpandedSection('properties');
    } else if (isShoppingSection) {
      setExpandedSection('shopping');
    } else if (isPartnersSection) {
      setExpandedSection('partners');
    } else if (isSettingsSection) {
      setExpandedSection('settings');
    } else {
      setExpandedSection(null);
    }
  }, [isDashboardSection, isHealthSection, isConsultingSection, isPropertySection, isShoppingSection, isPartnersSection, isSettingsSection]);

  const dashboardChildren = [
    { id: 'quotations' as NavSection, label: 'Quotations', icon: ScrollText },
    { id: 'invitation' as NavSection, label: 'Invitation', icon: MailPlus },
  ].filter(child => canAccess(child.id));

  const healthChildren = [
    { id: 'health-record' as NavSection, label: 'Health Record', icon: ClipboardList },
  ].filter(child => canAccess(child.id));
  const consultingChildren = [
    { id: 'consulting-record' as NavSection, label: 'Consulting Record', icon: ClipboardList },
  ].filter(child => canAccess(child.id));

  const visibleShoppingChildren = [...shoppingChildren, shoppingBilling].filter(child => canAccess(child.id));

  const propertyChildren = [
    { id: 'countries' as NavSection, label: 'Countries', icon: Globe2 },
    { id: 'cities' as NavSection, label: 'Cities', icon: MapPin },
    { id: 'property-record' as NavSection, label: 'Properties Record', icon: ClipboardList },
  ].filter(child => canAccess(child.id));

  const partnerChildren = [
    { id: 'payments' as NavSection, label: 'Payments', icon: CreditCard },
    { id: 'customers' as NavSection, label: 'Customers', icon: ContactRound },
    { id: 'commissions' as NavSection, label: 'Commissions', icon: BadgePercent },
    { id: 'invoices' as NavSection, label: 'Invoices', icon: ReceiptText },
  ].filter(child => canAccess(child.id));

  const settingsChildren = [
    { id: 'blogs' as NavSection, label: 'Blogs', icon: Newspaper },
    { id: 'quick-popup' as NavSection, label: 'Quick Pop Up', icon: Megaphone },
    { id: 'users' as NavSection, label: 'Users', icon: Users },
    { id: 'roles' as NavSection, label: 'Roles', icon: KeyRound },
    { id: 'profile' as NavSection, label: 'Profile', icon: User },
    { id: 'payment-api' as NavSection, label: 'API', icon: KeyRound },
  ].filter(child => canAccess(child.id));

  const navItems = [
    { id: 'dashboard' as NavSection, label: 'Dashboard', icon: LayoutDashboard },
    { id: 'health' as NavSection, label: 'Health', icon: HeartPulse },
    { id: 'education' as NavSection, label: 'Education', icon: GraduationCap },
    { id: 'properties' as NavSection, label: 'Properties', icon: Building2 },
    { id: 'services' as NavSection, label: 'Consulting', icon: Handshake },
    shoppingHome,
    { id: 'partners' as NavSection, label: 'Partners', icon: ShieldCheck },
    { id: 'settings' as NavSection, label: 'Settings', icon: Settings },
  ];

  const visibleNavItems = navItems.filter(item => {
    if (item.id === 'dashboard') return canAccess('dashboard') || dashboardChildren.length > 0;
    if (item.id === 'health') return canAccess('health') || healthChildren.length > 0;
    if (item.id === 'services') return canAccess('services') || consultingChildren.length > 0;
    if (item.id === 'properties') return canAccess('properties') || propertyChildren.length > 0;
    if (item.id === 'shopping') return canAccess('shopping') || visibleShoppingChildren.length > 0;
    if (item.id === 'partners') return canAccess('partners') || partnerChildren.length > 0;
    if (item.id === 'settings') return canAccess('settings') || settingsChildren.length > 0;
    return canAccess(item.id);
  });

  const customerNavItems = navItems.flatMap(item => {
    const parent = canAccess(item.id) ? [item] : [];
    switch (item.id) {
      case 'dashboard': return [...parent, ...dashboardChildren];
      case 'health': return [...parent, ...healthChildren];
      case 'services': return [...parent, ...consultingChildren];
      case 'properties': return [...parent, ...propertyChildren];
      case 'shopping': return [...parent, ...visibleShoppingChildren];
      case 'partners': return [...parent, ...partnerChildren];
      case 'settings': return [...parent, ...settingsChildren];
      default: return parent;
    }
  });

  const handleNavClick = (id: NavSection) => {
    onNavigate(id);
    onMobileClose();
  };

  const content = (
    <div className="flex flex-col h-full bg-white dark:bg-[#0B1030] text-white border-r border-[#D9DDE8] dark:border-[#252B5C] select-none">
      {/* Brand Header */}
      <div className="dashboard-header flex items-center justify-between gap-3 px-5">
        <BrandLogo variant="sidebar" />
        <button
          onClick={onMobileClose}
          className="md:hidden p-1.5 rounded-lg text-[#8A90A2] hover:text-white hover:bg-[#252B5C] transition-colors"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Navigation Links */}
      <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
        {(isCustomer ? customerNavItems : visibleNavItems).map(item => {
          const Icon = item.icon;
          const isPropertiesItem = !isCustomer && item.id === 'properties';
          const isSettingsItem = !isCustomer && item.id === 'settings';
          const group = isCustomer ? null : item.id === 'dashboard'
            ? { id: item.id, active: isDashboardSection, children: dashboardChildren, label: 'Dashboard' }
            : item.id === 'health'
            ? { id: item.id, active: isHealthSection, children: healthChildren, label: 'Health' }
            : item.id === 'services'
            ? { id: item.id, active: isConsultingSection, children: consultingChildren, label: 'Consulting' }
            : item.id === 'shopping'
            ? { id: item.id, active: isShoppingSection, children: visibleShoppingChildren, label: 'Shopping' }
            : item.id === 'partners'
              ? { id: item.id, active: isPartnersSection, children: partnerChildren, label: 'Partners' }
              : null;
          const matchesPage = item.id === currentSection || (item.id === 'properties' && currentSection === 'property-form');
          const isActive = isPropertiesItem
            ? isPropertySection
            : isSettingsItem ? isSettingsSection : (group?.active ?? matchesPage);

          if (isPropertiesItem) {
            return (
              <div key={item.id}>
                <div className={`flex items-center rounded-lg transition-all ${isActive ? 'bg-[#FF7817] shadow-md' : 'hover:bg-[#FFF1E6] dark:hover:bg-[#252B5C]/50'}`}>
                  <button
                    onClick={() => {
                      setExpandedSection('properties');
                      if (canAccess('properties')) handleNavClick('properties');
                      else if (propertyChildren.length) handleNavClick(propertyChildren[0].id);
                    }}
                    className={`flex min-w-0 flex-1 items-center gap-3.5 px-3.5 py-3 text-sm font-medium cursor-pointer ${isActive ? 'text-white font-semibold' : 'text-[#171A2B] hover:text-[#E66606] dark:text-[#D9DDE8] dark:hover:text-white'}`}
                  >
                    <Icon className={`h-5 w-5 ${isActive ? 'text-white' : 'text-[#5F667A] dark:text-[#8A90A2]'}`} />
                    <span>{item.label}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpandedSection(open => open === 'properties' ? null : 'properties')}
                    className={`mr-1 rounded-md p-2 transition-colors cursor-pointer ${isActive ? 'text-white hover:bg-white/15' : 'text-[#5F667A] hover:text-[#E66606] dark:text-[#8A90A2] dark:hover:text-white'}`}
                    aria-label={`${isPropertiesExpanded ? 'Collapse' : 'Expand'} property pages`}
                    aria-expanded={isPropertiesExpanded}
                  >
                    <ChevronDown className={`h-4 w-4 transition-transform ${isPropertiesExpanded ? 'rotate-180' : ''}`} />
                  </button>
                </div>

                {isPropertiesExpanded && (
                  <div className="ml-5 mt-1.5 space-y-1 border-l border-[#3A4070] pl-3">
                    {propertyChildren.map(child => {
                      const ChildIcon = child.icon;
                      const isChildActive = currentSection === child.id;
                      return (
                        <button
                          key={child.id}
                          onClick={() => handleNavClick(child.id)}
                          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors cursor-pointer ${isChildActive ? 'bg-[#FF7817]/15 font-semibold text-[#E66606] dark:text-[#FF9A52]' : 'text-[#171A2B] hover:bg-[#FFF1E6] hover:text-[#E66606] dark:text-[#AEB4C7] dark:hover:bg-[#252B5C]/50 dark:hover:text-white'}`}
                        >
                          <ChildIcon className="h-4 w-4" />
                          <span>{child.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }

          if (group && (group.id === 'partners' || group.children.length > 0)) {
            const isExpanded = expandedSection === group.id;
            return (
              <div key={item.id}>
                <div className={`flex items-center rounded-lg transition-all ${isActive ? 'bg-[#FF7817] shadow-md' : 'hover:bg-[#FFF1E6] dark:hover:bg-[#252B5C]/50'}`}>
                  <button
                    onClick={() => {
                      setExpandedSection(group.id);
                      const destination = canAccess(group.id) ? group.id : group.children[0]?.id;
                      if (destination) handleNavClick(destination);
                    }}
                    className={`flex min-w-0 flex-1 items-center gap-3.5 px-3.5 py-3 text-sm font-medium cursor-pointer ${isActive ? 'text-white font-semibold' : 'text-[#171A2B] hover:text-[#E66606] dark:text-[#D9DDE8] dark:hover:text-white'}`}
                  >
                    <Icon className={`h-5 w-5 ${isActive ? 'text-white' : 'text-[#5F667A] dark:text-[#8A90A2]'}`} />
                    <span>{item.label}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpandedSection(open => open === group.id ? null : group.id)}
                    className={`mr-1 rounded-md p-2 transition-colors cursor-pointer ${isActive ? 'text-white hover:bg-white/15' : 'text-[#5F667A] hover:text-[#E66606] dark:text-[#8A90A2] dark:hover:text-white'}`}
                    aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${group.label} pages`}
                    aria-expanded={isExpanded}
                  >
                    <ChevronDown className={`h-4 w-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                  </button>
                </div>

                {isExpanded && (
                  <div className="ml-5 mt-1.5 space-y-1 border-l border-[#3A4070] pl-3">
                    {group.children.map(child => {
                      const ChildIcon = child.icon;
                      const isChildActive = currentSection === child.id;
                      return (
                        <button
                          key={child.id}
                          onClick={() => handleNavClick(child.id)}
                          aria-current={isChildActive ? 'page' : undefined}
                          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors cursor-pointer ${isChildActive ? 'bg-[#FF7817]/15 font-semibold text-[#E66606] dark:text-[#FF9A52]' : 'text-[#171A2B] hover:bg-[#FFF1E6] hover:text-[#E66606] dark:text-[#AEB4C7] dark:hover:bg-[#252B5C]/50 dark:hover:text-white'}`}
                        >
                          <ChildIcon className="h-4 w-4" />
                          <span>{child.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }

          if (isSettingsItem) {
            return (
              <div key={item.id}>
                <div className={`flex items-center rounded-lg transition-all ${isActive ? 'bg-[#FF7817] shadow-md' : 'hover:bg-[#FFF1E6] dark:hover:bg-[#252B5C]/50'}`}>
                  <button
                    onClick={() => {
                      setExpandedSection('settings');
                      handleNavClick(canAccess('settings') ? 'settings' : settingsChildren[0].id);
                    }}
                    className={`flex min-w-0 flex-1 items-center gap-3.5 px-3.5 py-3 text-sm font-medium cursor-pointer ${isActive ? 'text-white font-semibold' : 'text-[#171A2B] hover:text-[#E66606] dark:text-[#D9DDE8] dark:hover:text-white'}`}
                  >
                    <Icon className={`h-5 w-5 ${isActive ? 'text-white' : 'text-[#5F667A] dark:text-[#8A90A2]'}`} />
                    <span>{item.label}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpandedSection(open => open === 'settings' ? null : 'settings')}
                    className={`mr-1 rounded-md p-2 transition-colors cursor-pointer ${isActive ? 'text-white hover:bg-white/15' : 'text-[#5F667A] hover:text-[#E66606] dark:text-[#8A90A2] dark:hover:text-white'}`}
                    aria-label={`${isSettingsExpanded ? 'Collapse' : 'Expand'} settings pages`}
                    aria-expanded={isSettingsExpanded}
                  >
                    <ChevronDown className={`h-4 w-4 transition-transform ${isSettingsExpanded ? 'rotate-180' : ''}`} />
                  </button>
                </div>

                {isSettingsExpanded && (
                  <div className="ml-5 mt-1.5 space-y-1 border-l border-[#3A4070] pl-3">
                    {settingsChildren.map(child => {
                      const ChildIcon = child.icon;
                      const isChildActive = currentSection === child.id;
                      return (
                        <button
                          key={child.id}
                          onClick={() => handleNavClick(child.id)}
                          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors cursor-pointer ${isChildActive ? 'bg-[#FF7817]/15 font-semibold text-[#E66606] dark:text-[#FF9A52]' : 'text-[#171A2B] hover:bg-[#FFF1E6] hover:text-[#E66606] dark:text-[#AEB4C7] dark:hover:bg-[#252B5C]/50 dark:hover:text-white'}`}
                        >
                          <ChildIcon className="h-4 w-4" />
                          <span>{child.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }

          return (
            <button
              key={item.id}
              onClick={() => handleNavClick(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center gap-3.5 px-3.5 py-3 rounded-lg text-sm font-medium transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#FF7817] text-white font-semibold shadow-md'
                  : 'text-[#171A2B] hover:bg-[#FFF1E6] hover:text-[#E66606] dark:text-[#D9DDE8] dark:hover:bg-[#252B5C]/50 dark:hover:text-white'
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-[#5F667A] dark:text-[#8A90A2]'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#D9DDE8] dark:border-[#252B5C]">
        <button
          onClick={() => logout()}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#171A2B] hover:text-rose-600 hover:bg-rose-50 dark:text-[#D9DDE8] dark:hover:text-rose-300 dark:hover:bg-rose-950/20 rounded-lg transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden md:flex flex-col w-[260px] shrink-0 sticky top-0 h-screen z-30">
        {content}
      </aside>

      {/* Mobile Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="fixed inset-0 bg-[#0B1030]/70 backdrop-blur-xs transition-opacity"
            onClick={onMobileClose}
          />
          <div className="fixed inset-y-0 left-0 w-[280px] max-w-[85vw] shadow-2xl z-10 animate-in slide-in-from-left duration-200">
            {content}
          </div>
        </div>
      )}
    </>
  );
};
