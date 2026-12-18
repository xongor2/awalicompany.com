import React, { FormEvent, useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { RoleDefinition } from '../../types';
import { canAccessSection } from '../../utils/pageAccess';
import { ROLE_PAGE_GROUPS } from './rolePages';

interface RoleFormModalProps {
  isOpen: boolean;
  role?: RoleDefinition | null;
  onClose: () => void;
  onSubmit: (data: Pick<RoleDefinition, 'name' | 'description' | 'pageAccess'>) => Promise<void>;
}

export const RoleFormModal: React.FC<RoleFormModalProps> = ({ isOpen, role, onClose, onSubmit }) => {
  const isDefaultRole = role?.name.toLowerCase() === 'customer';
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [pageAccess, setPageAccess] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setName(role?.name || '');
    setDescription(role?.description || '');
    setPageAccess(role?.pageAccess || []);
    setError('');
  }, [isOpen, role]);

  const togglePage = (pageId: string) => {
    setPageAccess(current =>
      current.includes(pageId) ? current.filter(item => item !== pageId) : [...current, pageId]
    );
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setError('Role name is required.');
      return;
    }
    if (pageAccess.length === 0) {
      setError('Select at least one page for this role.');
      return;
    }

    setIsSaving(true);
    setError('');
    try {
      await onSubmit({ name: name.trim(), description: description.trim(), pageAccess });
      onClose();
    } catch (submissionError: any) {
      setError(submissionError.message || 'Unable to save this role.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={role ? `Edit ${role.type} Role` : 'Create Custom Role'}
      maxWidth="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-2">
          <label htmlFor="role-type" className="block text-sm font-bold text-[#171A2B] dark:text-white">
            Role Type
          </label>
          <select
            id="role-type"
            disabled
            value={role ? `${role.type} Role` : 'Custom Role'}
            className="w-full h-12 px-4 rounded-xl border border-[#D9DDE8] bg-[#F8F9FC] text-[#5F667A] dark:border-[#252B5C] dark:bg-[#0B1030] dark:text-[#D9DDE8]"
          >
            <option>{role ? `${role.type} Role` : 'Custom Role'}</option>
          </select>
        </div>

        <div className="space-y-2">
          <label htmlFor="role-name" className="block text-sm font-bold text-[#171A2B] dark:text-white">
            Role Name <span className="text-[#FF7817]">*</span>
          </label>
          <input
            id="role-name"
            value={name}
            onChange={event => setName(event.target.value)}
            readOnly={role?.type === 'System' || isDefaultRole}
            placeholder="e.g. Property Coordinator"
            autoFocus
            className="w-full h-12 px-4 rounded-xl border border-[#D9DDE8] bg-white text-[#171A2B] placeholder:text-[#8A90A2] focus:border-[#FF7817] focus:ring-2 focus:ring-[#FF7817]/15 focus:outline-none read-only:bg-[#F8F9FC] read-only:text-[#5F667A] dark:border-[#252B5C] dark:bg-[#0B1030] dark:text-white dark:read-only:bg-[#151A46]"
          />
          {role?.type === 'System' || isDefaultRole ? (
            <p className="text-xs text-[#5F667A] dark:text-[#8A90A2]">
              {isDefaultRole ? 'New sign-ups use this role. You can edit its description and page access.' : 'The system role name stays fixed, while its description and page-access rules can be changed.'}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <label htmlFor="role-description" className="block text-sm font-bold text-[#171A2B] dark:text-white">
            Description
          </label>
          <textarea
            id="role-description"
            rows={4}
            value={description}
            onChange={event => setDescription(event.target.value)}
            placeholder="What is this role responsible for?"
            className="w-full px-4 py-3 rounded-xl border border-[#D9DDE8] bg-white text-[#171A2B] placeholder:text-[#8A90A2] focus:border-[#FF7817] focus:ring-2 focus:ring-[#FF7817]/15 focus:outline-none resize-y dark:border-[#252B5C] dark:bg-[#0B1030] dark:text-white"
          />
        </div>

        <fieldset className="space-y-3">
          <legend className="text-lg font-bold text-[#151A46] dark:text-white">Page Access</legend>
          <p className="text-sm text-[#5F667A] dark:text-[#8A90A2]">
            Check every page this role is allowed to open.
          </p>
          {ROLE_PAGE_GROUPS.map(group => {
            const allowedCount = group.pages.filter(page => (page.id !== 'payment-api' || role?.name === 'Admin') && canAccessSection(pageAccess, page.id)).length;

            return (
              <fieldset key={group.name} className="min-w-0 rounded-xl border border-[#D9DDE8] px-3 pb-3 dark:border-[#252B5C]">
                <legend className="px-2 text-sm font-bold text-[#151A46] dark:text-white">{group.name}</legend>
                <p className="mb-2 text-right text-xs font-medium tabular-nums text-[#5F667A] dark:text-[#AEB4C7]">
                  {allowedCount} of {group.pages.length} pages allowed
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {group.pages.map(page => {
                    const Icon = page.icon;
                    const adminOnly = page.id === 'payment-api' && role?.name !== 'Admin';
                    const isSelected = !adminOnly && canAccessSection(pageAccess, page.id);

                    return (
                      <button
                        key={page.id}
                        type="button"
                        role="checkbox"
                        aria-checked={isSelected}
                        aria-label={`${page.label}: ${page.description}${page.accessNote ? ` (${page.accessNote})` : ''}`}
                        disabled={!!page.accessNote || adminOnly}
                        onClick={() => togglePage(page.id)}
                        className={`flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF7817] ${
                          isSelected
                            ? 'border-[#FF7817] bg-[#FFF6EF] dark:bg-[#FF7817]/10'
                            : 'border-[#D9DDE8] enabled:hover:border-[#FF7817]/50 dark:border-[#252B5C]'
                        }`}
                      >
                        <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${isSelected ? 'bg-[#FF7817] text-white' : 'bg-[#EEF0F5] text-[#151A46] dark:bg-[#252B5C] dark:text-[#D9DDE8]'}`}>
                          <Icon className="size-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-bold text-[#171A2B] dark:text-white">{page.label}</span>
                          <span className="block text-xs text-[#5F667A] dark:text-[#AEB4C7]">{page.accessNote ?? page.description}</span>
                        </span>
                        <span className={`grid size-5 shrink-0 place-items-center rounded-md border ${isSelected ? 'border-[#FF7817] bg-[#FF7817] text-white' : 'border-[#C5CBE0] dark:border-[#5F667A]'}`}>
                          {isSelected && <Check className="size-3.5" aria-hidden="true" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
        </fieldset>

        {error ? (
          <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">
            {error}
          </p>
        ) : null}

        <div className="flex justify-end gap-3 border-t border-[#D9DDE8] pt-5 dark:border-[#252B5C]">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="accent" isLoading={isSaving}>
            {role ? 'Save Changes' : 'Create Role'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
