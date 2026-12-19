import React, { useEffect, useState } from 'react';
import { PublicHeader } from '../../components/public/PublicHeader';
import { HeroSection } from '../../components/public/HeroSection';
import { ServicesSection } from '../../components/public/ServicesSection';
import { EnterpriseStatsBar } from '../../components/public/EnterpriseStatsBar';
import { FeaturedPropertiesSection } from '../../components/public/FeaturedPropertiesSection';
import { MethodologySection } from '../../components/public/MethodologySection';
import { LatestInsightsSection } from '../../components/public/LatestInsightsSection';
import { CTASection } from '../../components/public/CTASection';
import { RealEstatePage } from './RealEstatePage';
import { ContactPage } from './ContactPage';
import { ServicesPage } from './ServicesPage';
import { HealthPage } from './HealthPage';
import { OurStoryPage } from './OurStoryPage';
import { AgenciesPage } from './AgenciesPage';
import { ShopPage } from './ShopPage';
import { ShopCartPage } from './ShopCartPage';
import { ShopCheckoutPage } from './ShopCheckoutPage';
import { useShopCart } from './useShopCart';
import { PlaceholderPage } from '../../components/public/PlaceholderPage';
import { PublicFooter } from '../../components/public/PublicFooter';
import { PublicQuickPopup } from '../../components/public/PublicQuickPopup';
import { Property, QuickPopupDisplayPage } from '../../types';
import { getPropertyId, propertyPath, realEstatePath } from './propertyLinks';

export interface LandingPageContainerProps {
  onOpenPortal: () => void;
  onCheckoutLogin: () => void;
  onNavigateCMSBlog?: () => void;
}

export type PublicPageKey =
  | 'home'
  | 'consulting'
  | 'health'
  | 'education'
  | 'real-estate'
  | 'partners'
  | 'shop'
  | 'cart'
  | 'checkout'
  | 'service'
  | 'our-story'
  | 'blog'
  | 'contact';

const publicPaths: Partial<Record<PublicPageKey, string>> = { 'real-estate': realEstatePath, partners: '/partners', shop: '/shop', cart: '/cart', checkout: '/checkout' };
const getPublicPath = (page: PublicPageKey): string | undefined =>
  publicPaths[page];

const getPublicPage = (): PublicPageKey => {
  const path = window.location.pathname.replace(/\/$/, '');
  if (path === '/partners' || path === '/agencies') return 'partners';
  if (path === '/shop') return 'shop';
  if (path === '/cart') return 'cart';
  if (path === '/checkout') return 'checkout';
  if (path === realEstatePath) return 'real-estate';
  return window.history.state?.publicPage ?? 'home';
};

const popupPageCategory = (page: PublicPageKey): QuickPopupDisplayPage | null => {
  switch (page) {
    case 'home': return 'Home';
    case 'education': return 'Academic';
    case 'consulting':
    case 'service': return 'Courses';
    case 'health': return 'Admissions';
    case 'blog': return 'News';
    case 'our-story': return 'About Us';
    case 'contact': return 'Contact';
    default: return null;
  }
};

export const LandingPageContainer: React.FC<LandingPageContainerProps> = ({
  onOpenPortal,
  onCheckoutLogin,
  onNavigateCMSBlog,
}) => {
  const [currentPage, setCurrentPage] = useState(getPublicPage);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [selectedPropertyId, setSelectedPropertyId] = useState(getPropertyId);
  const shopCart = useShopCart();

  useEffect(() => {
    const syncPublicPage = () => {
      const page = getPublicPage();
      const path = getPublicPath(page);
      if (path && window.location.pathname !== path) {
        const { search, hash } = window.location;
        window.history.replaceState({ publicPage: page }, '', `${path}${search}${hash}`);
      }
      setSelectedProperty(null);
      setSelectedPropertyId(getPropertyId());
      setCurrentPage(page);
    };
    syncPublicPage();
    window.addEventListener('popstate', syncPublicPage);
    return () => window.removeEventListener('popstate', syncPublicPage);
  }, []);

  const handleNavigate = (page: string) => {
    const nextPage = (page === 'service' ? 'consulting' : page) as PublicPageKey;
    if (nextPage !== currentPage || (nextPage === 'real-estate' && selectedPropertyId)) {
      const nextPath = getPublicPath(nextPage);
      if (nextPath || getPublicPath(currentPage)) {
        window.history.replaceState({ publicPage: currentPage }, '');
        window.history.pushState({ publicPage: nextPage }, '', nextPath ?? '/');
      }
      setCurrentPage(nextPage);
    }
    setSelectedProperty(null);
    setSelectedPropertyId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectFeaturedProperty = (prop: Property) => {
    const nextPath = propertyPath(prop.id);
    if (`${window.location.pathname}${window.location.search}` !== nextPath) {
      window.history.replaceState({ publicPage: currentPage }, '');
      window.history.pushState({ publicPage: 'real-estate' }, '', nextPath);
    }
    setCurrentPage('real-estate');
    setSelectedProperty(prop);
    setSelectedPropertyId(prop.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FC] dark:bg-[#0B1030] text-[#171A2B] dark:text-white transition-colors">
      {/* Public Header with Logo, Navigation Links, Sub-menu, and Portal Shortcut */}
      <PublicHeader
        currentPage={currentPage}
        cartCount={shopCart.count}
        onNavigate={handleNavigate}
        onOpenPortal={onOpenPortal}
      />

      {/* Main Content Area */}
      <main className="flex-1 w-full">
        {currentPage === 'home' ? (
          <>
            <HeroSection onNavigate={handleNavigate} />
            <EnterpriseStatsBar />
            <ServicesSection onNavigate={handleNavigate} />
            <FeaturedPropertiesSection
              onNavigate={handleNavigate}
              onSelectProperty={handleSelectFeaturedProperty}
            />
            <MethodologySection onNavigate={handleNavigate} />
            <CTASection onNavigate={handleNavigate} />
            <LatestInsightsSection
              onNavigate={handleNavigate}
              onNavigateCMSBlog={onNavigateCMSBlog}
            />
          </>
        ) : currentPage === 'consulting' ? (
          <ServicesPage
            initialCategory="Consulting"
            onNavigateHome={() => handleNavigate('home')}
            onNavigate={handleNavigate}
            onOpenPortal={onOpenPortal}
          />
        ) : currentPage === 'health' ? (
          <HealthPage
            onNavigateHome={() => handleNavigate('home')}
            onNavigate={handleNavigate}
            onOpenPortal={onOpenPortal}
          />
        ) : currentPage === 'education' ? (
          <ServicesPage
            initialCategory="Education"
            onNavigateHome={() => handleNavigate('home')}
            onNavigate={handleNavigate}
            onOpenPortal={onOpenPortal}
          />
        ) : currentPage === 'real-estate' ? (
          <RealEstatePage
            onNavigateHome={() => handleNavigate('home')}
            onNavigate={handleNavigate}
            selectedProperty={selectedProperty}
            selectedPropertyId={selectedPropertyId}
            onSelectProperty={handleSelectFeaturedProperty}
            onClearSelectedProperty={() => handleNavigate('real-estate')}
          />
        ) : currentPage === 'partners' ? (
          <AgenciesPage
            onNavigateHome={() => handleNavigate('home')}
            onNavigate={handleNavigate}
            onOpenPortal={onOpenPortal}
          />
        ) : currentPage === 'shop' ? (
          <ShopPage shopCart={shopCart} onOpenCart={() => handleNavigate('cart')} />
        ) : currentPage === 'cart' ? (
          <ShopCartPage shopCart={shopCart} onBackToShop={() => handleNavigate('shop')} onCheckout={() => handleNavigate('checkout')} />
        ) : currentPage === 'checkout' ? (
          <ShopCheckoutPage shopCart={shopCart} onBackToCart={() => handleNavigate('cart')} onSignIn={onCheckoutLogin} />
        ) : currentPage === 'contact' ? (
          <ContactPage
            onNavigateHome={() => handleNavigate('home')}
            onNavigate={handleNavigate}
          />
        ) : currentPage === 'our-story' ? (
          <OurStoryPage
            onNavigateHome={() => handleNavigate('home')}
            onNavigate={handleNavigate}
          />
        ) : (
          <PlaceholderPage
            pageKey={currentPage}
            onNavigateHome={() => handleNavigate('home')}
            onNavigateCMSBlog={onNavigateCMSBlog}
          />
        )}
      </main>

      <PublicQuickPopup displayPage={popupPageCategory(currentPage)} />

      {/* Public Footer matching image.png exactly */}
      <PublicFooter onNavigate={handleNavigate} />
    </div>
  );
};
