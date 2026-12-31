import React, { useEffect, useMemo, useState } from 'react';
import { Check, ChevronRight, Search, X } from 'lucide-react';
import { Category, EntryType } from '../types';
import { getIconComponent, resolveCategoryIcon } from '../data/icons';
import { getSubCategoriesForCategory } from '../data/subCategories';
import { ItemIcon } from './ItemIcon';

interface CategoryPickerModalProps {
  open: boolean;
  entryType: Exclude<EntryType, 'Transfer'>;
  categories: Category[];
  selectedCategory: string;
  selectedSubCategory: string;
  onSelect: (categoryName: string, subCategoryName: string) => void;
  onClose: () => void;
}

export function CategoryPickerModal({
  open,
  entryType,
  categories,
  selectedCategory,
  selectedSubCategory,
  onSelect,
  onClose,
}: CategoryPickerModalProps) {
  const [search, setSearch] = useState('');
  const [activeCategoryName, setActiveCategoryName] = useState<string>(selectedCategory || '');

  useEffect(() => {
    if (open) {
      setSearch('');
      setActiveCategoryName(selectedCategory || '');
    }
  }, [open, selectedCategory]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) => {
      if (c.name.toLowerCase().includes(q)) return true;
      const subs = getSubCategoriesForCategory(c);
      return subs.some((s) => s.name.toLowerCase().includes(q));
    });
  }, [categories, search]);

  const activeCategory = useMemo(
    () => categories.find((c) => c.name === activeCategoryName),
    [categories, activeCategoryName]
  );

  const activeSubCategories = useMemo(
    () => getSubCategoriesForCategory(activeCategory, entryType === 'Income' ? 'Wallet' : 'Receipt'),
    [activeCategory, entryType]
  );

  const filteredSubCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q || !activeCategory) return activeSubCategories;
    if (activeCategory.name.toLowerCase().includes(q)) return activeSubCategories;
    const matching = activeSubCategories.filter((s) => s.name.toLowerCase().includes(q));
    return matching.length > 0 ? matching : activeSubCategories;
  }, [activeSubCategories, activeCategory, search]);

  if (!open) return null;

  const tone = entryType === 'Income' ? 'income' : 'expense';
  const showSidePanel = Boolean(activeCategory && activeSubCategories.length > 0);

  const handleCategoryClick = (cat: Category) => {
    const subs = getSubCategoriesForCategory(cat, entryType === 'Income' ? 'Wallet' : 'Receipt');
    if (subs.length > 0) {
      setActiveCategoryName(cat.name);
    } else {
      onSelect(cat.name, '');
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Choose ${entryType.toLowerCase()} category`}
    >
      <div
        className={`w-full ${
          showSidePanel ? 'sm:max-w-2xl' : 'sm:max-w-md'
        } h-[82dvh] sm:h-[540px] max-h-[86dvh] bg-white rounded-t-[24px] sm:rounded-[24px] border border-[#DBEAFE] shadow-2xl flex flex-col overflow-hidden transition-[max-width] duration-200 animate-card-rise`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 pt-3 sm:pt-4 pb-3 border-b border-[#DBEAFE] bg-[#F0F9FF]/60 shrink-0 space-y-3">
          <div className="sm:hidden w-11 h-1.5 rounded-full bg-[#DBEAFE] mx-auto" />
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-heading text-base sm:text-lg font-bold text-[#0F172A]">
                Choose {entryType} Category
              </h3>
              <p className="text-xs text-[#64748B]">
                {showSidePanel
                  ? 'Pick a sub-category on the right, or use the main category'
                  : 'Tap any category to pick it (sub-categories open beside it)'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full text-[#64748B] hover:bg-white pressable"
              aria-label="Close category picker"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="relative">
            <Search className="h-4 w-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search category or sub-category (e.g. milk, petrol)..."
              className="w-full min-h-[42px] rounded-xl border border-[#DBEAFE] bg-white pl-10 pr-8 py-2 text-sm text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="h-7 w-7 flex items-center justify-center rounded-full text-[#64748B] hover:bg-[#F0F9FF] absolute right-2 top-1/2 -translate-y-1/2"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Body: Left = Main Categories (Icons + Names), Right = Subcategories side-by-side */}
        <div
          className={`flex-1 min-h-0 grid ${
            showSidePanel ? 'grid-cols-[1.05fr_0.95fr] sm:grid-cols-2' : 'grid-cols-1'
          } divide-x divide-[#DBEAFE]`}
        >
          {/* Left Column: Main Categories */}
          <div className="overflow-y-auto p-2.5 sm:p-3 space-y-1 bg-white">
            {filteredCategories.length === 0 ? (
              <div className="py-10 text-center text-sm text-[#64748B]">
                No matching categories found.
              </div>
            ) : (
              filteredCategories.map((cat) => {
                const CatIcon = resolveCategoryIcon(cat.name, categories, entryType);
                const subs = getSubCategoriesForCategory(
                  cat,
                  entryType === 'Income' ? 'Wallet' : 'Receipt'
                );
                const hasSubs = subs.length > 0;
                const isActive = activeCategoryName === cat.name;
                const isCurrent = selectedCategory === cat.name;

                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategoryClick(cat)}
                    className={`w-full min-h-[48px] px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-left transition-colors ${
                      isActive
                        ? 'bg-[#F0F9FF] ring-1 ring-[#0284C7] text-[#0C4A6E]'
                        : isCurrent
                        ? 'bg-[#F0F9FF]/60 text-[#0C4A6E]'
                        : 'hover:bg-[#FCFDFF] text-[#0F172A]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ItemIcon
                        icon={CatIcon}
                        tone={cat.status === 'Inactive' ? 'neutral' : isActive ? 'blue' : tone}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-semibold leading-snug truncate">
                          {cat.name}
                        </div>
                        {hasSubs && (
                          <div className="text-[10px] sm:text-[11px] text-[#64748B]">
                            {subs.length} sub-items
                          </div>
                        )}
                      </div>
                    </div>

                    {hasSubs ? (
                      <ChevronRight
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? 'text-[#0284C7]' : 'text-slate-300'
                        }`}
                      />
                    ) : isCurrent ? (
                      <Check className="h-4 w-4 shrink-0 text-[#0284C7]" />
                    ) : null}
                  </button>
                );
              })
            )}
          </div>

          {/* Right Column: Sub-Categories opening right beside the main category */}
          {showSidePanel && activeCategory && (
            <div className="overflow-y-auto p-2.5 sm:p-3 space-y-1.5 bg-[#FCFDFF]">
              <div className="px-2 pt-1 pb-2 border-b border-[#DBEAFE]/80">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#0284C7]">
                  Sub-categories
                </div>
                <div className="text-xs sm:text-sm font-bold text-[#0F172A] truncate">
                  {activeCategory.name}
                </div>
              </div>

              {/* Quick option to pick just the main category */}
              <button
                type="button"
                onClick={() => {
                  onSelect(activeCategory.name, '');
                  onClose();
                }}
                className={`w-full min-h-[44px] px-2.5 py-2 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors ${
                  selectedCategory === activeCategory.name && !selectedSubCategory
                    ? 'border-[#0284C7] bg-[#F0F9FF] text-[#0C4A6E]'
                    : 'border-[#DBEAFE] bg-white hover:bg-[#F0F9FF]/60 text-[#0F172A]'
                }`}
              >
                <span className="text-xs sm:text-sm font-semibold truncate">
                  General ({activeCategory.name})
                </span>
                {selectedCategory === activeCategory.name && !selectedSubCategory && (
                  <Check className="h-4 w-4 shrink-0 text-[#0284C7]" />
                )}
              </button>

              {filteredSubCategories.map((sub) => {
                const SubIcon = getIconComponent(
                  sub.iconName,
                  activeCategory.icon || (entryType === 'Income' ? 'Wallet' : 'Receipt')
                );
                const isSelected =
                  selectedCategory === activeCategory.name && selectedSubCategory === sub.name;

                return (
                  <button
                    key={sub.name}
                    type="button"
                    onClick={() => {
                      onSelect(activeCategory.name, sub.name);
                      onClose();
                    }}
                    className={`w-full min-h-[46px] px-2.5 py-2 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors ${
                      isSelected
                        ? 'border-[#0284C7] bg-[#F0F9FF] text-[#0C4A6E]'
                        : 'border-transparent bg-white hover:border-[#DBEAFE] hover:bg-[#F0F9FF]/50 text-[#0F172A]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ItemIcon
                        icon={SubIcon}
                        tone={isSelected ? 'blue' : tone}
                        size="sm"
                      />
                      <span className="text-xs sm:text-sm font-semibold leading-snug truncate">
                        {sub.name}
                      </span>
                    </div>
                    {isSelected && <Check className="h-4 w-4 shrink-0 text-[#0284C7]" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
