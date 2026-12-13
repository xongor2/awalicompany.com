import { useId, useRef } from 'react';
import { ArrowUpRight, Briefcase, Building2, ChevronDown, GraduationCap, HeartPulse, LayoutGrid } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

const services = [
  { page: 'consulting', label: 'nav.consulting', description: 'services.consulting', icon: Briefcase, color: 'bg-[#FFF1E6] text-[#A84100] dark:bg-[#FF7817]/15 dark:text-[#FFB680]' },
  { page: 'health', label: 'nav.health', description: 'services.health', icon: HeartPulse, color: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300' },
  { page: 'education', label: 'nav.education', description: 'services.education', icon: GraduationCap, color: 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300' },
  { page: 'real-estate', label: 'nav.realEstate', description: 'services.realEstate', icon: Building2, color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' },
] as const;

interface ServicesMenuProps {
  currentPage: string;
  isOpen: boolean;
  mobile?: boolean;
  onToggle: () => void;
  onClose: () => void;
  onNavigate: (page: string) => void;
}

export function ServicesMenu({ currentPage, isOpen, mobile = false, onToggle, onClose, onNavigate }: ServicesMenuProps) {
  const { t } = useLanguage();
  const panelId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const highlighted = isOpen || services.some(service => service.page === currentPage);
  const triggerClass = mobile
    ? 'w-full justify-between py-2 text-sm'
    : `border-b-2 py-1.5 ${highlighted ? 'border-[#FF7817]' : 'border-transparent'}`;

  return (
    <div
      className="relative"
      onBlur={event => {
        if (isOpen && !event.currentTarget.contains(event.relatedTarget)) onClose();
      }}
      onKeyDown={event => {
        if (event.key !== 'Escape' || !isOpen) return;
        event.stopPropagation();
        onClose();
        trigger.current?.focus();
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={onToggle}
        className={`inline-flex items-center gap-2 rounded-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF7817] ${triggerClass} ${highlighted
          ? 'text-[#B84A00] dark:text-[#FFAA70]'
          : 'text-[#4B5368] hover:text-[#111638] dark:text-[#D9DDE8] dark:hover:text-white'}`}
      >
        <span className="inline-flex items-center gap-2.5">
          <LayoutGrid aria-hidden="true" className="size-4 shrink-0" />
          {t('nav.services')}
        </span>
        <ChevronDown aria-hidden="true" className={`size-3.5 shrink-0 transition-transform motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      <ul
        id={panelId}
        hidden={!isOpen}
        className={`${isOpen ? 'grid' : 'hidden'} gap-2 ${mobile
          ? 'mb-2 mt-1 border-s-2 border-[#FF7817]/35 ps-3'
          : 'absolute start-0 top-full z-50 mt-3 w-[32rem] grid-cols-2 rounded-2xl border border-[#E2E6EF] border-t-2 border-t-[#FF7817] bg-white p-3 shadow-[0_16px_48px_-14px_rgba(15,23,42,0.28)] dark:border-[#343B6A] dark:border-t-[#FF7817] dark:bg-[#101537]'}`}
      >
        {isOpen && services.map(({ page, label, description, icon: Icon, color }) => {
          const active = page === currentPage;
          return (
            <li key={page} className="min-w-0">
              <button
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  trigger.current?.focus();
                  onNavigate(page);
                }}
                className={`group flex h-full w-full items-start gap-3 rounded-xl border p-3 text-start tracking-normal transition-colors hover:border-[#FF7817]/30 hover:bg-[#FFF7F0] focus-visible:outline-2 focus-visible:outline-[#FF7817] dark:hover:bg-[#FF7817]/10 ${active
                  ? 'border-[#FF7817]/35 bg-[#FFF7F0] dark:bg-[#FF7817]/10'
                  : 'border-transparent'}`}
              >
                <span className={`grid size-10 shrink-0 place-items-center rounded-lg ${color}`}>
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-[#171A2B] dark:text-white">{t(label)}</span>
                  <span className="mt-1 block text-xs font-normal leading-relaxed text-[#5F667A] dark:text-[#AEB4C7]">{t(description)}</span>
                </span>
                <ArrowUpRight aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-[#8A90A2] group-hover:text-[#B84A00] dark:group-hover:text-[#FFAA70] rtl:-scale-x-100" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
