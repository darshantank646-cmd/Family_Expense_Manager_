import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Flower2,
  Lightbulb,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Entry } from '../types';
import {
  computeAlerts,
  computeAllAccountBalances,
  computeBudgetRemaining,
  computeBudgetStatuses,
  computeCategoryBreakdown,
  computeDaysElapsed,
  computeFundSummary,
  computeMemberSnapshot,
  computeMonthlySeries,
  computeTotals,
  filterEntries,
} from '../calc/calc';
import { formatCompactINR, formatINR, MONTH_NAMES } from '../calc/format';
import { resolveAccountIcon, resolveCategoryIcon } from '../data/icons';
import { useAppStore } from '../store/AppStore';
import {
  DEFAULT_BANNER_IMAGES,
  getGreetingForPeriod,
  getTimePeriod,
  TimePeriod,
} from '../store/mediaStore';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { EntryRow } from '../components/EntryRow';
import { InfoTooltip } from '../components/InfoTooltip';
import { ItemIcon } from '../components/ItemIcon';
import { MemberAvatar } from '../components/MemberAvatar';
import { ProgressRing } from '../components/ProgressRing';
import { ScreenHeader } from '../components/ScreenHeader';

const DONUT_COLORS = [
  '#0284C7',
  '#0EA5E9',
  '#4F46E5',
  '#38BDF8',
  '#0C4A6E',
  '#F59E0B',
  '#DC2626',
  '#16A34A',
];


function PlainTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color?: string }>;
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl bg-white dark:bg-[#111C33] border border-[#DBEAFE] dark:border-slate-700 shadow-xl px-3.5 py-2.5 text-xs">
      {label && (
        <div className="font-heading font-semibold text-[#0F172A] dark:text-[#E2E8F0] mb-1">
          {label}
        </div>
      )}
      <div className="space-y-1">
        {payload.map((p, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="text-[#64748B] dark:text-slate-300">{p.name}</span>
            <span className="font-bold tabular-nums text-[#0F172A] dark:text-white">
              {formatINR(Number(p.value) || 0)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DashboardScreen() {
  const {
    data,
    filter,
    setFilter,
    availableFYs,
    setScreen,
    openAddEntry,
    openEditEntry,
    deleteEntry,
    loadSampleData,
    isDark,
    bannerPrefs,
    customBanners,
    canManage,
    accessConfig,
  } = useAppStore();

  const [entryToDelete, setEntryToDelete] = useState<Entry | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [setupBannerDismissed, setSetupBannerDismissed] = useState(false);
  const [memberChartMode, setMemberChartMode] = useState<'spentFor' | 'paidBy'>('spentFor');
  const [period, setPeriod] = useState<TimePeriod>(() => getTimePeriod());
  const [slideIndex, setSlideIndex] = useState(0);

  useEffect(() => {
    const updatePeriod = () => {
      const next = getTimePeriod();
      setPeriod((prev) => (prev === next ? prev : next));
    };
    updatePeriod();
    const timer = window.setInterval(updatePeriod, 30_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') updatePeriod();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const usingCustomBanners = bannerPrefs.mode === 'custom' && customBanners.length > 0;
  const isRotatingCustom = usingCustomBanners && bannerPrefs.selectedId === 'rotate' && customBanners.length > 1;

  useEffect(() => {
    if (slideIndex >= customBanners.length) {
      setSlideIndex(0);
    }
  }, [customBanners.length, slideIndex]);

  useEffect(() => {
    if (!isRotatingCustom) return;
    const ms = Math.max(4, bannerPrefs.rotateSeconds || 12) * 1000;
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % customBanners.length);
    }, ms);
    return () => window.clearInterval(timer);
  }, [isRotatingCustom, bannerPrefs.rotateSeconds, customBanners.length]);

  const greeting = getGreetingForPeriod(period);

  const activeBanner = useMemo(() => {
    if (usingCustomBanners) {
      if (bannerPrefs.selectedId !== 'rotate') {
        const pinned = customBanners.find((b) => b.id === bannerPrefs.selectedId);
        if (pinned) return { url: pinned.dataUrl, alt: pinned.name };
      }
      const item = customBanners[slideIndex % customBanners.length];
      return { url: item.dataUrl, alt: item.name };
    }
    const def = DEFAULT_BANNER_IMAGES[period];
    return { url: def.url, alt: def.alt };
  }, [usingCustomBanners, bannerPrefs.selectedId, customBanners, slideIndex, period]);

  const filteredEntries = useMemo(
    () => filterEntries(data.entries, filter, data.settings.yearStartMonth),
    [data.entries, filter, data.settings.yearStartMonth]
  );

  const daysElapsed = useMemo(
    () =>
      computeDaysElapsed(
        filter.fy,
        filter.fy === 'All' ? 'All' : filter.month,
        data.settings.yearStartMonth,
        filteredEntries
      ),
    [filter.fy, filter.month, data.settings.yearStartMonth, filteredEntries]
  );

  const totals = useMemo(
    () => computeTotals(filteredEntries, daysElapsed),
    [filteredEntries, daysElapsed]
  );

  const accountBalances = useMemo(
    () => computeAllAccountBalances(data.accounts, data.entries, data.settings),
    [data.accounts, data.entries, data.settings]
  );

  const budgetStatuses = useMemo(
    () =>
      computeBudgetStatuses(data.budgets, data.entries, data.settings, {
        fy: filter.fy,
        month: filter.fy === 'All' ? 'All' : filter.month,
        member: filter.member,
        account: filter.account,
      }),
    [data.budgets, data.entries, data.settings, filter]
  );

  const budgetRemaining = useMemo(
    () => computeBudgetRemaining(budgetStatuses),
    [budgetStatuses]
  );

  const fundSummary = useMemo(
    () => computeFundSummary(data.entries, filteredEntries, data.accounts, data.settings),
    [data.entries, filteredEntries, data.accounts, data.settings]
  );

  const alerts = useMemo(() => computeAlerts(data), [data]);

  const monthlySeries = useMemo(
    () =>
      computeMonthlySeries(
        data.entries,
        data.budgets,
        filter.fy,
        data.settings,
        filter.member,
        filter.account,
        filter.category
      ),
    [data.entries, data.budgets, filter, data.settings]
  );

  const categoryBreakdown = useMemo(
    () => computeCategoryBreakdown(filteredEntries, 'Expense'),
    [filteredEntries]
  );

  const topCategories = useMemo(() => categoryBreakdown.slice(0, 6), [categoryBreakdown]);

  const memberSnapshot = useMemo(
    () => computeMemberSnapshot(data.members, filteredEntries),
    [data.members, filteredEntries]
  );

  const whoSpentChartData = useMemo(
    () =>
      memberSnapshot
        .map((m) => ({
          name: m.name,
          amount: memberChartMode === 'spentFor' ? m.spentFor : m.paidBy,
        }))
        .filter((m) => m.amount > 0),
    [memberSnapshot, memberChartMode]
  );

  const recent10 = useMemo(
    () =>
      [...filteredEntries]
        .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
        .slice(0, 10),
    [filteredEntries]
  );

  // Friendly plain-language insight line computed from real data
  const insightMessage = useMemo(() => {
    if (data.entries.length === 0) {
      return 'Tip: Tap the + button below to add your first entry, or load sample data to explore how your family dashboard works.';
    }

    // Try comparing two consecutive months with spending
    const monthsWithSpend = monthlySeries.filter((m) => m.expenses > 0);
    if (filter.month !== 'All') {
      const idx = monthlySeries.findIndex((m) => m.monthName === filter.month);
      if (idx > 0 && monthlySeries[idx].expenses > 0 && monthlySeries[idx - 1].expenses > 0) {
        const cur = monthlySeries[idx].expenses;
        const prev = monthlySeries[idx - 1].expenses;
        const diffPct = Math.round(((cur - prev) / prev) * 100);
        if (diffPct < 0) {
          return `You spent ${Math.abs(diffPct)}% less than ${monthlySeries[idx - 1].monthName}. Great discipline!`;
        }
        if (diffPct > 0) {
          return `You spent ${diffPct}% more than ${monthlySeries[idx - 1].monthName} (${formatINR(cur)} vs ${formatINR(prev)}).`;
        }
        return `Your spending matches ${monthlySeries[idx - 1].monthName} almost to the rupee.`;
      }
    } else if (monthsWithSpend.length >= 2) {
      const latest = monthsWithSpend[monthsWithSpend.length - 1];
      const prev = monthsWithSpend[monthsWithSpend.length - 2];
      const diffPct = Math.round(((latest.expenses - prev.expenses) / prev.expenses) * 100);
      if (diffPct < 0) {
        return `You spent ${Math.abs(diffPct)}% less in ${latest.monthName} than in ${prev.monthName}.`;
      }
      if (diffPct > 0) {
        return `Spending in ${latest.monthName} was ${diffPct}% higher than ${prev.monthName}.`;
      }
    }

    if (totals.income > 0 && totals.balance >= 0) {
      return `You saved ${totals.savingsPercent.toFixed(1)}% of your money in — ${formatINR(totals.balance)} left!`;
    }
    if (totals.topCategory) {
      return `Biggest spend so far is ${totals.topCategory.category} at ${formatINR(totals.topCategory.amount)}.`;
    }
    return 'Tip: Tap any member chip below to see how much was spent for them.';
  }, [data.entries.length, monthlySeries, filter.month, totals]);

  const hasExtraFilters = filter.account !== 'All' || filter.category !== 'All';
  const hasAnyFilters =
    filter.month !== 'All' ||
    filter.member !== 'All' ||
    filter.account !== 'All' ||
    filter.category !== 'All';

  const resetFilters = () => {
    setFilter((prev) => ({
      ...prev,
      month: 'All',
      member: 'All',
      account: 'All',
      category: 'All',
    }));
  };

  const periodLabel =
    filter.fy === 'All'
      ? 'All time'
      : filter.month === 'All'
      ? `FY ${filter.fy}`
      : `${filter.month} · FY ${filter.fy}`;

  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const gridColor = isDark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(2, 132, 199, 0.08)';

  const activeAccounts = useMemo(
    () =>
      data.accounts.filter(
        (a) => a.status === 'Active' || (accountBalances.byName[a.name] ?? 0) !== 0
      ),
    [data.accounts, accountBalances]
  );

  return (
    <div className="space-y-5">
      {/* Signature Home Header */}
      <ScreenHeader
        variant="home"
        leftMode="none"
        title={`${greeting}, ${data.settings.familyName}`}
        subtitle={canManage ? periodLabel : `${periodLabel} · View only`}
        summaryLabel={filter.month === 'All' ? 'Left in this period' : `Left in ${filter.month}`}
        summaryValue={<AnimatedNumber value={totals.balance} />}
        compactValue={formatINR(totals.balance)}
        bannerImageUrl={activeBanner.url}
        bannerImageAlt={activeBanner.alt}
        bannerOverlayControls={
          isRotatingCustom ? (
            <div className="inline-flex items-center gap-1 rounded-full bg-slate-950/35 backdrop-blur-sm border border-white/15 px-1.5 py-1">
              <button
                type="button"
                onClick={() =>
                  setSlideIndex((prev) => (prev - 1 + customBanners.length) % customBanners.length)
                }
                className="h-8 w-8 rounded-full flex items-center justify-center text-white/90 hover:bg-white/20 pressable"
                aria-label="Previous banner photo"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-xs font-semibold tabular-nums text-white/95 px-1">
                {(slideIndex % customBanners.length) + 1}/{customBanners.length}
              </span>
              <button
                type="button"
                onClick={() => setSlideIndex((prev) => (prev + 1) % customBanners.length)}
                className="h-8 w-8 rounded-full flex items-center justify-center text-white/90 hover:bg-white/20 pressable"
                aria-label="Next banner photo"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : undefined
        }
        summaryCaption={
          <span className="inline-flex items-center gap-2 text-sky-100/90 tabular-nums">
            <span>All accounts now: {formatINR(accountBalances.total)}</span>
          </span>
        }
        rightActions={
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full backdrop-blur-xs pressable ${
              showFilters || hasExtraFilters
                ? 'bg-white text-[#0C4A6E] shadow-sm'
                : 'bg-white/15 hover:bg-white/25 text-white'
            }`}
            aria-label="Toggle extra filters"
            aria-expanded={showFilters}
          >
            <SlidersHorizontal className="h-5 w-5" />
          </button>
        }
        bottomContent={
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/22 backdrop-blur-xs px-3.5 min-h-[40px] text-sm font-semibold text-white cursor-pointer transition-colors">
              <Calendar className="h-4 w-4 text-sky-200 shrink-0" />
              <select
                aria-label="Select Financial Year"
                value={filter.fy}
                onChange={(e) =>
                  setFilter((prev) => ({
                    ...prev,
                    fy: e.target.value,
                    month: e.target.value === 'All' ? 'All' : prev.month,
                  }))
                }
                className="bg-transparent text-white font-semibold focus:outline-none cursor-pointer pr-1"
              >
                <option value="All" className="text-slate-900">
                  All Years
                </option>
                {availableFYs.map((fy) => (
                  <option key={fy} value={fy} className="text-slate-900">
                    FY {fy}
                  </option>
                ))}
              </select>
            </label>

            <label
              className={`inline-flex items-center rounded-full bg-white/15 hover:bg-white/22 backdrop-blur-xs px-3.5 min-h-[40px] text-sm font-semibold text-white transition-colors ${
                filter.fy === 'All' ? 'opacity-50 pointer-events-none' : 'cursor-pointer'
              }`}
            >
              <select
                aria-label="Select Month"
                value={filter.fy === 'All' ? 'All' : filter.month}
                disabled={filter.fy === 'All'}
                onChange={(e) => setFilter((prev) => ({ ...prev, month: e.target.value }))}
                className="bg-transparent text-white font-semibold focus:outline-none cursor-pointer pr-1"
              >
                <option value="All" className="text-slate-900">
                  All Months
                </option>
                {MONTH_NAMES.map((m) => (
                  <option key={m} value={m} className="text-slate-900">
                    {m}
                  </option>
                ))}
              </select>
            </label>

            {hasAnyFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[40px] px-3.5 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold text-white inline-flex items-center gap-1.5 pressable"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>
        }
      />

      {/* Main Padded Content */}
      <div className="px-4 sm:px-6 lg:px-0 space-y-5">
        {/* Friendly Insight Line */}
        <div className="card-surface px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-card-rise">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-full bg-[#F0F9FF] dark:bg-sky-500/20 text-[#0284C7] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
              <Lightbulb className="h-4 w-4" />
            </div>
            <p className="text-sm font-medium text-[#0F172A] dark:text-[#E2E8F0] leading-snug">
              {insightMessage}
            </p>
          </div>
          {data.entries.length === 0 && canManage && (
            <button
              type="button"
              onClick={loadSampleData}
              className="min-h-[44px] px-4 rounded-full bg-[#F0F9FF] dark:bg-sky-500/20 border border-[#DBEAFE] dark:border-sky-400/30 text-[#0C4A6E] dark:text-[#38BDF8] text-sm font-semibold hover:bg-[#E0F2FE] dark:hover:bg-sky-500/30 pressable inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <Database className="h-4 w-4" />
              Load Sample Data
            </button>
          )}
        </div>

        {/* Optional Access Code & Co-Manager Setup Prompt (shown until enabled) */}
        {!accessConfig.setupDone && !setupBannerDismissed && (
          <div className="card-surface px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-[#DBEAFE]/90 dark:border-sky-500/30 animate-card-rise">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-9 w-9 rounded-full bg-[#F0F9FF] dark:bg-sky-500/20 text-[#0284C7] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#0F172A] dark:text-[#E2E8F0]">
                  Set up one-time access code & Co-Manager
                </div>
                <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                  Optional: lock this app with a private code and give another family member full
                  access.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSetupBannerDismissed(true)}
                className="min-h-[40px] px-3 rounded-full text-xs font-semibold text-[#64748B] dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 pressable whitespace-nowrap"
              >
                Later
              </button>
              <button
                type="button"
                onClick={() => setScreen('settings')}
                className="min-h-[40px] px-4 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold pressable whitespace-nowrap"
              >
                Set Up Now
              </button>
            </div>
          </div>
        )}

        {/* Optional Extra Account & Category Filter Drawer */}
        {showFilters && (
          <section
            aria-label="Account and category filters"
            className="card-surface p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 animate-card-rise"
          >
            <div>
              <label
                htmlFor="home-account-filter"
                className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1"
              >
                Filter by Account
              </label>
              <select
                id="home-account-filter"
                value={filter.account}
                onChange={(e) => setFilter((prev) => ({ ...prev, account: e.target.value }))}
                className="w-full min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-[#F0F9FF]/60 dark:bg-[#0B1220] px-3 py-2 text-sm font-medium text-[#0F172A] dark:text-[#E2E8F0]"
              >
                <option value="All">All Accounts</option>
                {data.accounts.map((a) => (
                  <option key={a.id} value={a.name}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="home-category-filter"
                className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1"
              >
                Filter by Category
              </label>
              <select
                id="home-category-filter"
                value={filter.category}
                onChange={(e) => setFilter((prev) => ({ ...prev, category: e.target.value }))}
                className="w-full min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-[#F0F9FF]/60 dark:bg-[#0B1220] px-3 py-2 text-sm font-medium text-[#0F172A] dark:text-[#E2E8F0]"
              >
                <option value="All">All Categories</option>
                {data.categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </section>
        )}

        {/* Three Coloured Stat Cards: Money in, Money out, Saved % Ring */}
        <section aria-label="Main money summary" className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {/* Money in */}
          <div
            className="card-surface p-4 sm:p-5 flex items-center justify-between gap-3 animate-card-rise"
            style={{ animationDelay: '40ms' }}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-[#16A34A] dark:text-emerald-400">
                <span>Money in</span>
              </div>
              <div className="mt-1 text-2xl sm:text-[26px] font-bold text-[#16A34A] dark:text-emerald-400 tabular-nums truncate">
                <AnimatedNumber value={totals.income} prefix="+" />
              </div>
              <div className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
                Excludes transfers
              </div>
            </div>
            <ItemIcon icon={ArrowDownLeft} tone="income" size="lg" />
          </div>

          {/* Money out */}
          <div
            className="card-surface p-4 sm:p-5 flex items-center justify-between gap-3 animate-card-rise"
            style={{ animationDelay: '90ms' }}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-[#DC2626] dark:text-red-400">
                <span>Money out</span>
              </div>
              <div className="mt-1 text-2xl sm:text-[26px] font-bold text-[#DC2626] dark:text-red-400 tabular-nums truncate">
                <AnimatedNumber value={totals.expenses} prefix="−" />
              </div>
              <div className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                Avg {formatINR(totals.averageDailySpend)} / day
              </div>
            </div>
            <ItemIcon icon={ArrowUpRight} tone="expense" size="lg" />
          </div>

          {/* Saved % Progress Ring */}
          <div
            className="card-surface p-4 sm:p-5 flex items-center justify-between gap-3 animate-card-rise"
            style={{ animationDelay: '140ms' }}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1 text-sm font-semibold text-[#0284C7] dark:text-[#38BDF8]">
                <span>Saved</span>
                <InfoTooltip text="How much of your Money in is left after Money out." />
              </div>
              <div className="mt-1 text-2xl sm:text-[26px] font-bold text-[#0F172A] dark:text-[#E2E8F0] tabular-nums">
                {totals.savingsPercent.toFixed(1)}%
              </div>
              <div className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                {budgetStatuses.length > 0
                  ? `Budget left: ${formatINR(budgetRemaining)}`
                  : 'Balance ÷ money in'}
              </div>
            </div>
            <ProgressRing
              percent={Math.max(0, totals.savingsPercent)}
              size={64}
              strokeWidth={6}
              color={totals.savingsPercent >= 0 ? '#0284C7' : '#DC2626'}
              trackColor={isDark ? 'rgba(56, 189, 248, 0.16)' : 'rgba(2, 132, 199, 0.12)'}
              label={`${Math.round(Math.max(0, totals.savingsPercent))}%`}
            />
          </div>
        </section>

        {/* Horizontal Scroll of Member Filter Chips */}
        <section aria-label="Filter by family member">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1 -mx-1 px-1">
            {[
              { id: 'All', label: 'All family' },
              { id: 'Whole Family', label: 'Whole Family' },
              ...data.members.map((m) => ({ id: m.name, label: m.name })),
            ].map((chip) => {
              const active = filter.member === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setFilter((prev) => ({ ...prev, member: chip.id }))}
                  className={`min-h-[44px] pl-2 pr-4 py-1.5 rounded-full border inline-flex items-center gap-2 text-sm font-semibold pressable shrink-0 whitespace-nowrap ${
                    active
                      ? 'bg-[#0284C7] border-transparent text-white shadow-xs'
                      : 'bg-white dark:bg-[#111C33] border-slate-200 dark:border-slate-800 text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F0F9FF] dark:hover:bg-slate-800'
                  }`}
                  aria-pressed={active}
                >
                  <MemberAvatar name={chip.label} size="sm" onDarkHeader={active} />
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Primary Charts Row: Desktop Bento 7/5 split */}
        <section className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-12 gap-4 lg:gap-5">
          {/* Where the money goes */}
          <div className="card-surface p-5 xl:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-heading text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">
                  Where the money goes
                </h2>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  Top spending categories in {periodLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScreen('budget')}
                className="min-h-[40px] px-3 rounded-full text-xs font-semibold text-[#0284C7] dark:text-[#38BDF8] hover:bg-[#F0F9FF] dark:hover:bg-sky-500/15 inline-flex items-center gap-1 pressable whitespace-nowrap"
              >
                Budgets
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {topCategories.length === 0 ? (
              <EmptyState
                illustration="budget"
                title="No spending yet"
                description="Once you add expenses, your top categories will light up here."
                actionLabel="Add your first entry"
                onAction={() => openAddEntry()}
              />
            ) : (
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={topCategories}
                        dataKey="amount"
                        nameKey="category"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={82}
                        paddingAngle={3}
                        cornerRadius={6}
                      >
                        {topCategories.map((_, idx) => (
                          <Cell key={idx} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip content={<PlainTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                {/* Icon Legend */}
                <div className="space-y-2.5">
                  {topCategories.map((c, idx) => {
                    const CatIcon = resolveCategoryIcon(c.category, data.categories, 'Expense');
                    const color = DONUT_COLORS[idx % DONUT_COLORS.length];
                    return (
                      <div key={c.category} className="flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="h-8 w-8 rounded-full flex items-center justify-center shrink-0"
                            style={{ backgroundColor: `${color}1A`, color }}
                            aria-hidden="true"
                          >
                            <CatIcon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#0F172A] dark:text-[#E2E8F0] truncate">
                              {c.category}
                            </div>
                            <div className="text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                              {c.percent.toFixed(1)}%
                            </div>
                          </div>
                        </div>
                        <span className="text-sm font-bold tabular-nums text-[#0F172A] dark:text-[#E2E8F0] shrink-0">
                          {formatINR(c.amount)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Who spent what */}
          <div className="card-surface p-5 xl:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-heading text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">
                  Who spent what
                </h2>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  {memberChartMode === 'spentFor'
                    ? 'Money spent for each person (and Whole Family)'
                    : 'Total bills paid by each member'}
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-full bg-[#F0F9FF] dark:bg-[#0B1220]">
                <button
                  type="button"
                  onClick={() => setMemberChartMode('spentFor')}
                  className={`min-h-[34px] px-3 rounded-full text-xs font-semibold pressable ${
                    memberChartMode === 'spentFor'
                      ? 'bg-[#0284C7] text-white shadow-xs'
                      : 'text-[#64748B] dark:text-slate-400'
                  }`}
                >
                  Spent for
                </button>
                <button
                  type="button"
                  onClick={() => setMemberChartMode('paidBy')}
                  className={`min-h-[34px] px-3 rounded-full text-xs font-semibold pressable ${
                    memberChartMode === 'paidBy'
                      ? 'bg-[#0284C7] text-white shadow-xs'
                      : 'text-[#64748B] dark:text-slate-400'
                  }`}
                >
                  Paid by
                </button>
              </div>
            </div>

            {whoSpentChartData.length === 0 ? (
              <EmptyState
                illustration="members"
                title="No member spending yet"
                description="Expenses by member will appear here as soon as you record them."
              />
            ) : (
              <div className="mt-4 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={whoSpentChartData}
                    margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="whoSpentGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#0EA5E9" />
                        <stop offset="100%" stopColor="#0284C7" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 12, fill: tickColor }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) => formatCompactINR(v)}
                      tick={{ fontSize: 11, fill: tickColor }}
                      axisLine={false}
                      tickLine={false}
                      width={52}
                    />
                    <Tooltip content={<PlainTooltip />} />
                    <Bar
                      dataKey="amount"
                      name={memberChartMode === 'spentFor' ? 'Spent for' : 'Paid by'}
                      fill="url(#whoSpentGrad)"
                      radius={[10, 10, 4, 4]}
                      maxBarSize={42}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </section>

        {/* Accounts & Ghanshyam Maharaj Fund: Desktop 7/5 Bento split */}
        <section className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-12 gap-4 lg:gap-5">
          {/* Accounts Card (Icon Chips with Live Balances) */}
          <div className="card-surface p-5 xl:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-heading text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">
                  Accounts
                </h2>
                <p className="text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                  Total across all accounts: {formatINR(accountBalances.total)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScreen('accounts')}
                className="min-h-[40px] px-3 rounded-full text-xs font-semibold text-[#0284C7] dark:text-[#38BDF8] hover:bg-[#F0F9FF] dark:hover:bg-sky-500/15 inline-flex items-center gap-1 pressable whitespace-nowrap"
              >
                Manage
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {activeAccounts.map((acc) => {
                const bal = accountBalances.byName[acc.name] ?? 0;
                const AccIcon = resolveAccountIcon(acc.type);
                const isNeg = bal < 0;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => setScreen('accounts')}
                    className="flex items-center justify-between gap-2.5 p-3 rounded-2xl bg-[#F0F9FF]/75 dark:bg-[#0B1220]/70 hover:bg-[#F0F9FF] dark:hover:bg-slate-800/80 border border-[#DBEAFE] dark:border-slate-800 text-left pressable"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ItemIcon
                        icon={AccIcon}
                        tone={isNeg ? 'expense' : acc.type === 'Fund' ? 'cyan' : 'blue'}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#0F172A] dark:text-[#E2E8F0] truncate">
                          {acc.name}
                        </div>
                        <div className="text-xs text-[#64748B] dark:text-slate-400">{acc.type}</div>
                      </div>
                    </div>
                    <div
                      className={`text-sm font-bold tabular-nums shrink-0 ${
                        isNeg
                          ? 'text-[#DC2626] dark:text-red-400'
                          : 'text-[#0C4A6E] dark:text-[#38BDF8]'
                      }`}
                    >
                      {formatINR(bal)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ghanshyam Maharaj Fund — Clean White & Blue Card */}
          <div className="xl:col-span-5 rounded-[var(--card-radius)] bg-white dark:bg-[#111C33] border border-[#DBEAFE] dark:border-sky-500/25 p-5 shadow-[var(--card-shadow)] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-full bg-[#F0F9FF] dark:bg-sky-500/20 text-[#0C4A6E] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
                    <Flower2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-heading text-base sm:text-lg font-bold text-[#0C4A6E] dark:text-white">
                      {fundSummary.fundAccountName} fund
                    </h2>
                    <p className="text-xs text-[#64748B] dark:text-slate-300">
                      Set aside automatically from income
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setScreen('shares')}
                  className="min-h-[40px] px-3 rounded-full bg-white/80 dark:bg-white/10 text-xs font-semibold text-[#0C4A6E] dark:text-[#38BDF8] hover:bg-white dark:hover:bg-white/15 inline-flex items-center gap-1 pressable whitespace-nowrap"
                >
                  Shares
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-3">
                <div>
                  <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">
                    Set aside
                  </div>
                  <div className="mt-1 text-lg sm:text-xl font-bold tabular-nums text-[#0284C7] dark:text-[#38BDF8]">
                    {formatINR(fundSummary.setAsidePeriod)}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">
                    Given
                  </div>
                  <div className="mt-1 text-lg sm:text-xl font-bold tabular-nums text-[#DC2626] dark:text-red-400">
                    {formatINR(fundSummary.spentFromFundPeriod)}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">
                    Fund balance
                  </div>
                  <div className="mt-1 text-lg sm:text-xl font-bold tabular-nums text-[#0C4A6E] dark:text-white">
                    {formatINR(fundSummary.fundBalanceNow)}
                  </div>
                </div>
              </div>
            </div>

            <p className="relative z-10 mt-4 text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
              Only counts as spending when paid out from {fundSummary.fundAccountName}.
            </p>
          </div>
        </section>

        {/* Money In vs Out by Month + Family Alerts: Desktop 7/5 Bento split */}
        <section className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-12 gap-4 lg:gap-5">
          {/* Monthly Trend */}
          <div className="card-surface p-5 xl:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-heading text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">
                  Month by month
                </h2>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  Money in vs money out · {filter.fy === 'All' ? 'Current year' : `FY ${filter.fy}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScreen('monthly')}
                className="min-h-[40px] px-3 rounded-full text-xs font-semibold text-[#0284C7] dark:text-[#38BDF8] hover:bg-[#F0F9FF] dark:hover:bg-sky-500/15 inline-flex items-center gap-1 pressable whitespace-nowrap"
              >
                Full table
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-4 h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlySeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: tickColor }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => formatCompactINR(v)}
                    tick={{ fontSize: 11, fill: tickColor }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                  />
                  <Tooltip content={<PlainTooltip />} />
                  <Bar
                    dataKey="income"
                    name="Money in"
                    fill="#16A34A"
                    radius={[6, 6, 2, 2]}
                    maxBarSize={20}
                  />
                  <Bar
                    dataKey="expenses"
                    name="Money out"
                    fill="#DC2626"
                    radius={[6, 6, 2, 2]}
                    maxBarSize={20}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Alerts & Helpful Checks */}
          <div className="card-surface p-5 xl:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">
                Helpful checks
              </h2>
              <span className="text-xs font-semibold tabular-nums text-[#64748B] dark:text-slate-400">
                {alerts.length === 0 ? 'Everything looks good' : `${alerts.length} to check`}
              </span>
            </div>

            {alerts.length === 0 ? (
              <div className="mt-5 flex items-center gap-3.5 py-4 text-sm text-[#16A34A] dark:text-emerald-400">
                <ItemIcon icon={CheckCircle2} tone="income" />
                <span className="leading-relaxed text-[#0F172A] dark:text-[#E2E8F0]">
                  No over-budget alerts, low account balances, duplicates, or unusual spikes right now.
                </span>
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-[#DBEAFE]/80 dark:divide-slate-800 max-h-56 overflow-y-auto">
                {alerts.map((al) => (
                  <li key={al.id} className="py-2.5 first:pt-1 last:pb-0">
                    <button
                      type="button"
                      onClick={() => al.targetScreen && setScreen(al.targetScreen)}
                      className="w-full text-left flex items-start gap-3 hover:bg-[#F0F9FF]/70 dark:hover:bg-slate-800/70 rounded-xl p-2 -m-2 transition-colors"
                    >
                      {al.severity === 'danger' ? (
                        <ItemIcon icon={AlertCircle} tone="expense" size="sm" />
                      ) : (
                        <ItemIcon icon={AlertTriangle} tone="amber" size="sm" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-sm font-semibold ${
                            al.severity === 'danger'
                              ? 'text-[#DC2626] dark:text-red-400'
                              : 'text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {al.title}
                        </div>
                        <div className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                          {al.detail}
                        </div>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Recent Entries */}
        <section className="card-surface p-5">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div>
              <h2 className="font-heading text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">
                Recent entries
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Tap any entry to edit or check details
              </p>
            </div>
            <button
              type="button"
              onClick={() => setScreen('entries')}
              className="min-h-[40px] px-3 rounded-full text-xs font-semibold text-[#0284C7] dark:text-[#38BDF8] hover:bg-[#F0F9FF] dark:hover:bg-sky-500/15 inline-flex items-center gap-1 pressable whitespace-nowrap"
            >
              See all
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recent10.length === 0 ? (
            <EmptyState
              illustration="entries"
              title="No entries in this period"
              description="Add your first income, expense, or transfer to see your family ledger come to life."
              actionLabel={canManage ? 'Add your first entry' : undefined}
              onAction={canManage ? () => openAddEntry() : undefined}
              secondaryLabel={canManage && data.entries.length === 0 ? 'Load Sample Data' : undefined}
              onSecondaryAction={canManage && data.entries.length === 0 ? loadSampleData : undefined}
            />
          ) : (
            <div>
              {recent10.map((entry) => (
                <EntryRow
                  key={entry.id}
                  entry={entry}
                  fundAccountName={data.settings.setAsideFundAccount}
                  categories={data.categories}
                  showDate
                  onEdit={canManage ? openEditEntry : undefined}
                  onRequestDelete={canManage ? (e) => setEntryToDelete(e) : undefined}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(entryToDelete)}
        title={`Delete entry ${entryToDelete?.id || ''}?`}
        description="Deleting this entry will permanently remove it and recalculate account balances."
        confirmLabel="Delete entry"
        onConfirm={() => {
          if (entryToDelete) deleteEntry(entryToDelete.id);
          setEntryToDelete(null);
        }}
        onCancel={() => setEntryToDelete(null)}
      />
    </div>
  );
}
