import React from 'react';
import { AppStoreProvider, useAppStore } from './store/AppStore';
import { AccessGate } from './components/AccessGate';
import { Layout } from './components/Layout';
import { AddEntrySheet } from './components/AddEntrySheet';
import { WelcomeTour } from './components/WelcomeTour';
import { DashboardScreen } from './screens/DashboardScreen';
import { EntriesScreen } from './screens/EntriesScreen';
import { CalendarScreen } from './screens/CalendarScreen';
import { MonthlyViewScreen } from './screens/MonthlyViewScreen';
import { MembersScreen } from './screens/MembersScreen';
import { MemberViewScreen } from './screens/MemberViewScreen';
import { SharesScreen } from './screens/SharesScreen';
import { AccountsScreen } from './screens/AccountsScreen';
import { BudgetScreen } from './screens/BudgetScreen';
import { CategoriesScreen } from './screens/CategoriesScreen';
import { SettingsScreen } from './screens/SettingsScreen';

function AppShell() {
  const { screen, isLoading, isUnlocked } = useAppStore();

  if (isLoading) {
    return (
      <div
        className="min-h-dvh bg-[#F0F9FF] dark:bg-[#0B1220] lg:bg-[#F1F5F9] lg:dark:bg-[#090F1E] p-4 sm:p-6 lg:p-8 space-y-4 animate-pulse"
        aria-busy="true"
        aria-label="Loading family ledger"
      >
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="h-44 rounded-[28px] lg:rounded-[18px] bg-blue-200/70 dark:bg-slate-800" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-28 rounded-2xl bg-white dark:bg-[#111C33] border border-[#DBEAFE] dark:border-slate-800"
              />
            ))}
          </div>
          <div className="h-64 rounded-2xl bg-white dark:bg-[#111C33] border border-[#DBEAFE] dark:border-slate-800" />
        </div>
      </div>
    );
  }

  // One-time access code setup / sign-in gate
  if (!isUnlocked) {
    return <AccessGate />;
  }

  const renderScreen = () => {
    switch (screen) {
      case 'dashboard':
        return <DashboardScreen />;
      case 'entries':
        return <EntriesScreen />;
      case 'calendar':
        return <CalendarScreen />;
      case 'monthly':
        return <MonthlyViewScreen />;
      case 'members':
        return <MembersScreen />;
      case 'member-view':
        return <MemberViewScreen />;
      case 'shares':
        return <SharesScreen />;
      case 'accounts':
        return <AccountsScreen />;
      case 'budget':
        return <BudgetScreen />;
      case 'categories':
        return <CategoriesScreen />;
      case 'settings':
        return <SettingsScreen />;
      default:
        return <DashboardScreen />;
    }
  };

  return (
    <Layout>
      <div key={screen} className="animate-page-enter">
        {renderScreen()}
      </div>
      <AddEntrySheet />
      <WelcomeTour />
    </Layout>
  );
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh flex items-center justify-center bg-[#F0F9FF] dark:bg-[#0B1220] p-6">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#111C33] border border-[#DBEAFE] dark:border-slate-700 p-6 shadow-xl text-center space-y-4">
            <h1 className="font-heading text-xl font-bold text-[#0C4A6E] dark:text-white">
              Something went wrong
            </h1>
            <p className="text-sm text-[#64748B] dark:text-slate-300">
              {this.state.message || 'Please reload the page to open your Dashboard.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-6 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AppStoreProvider>
        <AppShell />
      </AppStoreProvider>
    </AppErrorBoundary>
  );
}
