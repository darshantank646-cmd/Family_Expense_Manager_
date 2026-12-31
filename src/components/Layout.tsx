import React from 'react';
import {
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Compass,
  Flower2,
  Home,
  Landmark,
  ListOrdered,
  Lock,
  Menu,
  PieChart,
  Plus,
  Settings as SettingsIcon,
  Tags,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import { ScreenId } from '../types';
import { useAppStore } from '../store/AppStore';
import { getRoleLabel } from '../store/accessStore';
import { MemberAvatar } from './MemberAvatar';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';

const APP_LOGO_SRC = '/assets/aistudio/Family_Expense_Manager_edf2c0f0.jpg';

interface NavItem {
  id: ScreenId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'Overview' | 'Family & Fund' | 'Planning';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Home', shortLabel: 'Home', icon: Home, group: 'Overview' },
  { id: 'entries', label: 'Entries', shortLabel: 'Entries', icon: ListOrdered, group: 'Overview' },
  { id: 'calendar', label: 'Calendar', shortLabel: 'Calendar', icon: CalendarDays, group: 'Overview' },
  { id: 'monthly', label: 'Monthly View', shortLabel: 'Monthly', icon: CalendarRange, group: 'Overview' },
  { id: 'members', label: 'Members', shortLabel: 'Members', icon: Users, group: 'Family & Fund' },
  { id: 'member-view', label: 'Member View', shortLabel: 'Member', icon: UserCircle2, group: 'Family & Fund' },
  { id: 'shares', label: 'Shares (Fund)', shortLabel: 'Shares', icon: Flower2, group: 'Family & Fund' },
  { id: 'accounts', label: 'Accounts', shortLabel: 'Accounts', icon: Landmark, group: 'Planning' },
  { id: 'budget', label: 'Budget', shortLabel: 'Budget', icon: PieChart, group: 'Planning' },
  { id: 'categories', label: 'Categories', shortLabel: 'Categories', icon: Tags, group: 'Planning' },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: SettingsIcon, group: 'Planning' },
];

const TABLET_PRIMARY_IDS: ScreenId[] = ['dashboard', 'entries', 'calendar', 'members', 'budget'];

const MORE_SCREEN_IDS: ScreenId[] = [
  'monthly',
  'members',
  'member-view',
  'shares',
  'accounts',
  'budget',
  'categories',
  'settings',
];

export function Layout({ children }: { children: React.ReactNode }) {
  const {
    data,
    screen,
    setScreen,
    openAddEntry,
    toast,
    isMoreOpen,
    setIsMoreOpen,
    openTour,
    currentUser,
    canManage,
    lockApp,
    inviteNotice,
    dismissInviteNotice,
    driveConnected,
  } = useAppStore();

  const isMoreActive = MORE_SCREEN_IDS.includes(screen);

  const navigate = (target: ScreenId) => {
    setScreen(target);
    setIsMoreOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row bg-[#FCFDFF] md:bg-[#FCFDFF] lg:bg-[#FCFDFF] dark:bg-[#0B1220] md:dark:bg-[#0A1120] lg:dark:bg-[#090F1E] text-[#0F172A] dark:text-[#E2E8F0]">
      {/* TABLET TOP BAR (768px - 1023px): clean white & blue top bar */}
      <header className="hidden md:flex lg:hidden sticky top-0 z-30 h-16 items-center justify-between gap-4 px-5 bg-white dark:bg-[#101A2F] border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          className="inline-flex items-center gap-2 font-heading text-base font-bold tracking-tight text-[#0C4A6E] whitespace-nowrap shrink-0"
        >
          <span className="h-9 w-9 rounded-lg overflow-hidden border border-[#DBEAFE] bg-[#FCFDFF] flex items-center justify-center shrink-0">
            <img
              src={APP_LOGO_SRC}
              alt="Family Expense Manager logo"
              className="h-full w-full object-cover scale-[2.45]"
            />
          </span>
          <span>Family Expense</span>
        </button>

        <nav className="flex items-center gap-1" aria-label="Tablet navigation">
          {TABLET_PRIMARY_IDS.map((id) => {
            const item = NAV_ITEMS.find((n) => n.id === id)!;
            const active = screen === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigate(id)}
                className={`px-3 py-2 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#F0F9FF] dark:bg-sky-500/20 text-[#0C4A6E] dark:text-[#38BDF8]'
                    : 'text-[#64748B] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/70'
                }`}
              >
                {item.shortLabel}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setIsMoreOpen(true)}
            className="px-3 py-2 rounded-lg text-sm font-semibold text-[#64748B] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/70 whitespace-nowrap shrink-0 inline-flex items-center gap-1"
          >
            <Menu className="h-4 w-4" />
            More
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton variant="compact" />
          <button
            type="button"
            onClick={() => openAddEntry()}
            disabled={!canManage}
            className="min-h-[40px] px-4 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold disabled:opacity-45 pressable inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            Add Entry
          </button>
        </div>
      </header>

      {/* DESKTOP LEFT SIDEBAR (>= 1024px): clean white & blue workspace */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 xl:w-72 lg:fixed lg:inset-y-0 lg:left-0 bg-white dark:bg-[#101A2F] border-r border-slate-200 dark:border-slate-800 z-30">
        <div className="px-5 py-5 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="h-11 w-11 rounded-xl overflow-hidden border border-[#DBEAFE] bg-[#FCFDFF] shadow-xs flex items-center justify-center shrink-0">
              <img
                src={APP_LOGO_SRC}
                alt="Family Expense Manager logo"
                className="h-full w-full object-cover scale-[2.45]"
              />
            </span>
            <div className="min-w-0">
              <div className="font-heading text-sm font-bold tracking-tight text-[#0C4A6E] dark:text-white truncate">
                Family Expense
              </div>
              <div className="text-xs text-[#64748B] dark:text-slate-400 truncate">
                {data.settings.familyName}
                {driveConnected ? ' · Drive synced' : ''}
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => openAddEntry()}
            disabled={!canManage}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold disabled:opacity-45 shadow-xs pressable whitespace-nowrap"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            Add Entry
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Primary navigation">
          {(['Overview', 'Family & Fund', 'Planning'] as const).map((group) => (
            <div key={group}>
              <div className="px-3 mb-1.5 text-xs font-semibold text-[#64748B] dark:text-slate-400">
                {group}
              </div>
              <ul className="space-y-0.5">
                {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                  const Icon = item.icon;
                  const active = screen === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => navigate(item.id)}
                        className={`w-full min-h-[42px] flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium pressable whitespace-nowrap ${
                          active
                            ? 'bg-[#F0F9FF] dark:bg-sky-500/15 text-[#0C4A6E] dark:text-[#38BDF8] font-semibold'
                            : 'text-[#475569] dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 hover:text-[#0F172A] dark:hover:text-white'
                        }`}
                        aria-current={active ? 'page' : undefined}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active
                              ? 'text-[#0284C7] dark:text-[#38BDF8]'
                              : 'text-[#64748B] dark:text-slate-400'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Active Signed-In Member Profile Footer & Lock */}
        <div className="p-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2 shrink-0 bg-slate-50/70 dark:bg-[#0B1220]/50">
          {currentUser && (
            <div className="flex items-center justify-between gap-2.5 px-2 py-1.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <MemberAvatar name={currentUser.name} size="sm" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#0F172A] dark:text-[#E2E8F0] truncate">
                    {currentUser.name}
                  </div>
                  <div className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                    {getRoleLabel(currentUser.role)}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={lockApp}
                title="Lock app or switch member"
                aria-label="Lock app or switch member"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#0C4A6E] dark:hover:text-[#38BDF8] hover:bg-[#F0F9FF] dark:hover:bg-slate-800 pressable shrink-0"
              >
                <Lock className="h-4 w-4" />
              </button>
            </div>
          )}

          <PWAInstallButton variant="sidebar" />

          <button
            type="button"
            onClick={openTour}
            className="w-full min-h-[38px] flex items-center justify-center gap-2 px-3 rounded-lg text-xs font-semibold text-[#0284C7] dark:text-[#38BDF8] hover:bg-[#F0F9FF] dark:hover:bg-sky-500/15 pressable whitespace-nowrap"
          >
            <Compass className="h-3.5 w-3.5" />
            Replay tour
          </button>
        </div>
      </aside>

      {/* Main Content Area — adapts spacing & max width across Mobile, Tablet, Desktop */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64 xl:pl-72">
        {inviteNotice && (
          <div
            role="status"
            className={`mx-4 sm:mx-6 lg:mx-8 mt-4 px-4 py-3 rounded-xl border text-sm font-medium flex items-center justify-between gap-3 ${
              inviteNotice.tone === 'success'
                ? 'bg-[#F0F9FF] border-[#DBEAFE] text-[#0C4A6E] dark:bg-sky-950/50 dark:border-blue-800 dark:text-sky-200'
                : 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/50 dark:border-red-800 dark:text-red-200'
            }`}
          >
            <span>{inviteNotice.text}</span>
            <button
              type="button"
              onClick={dismissInviteNotice}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
              aria-label="Dismiss notice"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        <main className="flex-1 w-full max-w-5xl lg:max-w-[1380px] mx-auto md:px-4 lg:px-8 xl:px-10 md:pt-4 lg:pt-6 pb-28 md:pb-12 lg:pb-14">
          {children}
        </main>
      </div>

      {/* Desktop Floating '+' Quick Add Button */}
      {canManage && (
        <button
          type="button"
          onClick={() => openAddEntry()}
          className="hidden lg:flex fixed bottom-7 right-7 z-30 h-13 w-13 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-white shadow-lg shadow-blue-600/25 pressable items-center justify-center"
          aria-label="Add new entry"
          title="Add Entry"
        >
          <Plus className="h-6 w-6" strokeWidth={2.5} />
        </button>
      )}

      {/* MOBILE ONLY Floating Rounded Bottom Navigation Bar (< 768px) */}
      <nav
        className="md:hidden fixed bottom-3 left-3 right-3 z-30 pb-safe pointer-events-none"
        aria-label="Mobile bottom navigation"
      >
        <div className="pointer-events-auto mx-auto max-w-md rounded-[24px] bg-white/95 dark:bg-[#111C33]/95 backdrop-blur-md border border-[#DBEAFE] dark:border-slate-800 shadow-[0_12px_32px_-8px_rgba(12,74,110,0.24)] px-2 h-16 grid grid-cols-5 items-center relative">
          <MobileNavTab
            active={screen === 'dashboard'}
            icon={Home}
            label="Home"
            onClick={() => navigate('dashboard')}
          />

          <MobileNavTab
            active={screen === 'entries'}
            icon={ListOrdered}
            label="Entries"
            onClick={() => navigate('entries')}
          />

          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => openAddEntry()}
              className="-mt-7 h-14 w-14 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-white shadow-lg shadow-blue-600/35 ring-4 ring-[#FCFDFF] dark:ring-[#0B1220] pressable flex items-center justify-center"
              aria-label="Add new entry"
            >
              <Plus className="h-7 w-7" strokeWidth={2.6} />
            </button>
          </div>

          <MobileNavTab
            active={screen === 'calendar'}
            icon={CalendarDays}
            label="Calendar"
            onClick={() => navigate('calendar')}
          />

          <MobileNavTab
            active={isMoreActive || isMoreOpen}
            icon={Menu}
            label="More"
            onClick={() => setIsMoreOpen(true)}
            ariaExpanded={isMoreOpen}
          />
        </div>
      </nav>

      {/* Mobile & Tablet More Sheet */}
      {isMoreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 flex items-end md:items-center md:justify-center bg-slate-950/55 backdrop-blur-xs"
          onClick={() => setIsMoreOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="More navigation views"
        >
          <div
            className="w-full md:max-w-xl rounded-t-[28px] md:rounded-[24px] bg-white dark:bg-[#111C33] border-t md:border border-[#DBEAFE] dark:border-slate-800 px-5 pt-3 pb-6 pb-safe shadow-2xl max-h-[84dvh] overflow-y-auto animate-card-rise"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="md:hidden w-11 h-1.5 rounded-full bg-blue-200 dark:bg-slate-700 mx-auto mb-4" />
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-heading text-lg font-bold text-[#0F172A] dark:text-[#E2E8F0]">
                  More Views
                </h2>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  {data.settings.familyName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsMoreOpen(false)}
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-full text-[#64748B] hover:bg-[#F0F9FF] dark:hover:bg-slate-800 pressable"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {currentUser && (
              <div className="mb-4 p-3 rounded-2xl bg-[#F0F9FF] dark:bg-sky-500/10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <MemberAvatar name={currentUser.name} size="sm" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#0F172A] dark:text-[#E2E8F0] truncate">
                      {currentUser.name}
                    </div>
                    <div className="text-xs text-[#64748B] dark:text-slate-400 truncate">
                      {getRoleLabel(currentUser.role)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={lockApp}
                  className="min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-[#0B1220] border border-[#DBEAFE] dark:border-slate-700 text-xs font-semibold text-[#0C4A6E] dark:text-[#38BDF8] inline-flex items-center gap-1.5 pressable shrink-0"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Switch
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = screen === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`min-h-[54px] flex items-center gap-3 px-3.5 py-2.5 rounded-2xl border text-left pressable ${
                      active
                        ? 'border-sky-300 dark:border-blue-500/40 bg-[#F0F9FF] dark:bg-sky-500/15 text-[#0C4A6E] dark:text-[#38BDF8] font-semibold'
                        : 'border-[#DBEAFE] dark:border-slate-800 bg-white dark:bg-[#0B1220]/50 text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F0F9FF]/60 dark:hover:bg-slate-800 font-medium'
                    }`}
                  >
                    <span
                      className={`h-9 w-9 rounded-full flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-[#0284C7] text-white'
                          : 'bg-[#F0F9FF] dark:bg-slate-800 text-[#0284C7] dark:text-[#38BDF8]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="text-sm truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 pt-4 border-t border-[#DBEAFE] dark:border-slate-800 space-y-2.5">
              <PWAInstallButton variant="menu" />
              <button
                type="button"
                onClick={openTour}
                className="w-full min-h-[48px] px-4 rounded-full border border-[#DBEAFE] dark:border-slate-700 bg-[#F0F9FF] dark:bg-sky-500/15 text-[#0C4A6E] dark:text-[#38BDF8] text-sm font-semibold hover:bg-[#E0F2FE]/80 dark:hover:bg-blue-500/25 pressable inline-flex items-center justify-center gap-2"
              >
                <Compass className="h-4 w-4" />
                Replay tour
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Offline Connectivity Indicator */}
      <OfflineIndicator />

      {/* Toast Banner */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-1/2 -translate-x-1/2 bottom-24 md:bottom-8 z-50 px-5 py-2.5 rounded-full text-sm font-semibold text-white shadow-xl whitespace-nowrap inline-flex items-center gap-2 animate-card-rise max-w-[92vw] ${
            toast.tone === 'success'
              ? 'bg-[#16A34A]'
              : toast.tone === 'danger'
              ? 'bg-[#DC2626]'
              : 'bg-[#0C4A6E]'
          }`}
        >
          {toast.tone === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
          <span className="truncate">{toast.text}</span>
        </div>
      )}
    </div>
  );
}

function MobileNavTab({
  active,
  icon: Icon,
  label,
  onClick,
  ariaExpanded,
}: {
  active: boolean;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  ariaExpanded?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      aria-expanded={ariaExpanded}
      className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-2xl pressable relative ${
        active
          ? 'text-[#0284C7] dark:text-[#38BDF8]'
          : 'text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
      }`}
    >
      <span
        className={`flex items-center justify-center h-7 w-11 rounded-full transition-all duration-200 ${
          active ? 'bg-[#F0F9FF] dark:bg-sky-500/20 scale-100' : 'bg-transparent scale-95'
        }`}
      >
        <Icon className="h-5 w-5" />
      </span>
      <span className="text-[11px] font-semibold leading-none whitespace-nowrap">{label}</span>
    </button>
  );
}
