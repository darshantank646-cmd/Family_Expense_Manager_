import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, Pencil, Plus, Tags, Trash2, X } from 'lucide-react';
import { Category, CategoryType } from '../types';
import { getCategoryUsageCount } from '../calc/calc';
import {
  getDefaultCategoryIcon,
  getIconComponent,
  ICON_PICKER_OPTIONS,
} from '../data/icons';
import { getSubCategoriesForCategory } from '../data/subCategories';
import { useAppStore } from '../store/AppStore';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { ItemIcon } from '../components/ItemIcon';
import { ScreenHeader } from '../components/ScreenHeader';

function IconPickerGrid({
  selectedIcon,
  tone,
  onSelect,
}: {
  selectedIcon: string;
  tone: 'expense' | 'income';
  onSelect: (iconName: string) => void;
}) {
  return (
    <div className="rounded-2xl border border-[#DBEAFE] dark:border-slate-700 bg-[#F0F9FF]/60 dark:bg-[#0B1220] p-3">
      <div className="text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-2">
        Choose an icon
      </div>
      <div className="grid grid-cols-6 sm:grid-cols-10 gap-1.5 max-h-48 overflow-y-auto pr-1">
        {ICON_PICKER_OPTIONS.map((opt) => {
          const IconComp = getIconComponent(opt.name);
          const isSelected = selectedIcon === opt.name;
          return (
            <button
              key={opt.name}
              type="button"
              onClick={() => onSelect(opt.name)}
              title={opt.label}
              aria-label={`Select ${opt.label} icon`}
              className={`min-h-[44px] flex flex-col items-center justify-center rounded-full border transition-all pressable ${
                isSelected
                  ? tone === 'income'
                    ? 'border-[#16A34A] bg-emerald-50 dark:bg-emerald-950/60 text-[#16A34A] dark:text-emerald-400 ring-2 ring-[#16A34A]/30'
                    : 'border-[#0284C7] bg-[#F0F9FF] dark:bg-sky-950/70 text-[#0284C7] dark:text-[#38BDF8] ring-2 ring-[#0284C7]/30'
                  : 'border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#111C33] text-[#64748B] dark:text-slate-300 hover:bg-[#F0F9FF] dark:hover:bg-slate-800 hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              <IconComp className="h-4 w-4" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function CategoriesScreen() {
  const { data, addCategory, updateCategory, deleteCategory, showToast } = useAppStore();

  const [tab, setTab] = useState<CategoryType>('Expense');
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('Receipt');
  const [showNewIconPicker, setShowNewIconPicker] = useState(false);
  const [formError, setFormError] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editIcon, setEditIcon] = useState('Receipt');
  const [editSubCategories, setEditSubCategories] = useState<string[]>([]);
  const [newSubInput, setNewSubInput] = useState('');
  const [showEditIconPicker, setShowEditIconPicker] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);

  const visibleCategories = useMemo(
    () => data.categories.filter((c) => c.type === tab),
    [data.categories, tab]
  );

  const usageMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of visibleCategories) {
      map[c.id] = getCategoryUsageCount(data.entries, c.name);
    }
    return map;
  }, [visibleCategories, data.entries]);

  const expenseCount = data.categories.filter((c) => c.type === 'Expense').length;
  const incomeCount = data.categories.filter((c) => c.type === 'Income').length;
  const activeCount = data.categories.filter((c) => c.status === 'Active').length;

  const switchTab = (next: CategoryType) => {
    setTab(next);
    setEditingId(null);
    setShowEditIconPicker(false);
    setShowNewIconPicker(false);
    setNewIcon(next === 'Income' ? 'Wallet' : 'Receipt');
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addCategory(tab, newName, newIcon);
    if (!res.ok) {
      setFormError(res.error || 'Could not add category');
      return;
    }
    setNewName('');
    setNewIcon(tab === 'Income' ? 'Wallet' : 'Receipt');
    setShowNewIconPicker(false);
    setFormError('');
    showToast(`${tab} category added`, 'success');
  };

  const saveEdit = (id: string) => {
    const res = updateCategory(id, {
      name: editName,
      icon: editIcon,
      subCategories: editSubCategories,
    });
    if (!res.ok) {
      showToast(res.error || 'Could not update category', 'danger');
      return;
    }
    setEditingId(null);
    setNewSubInput('');
    setShowEditIconPicker(false);
    showToast('Category updated', 'success');
  };

  const addEditSubCategory = () => {
    const cleaned = newSubInput.trim();
    if (!cleaned) return;
    if (editSubCategories.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      showToast('Sub-category already exists', 'neutral');
      return;
    }
    setEditSubCategories((prev) => [...prev, cleaned]);
    setNewSubInput('');
  };

  const toggleStatus = (cat: Category) => {
    const next = cat.status === 'Active' ? 'Inactive' : 'Active';
    updateCategory(cat.id, { status: next });
    showToast(`${cat.name} marked ${next}`, 'neutral');
  };

  const handleDeleteRequest = (cat: Category) => {
    const usage = usageMap[cat.id] ?? 0;
    if (usage > 0) {
      showToast(
        `"${cat.name}" is used by ${usage} ${usage === 1 ? 'entry' : 'entries'}. Deactivate it instead.`,
        'danger'
      );
      return;
    }
    setDeleteTarget(cat);
  };

  const NewIconComp = getIconComponent(newIcon, tab === 'Income' ? 'Wallet' : 'Receipt');
  const EditIconComp = getIconComponent(editIcon, tab === 'Income' ? 'Wallet' : 'Receipt');
  const tone = tab === 'Income' ? 'income' : 'expense';

  return (
    <div className="space-y-5">
      <ScreenHeader
        variant="more"
        title="Categories"
        subtitle="Organise your spending & income"
        summaryLabel="Active categories"
        summaryValue={`${activeCount} active`}
        compactValue={`${activeCount} active`}
        summaryCaption={`${expenseCount} expense · ${incomeCount} income`}
      />

      <div className="px-4 sm:px-6 lg:px-0 space-y-5">
        {/* Type Switch & Add Form */}
        <section className="card-surface p-5 space-y-4">
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F0F9FF] dark:bg-[#0B1220] rounded-full max-w-md border border-[#DBEAFE] dark:border-slate-800">
            <button
              type="button"
              onClick={() => switchTab('Expense')}
              className={`min-h-[44px] rounded-full text-sm font-semibold transition-all whitespace-nowrap pressable ${
                tab === 'Expense'
                  ? 'bg-white dark:bg-[#111C33] text-[#DC2626] dark:text-red-400 shadow-xs'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              Expense ({expenseCount})
            </button>
            <button
              type="button"
              onClick={() => switchTab('Income')}
              className={`min-h-[44px] rounded-full text-sm font-semibold transition-all whitespace-nowrap pressable ${
                tab === 'Income'
                  ? 'bg-white dark:bg-[#111C33] text-[#16A34A] dark:text-emerald-400 shadow-xs'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              Income ({incomeCount})
            </button>
          </div>

          <form onSubmit={handleAdd} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => setShowNewIconPicker((v) => !v)}
                className="min-h-[44px] px-3.5 rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] hover:bg-[#F0F9FF] dark:hover:bg-slate-800 inline-flex items-center justify-center gap-2 shrink-0 text-xs font-semibold text-[#0F172A] dark:text-[#E2E8F0] pressable"
                aria-expanded={showNewIconPicker}
                aria-label="Choose icon for new category"
              >
                <ItemIcon icon={NewIconComp} tone={tone} size="sm" />
                <span>Icon</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
              </button>

              <input
                type="text"
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value);
                  setFormError('');
                }}
                placeholder={`Add new ${tab.toLowerCase()} category...`}
                aria-label={`New ${tab.toLowerCase()} category name`}
                className="flex-1 min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#E2E8F0] focus:border-[#0284C7] focus:outline-none"
              />

              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-full bg-gradient-to-r from-[#0284C7] to-[#0EA5E9] text-white text-sm font-semibold shadow-sm hover:brightness-105 pressable inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                Add {tab} Category
              </button>
            </div>

            {showNewIconPicker && (
              <IconPickerGrid
                selectedIcon={newIcon}
                tone={tone}
                onSelect={(iconName) => {
                  setNewIcon(iconName);
                  setShowNewIconPicker(false);
                }}
              />
            )}
          </form>
          {formError && (
            <p className="text-xs font-semibold text-[#DC2626] dark:text-red-400">{formError}</p>
          )}
        </section>

        {/* Categories List */}
        <section className="card-surface p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2">
            <h2 className="font-heading text-base font-bold text-[#0F172A] dark:text-[#E2E8F0]">
              {tab} Categories
            </h2>
            <span className="text-xs text-[#64748B] dark:text-slate-400">
              Used categories can be deactivated so past entries stay safe
            </span>
          </div>

          {visibleCategories.length === 0 ? (
            <EmptyState
              illustration="categories"
              icon={Tags}
              title={`No ${tab.toLowerCase()} categories`}
              description="Add a category above to start organising your family entries."
            />
          ) : (
            <div className="divide-y divide-[#DBEAFE]/80 dark:divide-slate-800">
              {visibleCategories.map((cat) => {
                const usage = usageMap[cat.id] ?? 0;
                const isEditing = editingId === cat.id;
                const catIconName = cat.icon || getDefaultCategoryIcon(cat.name, cat.type);
                const CatIconComp = getIconComponent(
                  catIconName,
                  cat.type === 'Income' ? 'Wallet' : 'Receipt'
                );
                const effectiveSubs = getSubCategoriesForCategory(cat, catIconName);

                return (
                  <div key={cat.id} className="py-3.5 space-y-2.5">
                    {isEditing ? (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setShowEditIconPicker((v) => !v)}
                            className="min-h-[44px] px-3 rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-[#F0F9FF] dark:bg-[#0B1220] hover:bg-[#E0F2FE]/70 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0C4A6E] dark:text-[#E2E8F0] pressable"
                            aria-expanded={showEditIconPicker}
                            aria-label="Change category icon"
                          >
                            <ItemIcon icon={EditIconComp} tone={tone} size="sm" />
                            <ChevronDown className="h-3.5 w-3.5" />
                          </button>
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            aria-label="Category name"
                            className="flex-1 min-w-[180px] min-h-[44px] rounded-xl border border-[#0284C7] bg-white dark:bg-[#0B1220] px-3 py-2 text-sm text-[#0F172A] dark:text-[#E2E8F0] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => saveEdit(cat.id)}
                            className="min-h-[44px] px-4 rounded-full bg-gradient-to-r from-[#0284C7] to-[#0EA5E9] text-white text-xs font-semibold hover:brightness-105 pressable inline-flex items-center gap-1"
                          >
                            <Check className="h-4 w-4" />
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(null);
                              setShowEditIconPicker(false);
                            }}
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] text-[#64748B] dark:text-slate-300 hover:bg-[#F0F9FF] dark:hover:bg-slate-800 pressable"
                            aria-label="Cancel edit"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>

                        {showEditIconPicker && (
                          <IconPickerGrid
                            selectedIcon={editIcon}
                            tone={tone}
                            onSelect={(iconName) => {
                              setEditIcon(iconName);
                              setShowEditIconPicker(false);
                            }}
                          />
                        )}

                        <div className="rounded-xl border border-[#DBEAFE] bg-[#F0F9FF]/50 p-3 space-y-2.5">
                          <div className="text-xs font-semibold text-[#0C4A6E]">
                            Sub-categories ({editSubCategories.length})
                          </div>
                          {editSubCategories.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {editSubCategories.map((sub) => (
                                <span
                                  key={sub}
                                  className="inline-flex items-center gap-1 rounded-full border border-[#DBEAFE] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A]"
                                >
                                  {sub}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditSubCategories((prev) =>
                                        prev.filter((item) => item !== sub)
                                      )
                                    }
                                    className="text-slate-400 hover:text-[#DC2626]"
                                    aria-label={`Remove ${sub}`}
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          )}
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={newSubInput}
                              onChange={(e) => setNewSubInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  addEditSubCategory();
                                }
                              }}
                              placeholder="Add sub-category (e.g. Petrol, Milk)..."
                              className="flex-1 min-h-[38px] rounded-lg border border-[#DBEAFE] bg-white px-3 py-1.5 text-xs text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={addEditSubCategory}
                              className="min-h-[38px] px-3 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold whitespace-nowrap"
                            >
                              + Add
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <ItemIcon
                            icon={CatIconComp}
                            tone={cat.status === 'Inactive' ? 'neutral' : tone}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-sm font-semibold truncate ${
                                  cat.status === 'Inactive'
                                    ? 'text-slate-400 line-through'
                                    : 'text-[#0F172A] dark:text-[#E2E8F0]'
                                }`}
                              >
                                {cat.name}
                              </span>
                              <span className="text-xs font-mono text-slate-400 shrink-0">
                                {cat.id}
                              </span>
                            </div>
                            <div className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5 tabular-nums">
                              Used {usage} {usage === 1 ? 'time' : 'times'} ·{' '}
                              {effectiveSubs.length > 0 && (
                                <>
                                  <span className="text-[#0284C7] font-medium">
                                    {effectiveSubs.length} sub-items
                                  </span>{' '}
                                  ·{' '}
                                </>
                              )}
                              <span
                                className={
                                  cat.status === 'Active'
                                    ? 'text-[#16A34A] dark:text-emerald-400 font-semibold'
                                    : 'text-slate-400 font-medium'
                                }
                              >
                                {cat.status}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(cat.id);
                              setEditName(cat.name);
                              setEditIcon(catIconName);
                              setEditSubCategories(effectiveSubs.map((s) => s.name));
                              setNewSubInput('');
                              setShowEditIconPicker(false);
                            }}
                            className="min-h-[44px] px-3.5 rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] text-[#0F172A] dark:text-[#E2E8F0] text-xs font-semibold hover:bg-[#F0F9FF] dark:hover:bg-slate-800 pressable inline-flex items-center gap-1"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleStatus(cat)}
                            className="min-h-[44px] px-3.5 rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] text-[#64748B] dark:text-slate-300 text-xs font-semibold hover:bg-[#F0F9FF] dark:hover:bg-slate-800 pressable whitespace-nowrap"
                          >
                            {cat.status === 'Active' ? 'Deactivate' : 'Activate'}
                          </button>
                          {usage === 0 && (
                            <button
                              type="button"
                              onClick={() => handleDeleteRequest(cat)}
                              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] text-slate-400 hover:text-[#DC2626] hover:border-red-200 hover:bg-red-50 dark:hover:bg-red-950/50 pressable"
                              aria-label={`Delete ${cat.name}`}
                              title="Delete unused category"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete category "${deleteTarget?.name || ''}"?`}
        description="This category is unused and will be permanently deleted."
        confirmLabel="Delete category"
        onConfirm={() => {
          if (deleteTarget) {
            const res = deleteCategory(deleteTarget.id);
            showToast(
              res.ok ? 'Category deleted' : res.error || 'Could not delete',
              res.ok ? 'neutral' : 'danger'
            );
          }
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
