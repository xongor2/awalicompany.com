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
import { PlaceholderPage } from '../../components/public/PlaceholderPage';
import { PublicFooter } from '../../components/public/PublicFooter';
import { PublicQuickPopup } from '../../components/public/PublicQuickPopup';
import { Property, QuickPopupDisplayPage } from '../../types';

export interface LandingPageContainerProps {
  onOpenPortal: () => void;
  onNavigateCMSBlog?: () => void;
}

export type PublicPageKey =
  | 'home'
  | 'consulting'
  | 'health'
  | 'education'
  | 'real-estate'
  | 'partners'
  | 'service'
  | 'our-story'
  | 'blog'
  | 'contact';

const getPublicPage = (): PublicPageKey => {
  const path = window.location.pathname.replace(/\/$/, '');
  if (path === '/partners' || path === '/agencies') return 'partners';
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
  onNavigateCMSBlog,
}) => {
  const [currentPage, setCurrentPage] = useState(getPublicPage);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);

  useEffect(() => {
    const syncPublicPage = () => {
      const page = getPublicPage();
      if (page === 'partners' && window.location.pathname !== '/partners') {
        const { search, hash } = window.location;
        window.history.replaceState({ publicPage: page }, '', `/partners${search}${hash}`);
      }
      setSelectedProperty(null);
      setCurrentPage(page);
    };
    syncPublicPage();
    window.addEventListener('popstate', syncPublicPage);
    return () => window.removeEventListener('popstate', syncPublicPage);
  }, []);

  const handleNavigate = (page: string) => {
    const nextPage = (page === 'service' ? 'consulting' : page) as PublicPageKey;
    if (nextPage !== currentPage) {
      if (nextPage === 'partners' || currentPage === 'partners') {
        window.history.replaceState({ publicPage: currentPage }, '');
        window.history.pushState({ publicPage: nextPage }, '', nextPage === 'partners' ? '/partners' : '/');
      }
      setCurrentPage(nextPage);
    }
    setSelectedProperty(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectFeaturedProperty = (prop: Property) => {
    handleNavigate('real-estate');
    setSelectedProperty(prop);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FC] dark:bg-[#0B1030] text-[#171A2B] dark:text-white transition-colors">
      {/* Public Header with Logo, Navigation Links, Sub-menu, and Portal Shortcut */}
      <PublicHeader
        currentPage={currentPage}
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
            onClearSelectedProperty={() => setSelectedProperty(null)}
          />
        ) : currentPage === 'partners' ? (
          <AgenciesPage
            onNavigateHome={() => handleNavigate('home')}
            onNavigate={handleNavigate}
            onOpenPortal={onOpenPortal}
          />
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
