import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { MoreVertical } from 'lucide-react';

export interface DropdownAction {
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  variant?: 'default' | 'danger';
}

export interface ActionMenuProps {
  actions: DropdownAction[];
  floating?: boolean;
}

export const ActionMenu: React.FC<ActionMenuProps> = ({ actions, floating = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [position, setPosition] = useState<React.CSSProperties>();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !popupRef.current?.contains(target)) {
        setIsOpen(false);
      }
    };
    const close = () => setIsOpen(false);
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
        triggerRef.current?.focus();
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEscape);
      if (floating) {
        window.addEventListener('scroll', close, true);
        window.addEventListener('resize', close);
        popupRef.current?.querySelector('button')?.focus({ preventScroll: true });
      }
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [floating, isOpen]);

  function toggleMenu(event: React.MouseEvent<HTMLButtonElement>) {
    if (floating && !isOpen) {
      const trigger = event.currentTarget.getBoundingClientRect();
      const openAbove = window.innerHeight - trigger.bottom < actions.length * 36 + 16;
      setPosition({
        right: Math.max(8, window.innerWidth - trigger.right),
        ...(openAbove ? { bottom: window.innerHeight - trigger.top + 4 } : { top: trigger.bottom + 4 }),
      });
    }
    setIsOpen(!isOpen);
  }

  const popup = (
    <div
      ref={popupRef}
      style={floating ? position : undefined}
      className={`${floating ? 'fixed z-40' : 'absolute right-0 z-20 mt-1'} w-44 origin-top-right rounded-lg border border-[#D9DDE8] bg-white py-1 shadow-lg dark:border-[#252B5C] dark:bg-[#151A46] animate-in fade-in zoom-in-95`}
    >
      {actions.map((action, idx) => (
        <button
          key={idx}
          type="button"
          onClick={() => {
            setIsOpen(false);
            action.onClick();
          }}
          className={`w-full text-left px-3.5 py-2 text-xs font-medium flex items-center gap-2.5 transition-colors ${
            action.variant === 'danger'
              ? 'text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30'
              : 'text-[#171A2B] dark:text-[#D9DDE8] hover:bg-[#EEF0F5] dark:hover:bg-[#252B5C]'
          }`}
        >
          {action.icon && <span className="w-4 h-4">{action.icon}</span>}
          <span>{action.label}</span>
        </button>
      ))}
    </div>
  );

  return (
    <div className="relative inline-block text-left" ref={menuRef}>
      <button
        ref={triggerRef}
        type="button"
        onClick={toggleMenu}
        aria-label="Actions"
        aria-expanded={isOpen}
        className="p-1.5 rounded-lg text-[#8A90A2] hover:text-[#171A2B] hover:bg-[#EEF0F5] dark:hover:text-white dark:hover:bg-[#252B5C] transition-colors focus-visible:outline-2 focus-visible:outline-[#FF7817]"
      >
        <MoreVertical className="w-4 h-4" />
      </button>
      {isOpen && (floating ? createPortal(popup, document.body) : popup)}
    </div>
  );
};
