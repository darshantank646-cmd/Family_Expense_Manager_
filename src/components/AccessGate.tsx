import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAppStore } from '../store/AppStore';
import { getRoleLabel } from '../store/accessStore';
import {
  DEFAULT_BANNER_IMAGES,
  getGreetingForPeriod,
  getTimePeriod,
  isSafeImageUrl,
} from '../store/mediaStore';
import { MemberAvatar } from './MemberAvatar';

const APP_LOGO_SRC = '/assets/aistudio/Family_Expense_Manager_edf2c0f0.jpg';

export function AccessGate() {
  const { data, accessConfig, completeFirstTimeSetup, unlockWithCode, showToast } = useAppStore();

  const period = useMemo(() => getTimePeriod(), []);
  const greeting = getGreetingForPeriod(period);
  const hero = DEFAULT_BANNER_IMAGES[period];
  const [imgFailed, setImgFailed] = useState(false);

  // First-time setup state
  const defaultOwnerName = data.members[0]?.name || 'Owner';
  const [ownerName, setOwnerName] = useState(defaultOwnerName);
  const [ownerCode, setOwnerCode] = useState('');
  const [ownerCodeConfirm, setOwnerCodeConfirm] = useState('');
  const [addCoManagerNow, setAddCoManagerNow] = useState(false);
  const [coName, setCoName] = useState(data.members[1]?.name || '');
  const [coCode, setCoCode] = useState('');

  // Sign-in state
  const [selectedUserId, setSelectedUserId] = useState<string>('auto');
  const [loginCode, setLoginCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const isFirstRun = !accessConfig.setupDone || accessConfig.users.length === 0;

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!ownerName.trim()) {
      setError('Please enter your name.');
      return;
    }
    if (ownerCode.trim() !== ownerCodeConfirm.trim()) {
      setError('Owner access codes do not match.');
      return;
    }
    if (addCoManagerNow) {
      if (!coName.trim()) {
        setError('Please enter the co-manager family member name.');
        return;
      }
      if (!coCode.trim()) {
        setError('Please enter an access code for the co-manager.');
        return;
      }
    }

    setBusy(true);
    const res = await completeFirstTimeSetup({
      ownerName: ownerName.trim(),
      ownerMemberName: ownerName.trim(),
      ownerCode: ownerCode.trim(),
      coManager: addCoManagerNow
        ? {
            name: coName.trim(),
            memberName: coName.trim(),
            code: coCode.trim(),
          }
        : undefined,
    });
    setBusy(false);

    if (!res.ok) {
      setError(res.error || 'Could not complete setup.');
      return;
    }
    showToast('Access code saved — you are signed in on this device!', 'success');
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!loginCode.trim()) {
      setError('Please enter your access code.');
      return;
    }
    setBusy(true);
    const res = await unlockWithCode(
      loginCode,
      selectedUserId === 'auto' ? undefined : selectedUserId
    );
    setBusy(false);
    if (!res.ok) {
      setError(res.error || 'Incorrect access code.');
      return;
    }
    setLoginCode('');
  };

  const inputCls =
    'w-full min-h-[48px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-[#0B1220] px-4 py-2.5 text-base text-[#0F172A] dark:text-[#E2E8F0] placeholder:text-slate-400 focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20 focus:outline-none';

  return (
    <div className="min-h-dvh w-full bg-[#F0F9FF] dark:bg-[#0B1220] lg:bg-[#F1F5F9] lg:dark:bg-[#090F1E] flex flex-col lg:items-center lg:justify-center lg:p-8">
      <div className="w-full flex-1 lg:flex-initial lg:max-w-5xl lg:grid lg:grid-cols-12 lg:items-stretch lg:rounded-[24px] lg:overflow-hidden lg:border lg:border-slate-200/80 lg:dark:border-slate-800 lg:shadow-2xl lg:shadow-blue-950/10 bg-white dark:bg-[#111C33]">
        {/* Hero Visual Panel — Top banner on mobile, left full-height panel on desktop */}
        <div className="relative overflow-hidden lg:col-span-6 rounded-b-[28px] lg:rounded-none min-h-[210px] sm:min-h-[240px] lg:min-h-[560px] bg-gradient-to-br from-[#0C4A6E] via-[#0369A1] to-[#0284C7] flex flex-col justify-between p-6 sm:p-8 text-white">
          {!imgFailed && isSafeImageUrl(hero.url) && (
            <img
              src={hero.url}
              alt={hero.alt}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="absolute inset-0 h-full w-full object-cover object-right"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#082F49]/92 via-[#0C4A6E]/70 to-[#082F49]/45 lg:bg-gradient-to-br lg:from-[#082F49]/92 lg:via-[#0C4A6E]/75 lg:to-[#082F49]/55"
          />

          <div className="relative z-10 flex items-center gap-2.5">
            <span className="h-11 w-11 rounded-xl overflow-hidden border border-white/50 bg-[#FCFDFF] shadow-md flex items-center justify-center shrink-0">
              <img
                src={APP_LOGO_SRC}
                alt="Family Expense Manager logo"
                className="h-full w-full object-cover scale-[2.45]"
              />
            </span>
            <span className="font-heading text-base font-bold tracking-tight">
              Family Expense Manager
            </span>
          </div>

          <div className="relative z-10 mt-8 lg:mt-auto space-y-3">
            <p className="text-sm font-medium text-sky-200">
              {greeting} · {data.settings.familyName}
            </p>
            <h1 className="font-heading text-2xl sm:text-3xl lg:text-[34px] font-bold leading-tight tracking-tight max-w-md">
              {isFirstRun
                ? 'Set up your one-time family access code'
                : 'Unlock your family ledger'}
            </h1>
            <p className="text-sm text-sky-100/90 leading-relaxed max-w-sm">
              {isFirstRun
                ? 'Sign in once on this device. Give a second family member full access with their own code anytime.'
                : 'Enter your access code once to stay signed in on this device.'}
            </p>

            <div className="hidden lg:flex flex-col gap-2 pt-4 text-xs text-sky-100/85">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-sky-300 shrink-0" />
                <span>One-time device unlock — no repeated logins</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-sky-300 shrink-0" />
                <span>Co-Manager role lets a trusted family member manage everything</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-sky-300 shrink-0" />
                <span>Access codes are stored securely as salted hashes on this device</span>
              </div>
            </div>
          </div>
        </div>

        {/* Form Panel */}
        <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
          {isFirstRun ? (
            <form onSubmit={handleSetupSubmit} className="space-y-4 max-w-md mx-auto w-full">
              <div>
                <h2 className="font-heading text-xl font-bold text-[#0F172A] dark:text-[#E2E8F0]">
                  One-time setup
                </h2>
                <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1">
                  Create your owner access code to protect family finances.
                </p>
              </div>

              <div>
                <label
                  htmlFor="setup-owner-name"
                  className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1.5"
                >
                  Your Name (Owner)
                </label>
                <input
                  id="setup-owner-name"
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="e.g. Darshan"
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="setup-owner-code"
                    className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1.5"
                  >
                    Access Code (4+ digits/chars)
                  </label>
                  <div className="relative">
                    <input
                      id="setup-owner-code"
                      type={showCode ? 'text' : 'password'}
                      inputMode="text"
                      autoComplete="new-password"
                      value={ownerCode}
                      onChange={(e) => setOwnerCode(e.target.value)}
                      placeholder="e.g. 2580"
                      className={`${inputCls} pr-11 font-mono tracking-wider`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowCode((v) => !v)}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-[#0284C7]"
                      aria-label={showCode ? 'Hide access code' : 'Show access code'}
                    >
                      {showCode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="setup-owner-confirm"
                    className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1.5"
                  >
                    Confirm Code
                  </label>
                  <input
                    id="setup-owner-confirm"
                    type={showCode ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={ownerCodeConfirm}
                    onChange={(e) => setOwnerCodeConfirm(e.target.value)}
                    placeholder="Re-enter code"
                    className={`${inputCls} font-mono tracking-wider`}
                  />
                </div>
              </div>

              {/* Optional Co-Manager right at setup */}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setAddCoManagerNow((v) => !v)}
                  className="w-full min-h-[44px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#F0F9FF] dark:bg-sky-500/10 text-sm font-semibold text-[#0C4A6E] dark:text-[#38BDF8] hover:bg-[#E0F2FE]/80 dark:hover:bg-sky-500/20 pressable"
                >
                  <span className="inline-flex items-center gap-2">
                    <UserPlus className="h-4 w-4 shrink-0" />
                    Add another member with full access now
                  </span>
                  <span className="text-xs font-normal opacity-80">
                    {addCoManagerNow ? 'Hide' : 'Optional'}
                  </span>
                </button>

                {addCoManagerNow && (
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="setup-co-name"
                        className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1.5"
                      >
                        Co-Manager Name
                      </label>
                      <input
                        id="setup-co-name"
                        type="text"
                        value={coName}
                        onChange={(e) => setCoName(e.target.value)}
                        placeholder="e.g. Spouse / Parent"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="setup-co-code"
                        className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1.5"
                      >
                        Their Access Code
                      </label>
                      <input
                        id="setup-co-code"
                        type={showCode ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={coCode}
                        onChange={(e) => setCoCode(e.target.value)}
                        placeholder="Different code"
                        className={`${inputCls} font-mono tracking-wider`}
                      />
                    </div>
                  </div>
                )}
              </div>

              {error && (
                <p
                  role="alert"
                  className="text-sm font-semibold text-[#DC2626] dark:text-red-400"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-[#0C4A6E] via-[#0284C7] to-[#0284C7] text-white text-sm font-semibold shadow-lg shadow-blue-700/25 hover:brightness-105 disabled:opacity-60 pressable inline-flex items-center justify-center gap-2"
              >
                <KeyRound className="h-4 w-4" />
                {busy ? 'Setting up…' : 'Save Code & Enter App'}
              </button>

              <p className="text-xs text-[#64748B] dark:text-slate-400 text-center">
                You can add or manage co-managers anytime in Settings or Members.
              </p>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} className="space-y-5 max-w-md mx-auto w-full">
              <div>
                <h2 className="font-heading text-xl font-bold text-[#0F172A] dark:text-[#E2E8F0]">
                  Sign in with access code
                </h2>
                <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1">
                  One-time login: once unlocked, this device remembers you until you lock it.
                </p>
              </div>

              {/* Member Picker */}
              {accessConfig.users.length > 1 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#64748B] dark:text-slate-400">
                    Who is signing in?
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedUserId('auto');
                        setError('');
                      }}
                      className={`min-h-[42px] px-3.5 rounded-xl border text-sm font-semibold inline-flex items-center gap-2 pressable ${
                        selectedUserId === 'auto'
                          ? 'border-[#0284C7] bg-[#F0F9FF] dark:bg-sky-500/20 text-[#0C4A6E] dark:text-[#38BDF8]'
                          : 'border-slate-200 dark:border-slate-700 text-[#64748B] dark:text-slate-300'
                      }`}
                    >
                      <Users className="h-4 w-4" />
                      Auto-detect
                    </button>
                    {accessConfig.users.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => {
                          setSelectedUserId(u.id);
                          setError('');
                        }}
                        className={`min-h-[42px] pl-1.5 pr-3.5 rounded-xl border text-sm font-semibold inline-flex items-center gap-2 pressable ${
                          selectedUserId === u.id
                            ? 'border-[#0284C7] bg-[#F0F9FF] dark:bg-sky-500/20 text-[#0C4A6E] dark:text-[#38BDF8]'
                            : 'border-slate-200 dark:border-slate-700 text-[#0F172A] dark:text-slate-200'
                        }`}
                      >
                        <MemberAvatar name={u.name} size="sm" />
                        <span className="truncate max-w-[110px]">{u.name}</span>
                      </button>
                    ))}
                  </div>
                  {selectedUserId !== 'auto' && (
                    <p className="text-xs text-[#64748B] dark:text-slate-400">
                      {getRoleLabel(
                        accessConfig.users.find((u) => u.id === selectedUserId)?.role || 'manager'
                      )}
                    </p>
                  )}
                </div>
              )}

              <div>
                <label
                  htmlFor="login-access-code"
                  className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1.5"
                >
                  Access Code
                </label>
                <div className="relative">
                  <input
                    id="login-access-code"
                    type={showCode ? 'text' : 'password'}
                    autoFocus
                    autoComplete="current-password"
                    value={loginCode}
                    onChange={(e) => {
                      setLoginCode(e.target.value);
                      setError('');
                    }}
                    placeholder="Enter your access code"
                    className={`${inputCls} pr-12 font-mono tracking-widest text-lg`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCode((v) => !v)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[42px] min-w-[42px] flex items-center justify-center rounded-lg text-slate-400 hover:text-[#0284C7]"
                    aria-label={showCode ? 'Hide access code' : 'Show access code'}
                  >
                    {showCode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <p role="alert" className="text-sm font-semibold text-[#DC2626] dark:text-red-400">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-[#0C4A6E] via-[#0284C7] to-[#0284C7] text-white text-sm font-semibold shadow-lg shadow-blue-700/25 hover:brightness-105 disabled:opacity-60 pressable inline-flex items-center justify-center gap-2"
              >
                <Lock className="h-4 w-4" />
                {busy ? 'Checking…' : 'Unlock Family App'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
