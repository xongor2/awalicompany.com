import React, { useEffect, useState } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { LanguageProvider } from './context/LanguageContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './components/ui/Toast';
import { LoginPage } from './pages/auth/LoginPage';
import { SignUpPage } from './pages/auth/SignUpPage';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { NavSection } from './components/layout/Sidebar';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { InvitationPage } from './pages/dashboard/InvitationPage';
import { CustomerDashboardPage } from './pages/dashboard/CustomerDashboardPage';
import { PropertiesListPage } from './pages/properties/PropertiesListPage';
import { PropertiesRecordPage } from './pages/properties/PropertiesRecordPage';
import { LocationCategoriesPage } from './pages/properties/LocationCategoriesPage';
import { PropertyFormPage } from './pages/properties/PropertyFormModal';
import { ServicesListPage } from './pages/services/ServicesListPage';
import { ConsultingRecordPage } from './pages/services/ConsultingRecordPage';
import { ShoppingPage } from './pages/shopping/ShoppingPage';
import { BillingPage } from './pages/shopping/BillingPage';
import { ProductsPage } from './pages/shopping/ProductsPage';
import { OrdersPage } from './pages/shopping/OrdersPage';
import { MyOrdersPage } from './pages/shopping/MyOrdersPage';
import { shoppingSections } from './pages/shopping/shoppingSections';
import { QuotationsPage } from './pages/quotations/QuotationsPage';
import { BlogsListPage } from './pages/blogs/BlogsListPage';
import { UsersListPage } from './pages/users/UsersListPage';
import { ProfilePage } from './pages/profile/ProfilePage';
import { AgenciesAdminPage } from './pages/agencies/AgenciesAdminPage';
import { PaymentsPage } from './pages/agencies/PaymentsPage';
import { CustomersPage } from './pages/agencies/CustomersPage';
import { CommissionsPage } from './pages/agencies/CommissionsPage';
import { InvoicesPage } from './pages/agencies/InvoicesPage';
import { RolesPage } from './pages/roles/RolesPage';
import { HealthPage } from './pages/health/HealthPage';
import { HealthRecordPage } from './pages/health/HealthRecordPage';
import { EducationPage } from './pages/education/EducationPage';
import { SettingsPage } from './pages/settings/SettingsPage';
import { PaymentApiPage } from './pages/settings/PaymentApiPage';
import { QuickPopupPage } from './pages/settings/QuickPopupPage';
import { Property, User } from './types';
import { BrandLogo } from './components/common/BrandLogo';
import { LandingPageContainer } from './pages/public/LandingPageContainer';
import { canAccessSection, firstAccessibleSection } from './utils/pageAccess';

const dashboardRoutes = [
  ...shoppingSections,
  { id: 'quotations', path: '/dashboard/quotations' },
  { id: 'invitation', path: '/dashboard/invitation' },
  { id: 'health-record', path: '/dashboard/health/records' },
  { id: 'consulting-record', path: '/dashboard/consulting/records' },
  { id: 'property-record', path: '/dashboard/properties/records' },
  { id: 'payment-api', path: '/payment' },
  { id: 'partners', path: '/dashboard/partners' },
  { id: 'payments', path: '/dashboard/partners/payments' },
  { id: 'customers', path: '/dashboard/partners/customers' },
  { id: 'commissions', path: '/dashboard/partners/commissions' },
  { id: 'invoices', path: '/dashboard/partners/invoices' },
] as const;
const getDashboardRoute = () => {
  const path = window.location.pathname.replace(/\/$/, '').replace(/^\/dashboard\/agencies(?=\/|$)/, '/dashboard/partners');
  return dashboardRoutes.find(page => page.path === path);
};

const MainApplication: React.FC = () => {
  const { user, isLoading } = useAuth();
  const [viewMode, setViewMode] = useState<'public' | 'dashboard' | 'auth'>('public');
  const [authView, setAuthView] = useState<'login' | 'signup'>('login');
  const [returnToCheckout, setReturnToCheckout] = useState(false);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [dashboardRoute, setDashboardRoute] = useState(getDashboardRoute);

  // Deep linking and quick action navigation states
  const [isAddServiceModalOpen, setIsAddServiceModalOpen] = useState(false);
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [globalSearchTerm, setGlobalSearchTerm] = useState('');
  const pageAccess = user?.pageAccess.filter(page =>
    (page !== 'payment-api' || (user.role === 'Admin' && user.status === 'Active')) &&
    (!['health-record', 'consulting-record', 'property-record'].includes(page) || user.status === 'Active')) ?? [];
  const requestedSection = dashboardRoute?.id ?? activeSection;
  const currentSection = canAccessSection(pageAccess, requestedSection)
    ? requestedSection
    : firstAccessibleSection(pageAccess);
  const currentViewMode = dashboardRoute || viewMode === 'dashboard'
    ? (user ? 'dashboard' : 'auth')
    : viewMode;
  const currentDashboardRoute = dashboardRoutes.find(page => page.id === currentSection);
  const currentShoppingPage = shoppingSections.find(page => page.id === currentSection);

  useEffect(() => {
    const syncDashboardRoute = (event: PopStateEvent) => {
      setDashboardRoute(getDashboardRoute());
      setActiveSection(event.state?.section ?? 'dashboard');
      setReturnToCheckout(false);
      setViewMode(event.state?.viewMode === 'dashboard' ? 'dashboard' : 'public');
    };
    window.addEventListener('popstate', syncDashboardRoute);
    return () => window.removeEventListener('popstate', syncDashboardRoute);
  }, []);

  useEffect(() => {
    if (dashboardRoute && window.location.pathname !== dashboardRoute.path) {
      const { search, hash } = window.location;
      window.history.replaceState(window.history.state, '', `${dashboardRoute.path}${search}${hash}`);
    }
    if (dashboardRoute && user && !canAccessSection(pageAccess, dashboardRoute.id)) {
      const section = firstAccessibleSection(pageAccess);
      const fallbackRoute = dashboardRoutes.find(page => page.id === section);
      window.history.replaceState({ viewMode: 'dashboard', section }, '', fallbackRoute?.path ?? '/');
      setDashboardRoute(fallbackRoute);
      setActiveSection(section);
      setViewMode('dashboard');
    }
  }, [dashboardRoute, user]);

  useEffect(() => {
    if (user && currentViewMode === 'dashboard' && !dashboardRoute && currentDashboardRoute) {
      window.history.replaceState({ viewMode: 'dashboard', section: currentSection }, '', currentDashboardRoute.path);
      setDashboardRoute(currentDashboardRoute);
    }
  }, [user, currentViewMode, dashboardRoute, currentDashboardRoute, currentSection]);

  const openPortal = () => {
    setReturnToCheckout(false);
    window.history.pushState({ viewMode: 'dashboard', section: activeSection }, '', '/');
    setViewMode(user ? 'dashboard' : 'auth');
  };

  const openCheckoutLogin = () => {
    setReturnToCheckout(true);
    setAuthView('login');
    setViewMode('auth');
  };

  const resumeCheckout = () => {
    setReturnToCheckout(false);
    setViewMode('public');
  };

  const goToWebsite = () => {
    window.history.pushState(null, '', '/');
    setDashboardRoute(undefined);
    setViewMode('public');
  };

  const navigateToSection = (section: NavSection): boolean => {
    if (!canAccessSection(pageAccess, section)) return false;
    const nextRoute = dashboardRoutes.find(page => page.id === section);
    const historyState = { viewMode: 'dashboard', section };
    if (nextRoute !== dashboardRoute || currentViewMode !== 'dashboard') {
      window.history.pushState(historyState, '', nextRoute?.path ?? '/');
    } else {
      window.history.replaceState(historyState, '');
    }
    setDashboardRoute(nextRoute);
    setActiveSection(section);
    setViewMode('dashboard');
    return true;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8F9FC] dark:bg-[#0B1030] text-[#171A2B] dark:text-white transition-colors">
        <div className="p-4 bg-[#151A46] rounded-2xl shadow-xl mb-4 animate-pulse">
          <BrandLogo />
        </div>
        <p className="text-xs font-semibold text-[#8A90A2] tracking-wider uppercase">
          Loading AW Ali Company...
        </p>
      </div>
    );
  }

  // Primary Landing Page View
  if (currentViewMode === 'public') {
    return (
      <LandingPageContainer
        onOpenPortal={openPortal}
        onCheckoutLogin={openCheckoutLogin}
        onNavigateCMSBlog={() => {
          if (user) {
            navigateToSection('blogs');
          } else {
            openPortal();
          }
        }}
      />
    );
  }

  // Auth Mode: Login or Sign Up
  if (currentViewMode === 'auth') {
    if (user) {
      if (returnToCheckout) {
        resumeCheckout();
        return null;
      }
      setViewMode('dashboard');
    } else {
      if (authView === 'signup') {
        return (
          <SignUpPage
            onSwitchToLogin={() => setAuthView('login')}
            onBackToWebsite={returnToCheckout ? resumeCheckout : goToWebsite}
          />
        );
      }
      return (
        <LoginPage
          onSwitchToSignUp={() => setAuthView('signup')}
          onBackToWebsite={returnToCheckout ? resumeCheckout : goToWebsite}
        />
      );
    }
  }

  // Handlers for cross-page interactions
  const handleOpenAddProperty = () => {
    if (!navigateToSection('property-form')) return;
    setSelectedProperty(null);
  };

  const handleOpenAddService = () => {
    if (!navigateToSection('services')) return;
    setIsAddServiceModalOpen(true);
  };

  const handleOpenAddUser = () => {
    if (!navigateToSection('users')) return;
    setIsAddUserModalOpen(true);
  };

  const handleViewPropertyFromDashboard = (prop: Property) => {
    if (!navigateToSection('properties')) return;
    setSelectedProperty(prop);
  };

  const handleEditPropertyFromDashboard = (prop: Property) => {
    if (!navigateToSection('property-form')) return;
    setSelectedProperty(prop);
  };

  const handleViewUserFromDashboard = (u: User) => {
    if (!navigateToSection('users')) return;
    setSelectedUser(u);
  };

  const handleEditUserFromDashboard = (u: User) => {
    if (!navigateToSection('users')) return;
    setSelectedUser(u);
    setIsAddUserModalOpen(true);
  };

  const handleGlobalSearch = (term: string) => {
    setGlobalSearchTerm(term);
    // If on dashboard, default search jumps to properties
    if (currentSection === 'dashboard' && term.trim()) {
      navigateToSection('properties');
    }
  };

  return (
    <DashboardLayout
      currentSection={currentSection}
      onNavigate={(sec) => {
        if (!navigateToSection(sec)) return;
        setSelectedProperty(null);
        setSelectedUser(null);
      }}
      onOpenAddProperty={handleOpenAddProperty}
      onSearch={handleGlobalSearch}
      onGoToWebsite={goToWebsite}
    >
      {currentSection === 'dashboard' && (
        user?.role === 'Customer' ? (
          <CustomerDashboardPage key={user.id} user={user} onNavigate={navigateToSection} />
        ) : <DashboardPage
          onNavigate={(sec) => {
            if (!navigateToSection(sec)) return;
            setSelectedProperty(null);
            setSelectedUser(null);
          }}
          onOpenAddProperty={handleOpenAddProperty}
          onOpenAddService={handleOpenAddService}
          onOpenAddUser={handleOpenAddUser}
          onViewProperty={handleViewPropertyFromDashboard}
          onEditProperty={handleEditPropertyFromDashboard}
          onViewUser={handleViewUserFromDashboard}
          onEditUser={handleEditUserFromDashboard}
        />
      )}

      {currentSection === 'health' && <HealthPage />}
      {currentSection === 'health-record' && <HealthRecordPage />}

      {currentSection === 'education' && <EducationPage />}

      {currentSection === 'properties' && (
        <PropertiesListPage
          initialSearch={globalSearchTerm}
          onOpenPropertyForm={(property) => {
            if (!navigateToSection('property-form')) return;
            setSelectedProperty(property || null);
          }}
          selectedProperty={selectedProperty}
          onClearSelectedProperty={() => setSelectedProperty(null)}
        />
      )}

      {currentSection === 'property-form' && (
        <PropertyFormPage
          propertyToEdit={selectedProperty}
          onClose={() => {
            setSelectedProperty(null);
            navigateToSection('properties');
          }}
          onSuccess={() => {
            setSelectedProperty(null);
            navigateToSection('properties');
          }}
        />
      )}

      {currentSection === 'countries' && <LocationCategoriesPage kind="Country" />}

      {currentSection === 'cities' && <LocationCategoriesPage kind="City" />}
      {currentSection === 'property-record' && <PropertiesRecordPage />}

      {currentSection === 'services' && (
        <ServicesListPage
          initialSearch={globalSearchTerm}
          isAddModalOpen={isAddServiceModalOpen}
          onCloseAddModal={() => setIsAddServiceModalOpen(false)}
        />
      )}
      {currentSection === 'consulting-record' && <ConsultingRecordPage />}

      {currentSection === 'shopping-products' && <ProductsPage />}
      {currentSection === 'shopping-orders' && <OrdersPage />}
      {currentSection === 'shopping-my-orders' && <MyOrdersPage />}
      {currentSection === 'shopping-billing' && <BillingPage canRecordStatus={user?.role === 'Admin'} />}
      {currentShoppingPage && currentSection === 'shopping' && (
        <ShoppingPage section={currentShoppingPage.id} />
      )}

      {currentSection === 'quotations' && <QuotationsPage />}
      {currentSection === 'invitation' && <InvitationPage />}

      {currentSection === 'partners' && <AgenciesAdminPage />}

      {currentSection === 'payments' && <PaymentsPage />}

      {currentSection === 'customers' && <CustomersPage />}

      {currentSection === 'commissions' && <CommissionsPage />}

      {currentSection === 'invoices' && <InvoicesPage />}

      {currentSection === 'settings' && <SettingsPage />}
      {currentSection === 'payment-api' && user?.role === 'Admin' && <PaymentApiPage />}

      {currentSection === 'quick-popup' && <QuickPopupPage />}

      {currentSection === 'blogs' && (
        <BlogsListPage
          initialSearch={globalSearchTerm}
        />
      )}

      {currentSection === 'users' && (
        <UsersListPage
          initialSearch={globalSearchTerm}
          isAddModalOpen={isAddUserModalOpen}
          onCloseAddModal={() => setIsAddUserModalOpen(false)}
          selectedUser={selectedUser}
          onClearSelectedUser={() => setSelectedUser(null)}
        />
      )}

      {currentSection === 'roles' && <RolesPage />}

      {currentSection === 'profile' && <ProfilePage />}
    </DashboardLayout>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <ToastProvider>
          <AuthProvider>
            <MainApplication />
          </AuthProvider>
        </ToastProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
