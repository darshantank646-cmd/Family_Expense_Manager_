import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Cloud,
  CloudUpload,
  Compass,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Image as ImageIcon,
  Images,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Share2,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import { ShareOption } from '../types';
import { getTodayISO, MONTH_NAMES } from '../calc/format';
import { exportEntriesToCSV, parseEntriesFromCSV } from '../store/storage';
import { useAppStore } from '../store/AppStore';
import { AccessRole, generateAccessCode, getRoleLabel } from '../store/accessStore';
import {
  DEFAULT_BANNER_IMAGES,
  getTimePeriod,
  isSafeImageUrl,
  TimePeriod,
} from '../store/mediaStore';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { InfoTooltip } from '../components/InfoTooltip';
import { MemberAvatar } from '../components/MemberAvatar';
import { ScreenHeader } from '../components/ScreenHeader';

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function formatSavedTime(iso: string | null): string {
  if (!iso) return 'Not saved yet';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

const DEFAULT_PREVIEW_PERIODS: Array<{ key: TimePeriod; subtitle: string }> = [
  { key: 'morning', subtitle: '5 AM – 12 PM' },
  { key: 'afternoon', subtitle: '12 PM – 5 PM' },
  { key: 'evening', subtitle: '5 PM – 5 AM' },
];

interface GeneratedInviteCard {
  name: string;
  role: AccessRole;
  code?: string;
  shareUrl: string;
}

export function SettingsScreen() {
  const {
    data,
    updateSettings,
    loadSampleData,
    clearAllData,
    importBackupJSON,
    importCSVEntries,
    showToast,
    openTour,
    isDark,
    accessConfig,
    currentUser,
    canManage,
    lockApp,
    completeFirstTimeSetup,
    addAccessMember,
    createInviteForUser,
    revokeAccessInvite,
    updateAccessMemberCode,
    updateAccessMemberRole,
    removeAccessMember,
    driveUser,
    driveConnected,
    drivePrefs,
    driveBusy,
    driveError,
    connectGoogleDrive,
    disconnectGoogleDrive,
    setDriveAutoSave,
    saveToDriveNow,
    checkDriveBackup,
    restoreFromDrive,
    bannerPrefs,
    customBanners,
    updateBannerPrefs,
    uploadBanners,
    removeBanner,
    resetBannersToDefault,
  } = useAppStore();

  // General settings
  const [familyName, setFamilyName] = useState(data.settings.familyName);
  const [yearStartMonth, setYearStartMonth] = useState(String(data.settings.yearStartMonth));
  const [warnPercent, setWarnPercent] = useState(String(Math.round(data.settings.warnThreshold * 100)));
  const [lowBalance, setLowBalance] = useState(String(data.settings.lowBalance));
  const [highFactor, setHighFactor] = useState(String(data.settings.highExpenseFactor));
  const [fundAccount, setFundAccount] = useState(data.settings.setAsideFundAccount);

  useEffect(() => {
    setFamilyName(data.settings.familyName);
    setYearStartMonth(String(data.settings.yearStartMonth));
    setWarnPercent(String(Math.round(data.settings.warnThreshold * 100)));
    setLowBalance(String(data.settings.lowBalance));
    setHighFactor(String(data.settings.highExpenseFactor));
    setFundAccount(data.settings.setAsideFundAccount);
  }, [data.settings]);

  // Share options
  const [newShareLabel, setNewShareLabel] = useState('');
  const [newSharePercent, setNewSharePercent] = useState('');

  // Google Drive dialogs
  const [confirmDriveSaveOpen, setConfirmDriveSaveOpen] = useState(false);
  const [confirmDriveRestoreOpen, setConfirmDriveRestoreOpen] = useState(false);
  const [existingDriveMeta, setExistingDriveMeta] = useState<string | null>(null);

  // First-time Access Code setup
  const [setupOwnerName, setSetupOwnerName] = useState(data.members[0]?.name || 'Owner');
  const [setupOwnerCode, setSetupOwnerCode] = useState(() => generateAccessCode(6));
  const [setupOwnerConfirm, setSetupOwnerConfirm] = useState('');
  const [setupCoEnabled, setSetupCoEnabled] = useState(false);
  const [setupCoName, setSetupCoName] = useState(data.members[1]?.name || '');
  const [setupCoCode, setSetupCoCode] = useState(() => generateAccessCode(6));
  const [setupError, setSetupError] = useState('');
  const [setupBusy, setSetupBusy] = useState(false);

  // Add Member Access + One-Time Invite
  const [selectedMemberPick, setSelectedMemberPick] = useState<string>(
    data.members[1]?.name || data.members[0]?.name || '__custom__'
  );
  const [newAccessName, setNewAccessName] = useState<string>(data.members[1]?.name || '');
  const [newAccessRole, setNewAccessRole] = useState<AccessRole>('manager');
  const [newAccessCode, setNewAccessCode] = useState<string>(() => generateAccessCode(6));
  const [showNewCode, setShowNewCode] = useState(true);
  const [accessFormError, setAccessFormError] = useState('');
  const [accessSubmitting, setAccessSubmitting] = useState(false);
  const [latestInvite, setLatestInvite] = useState<GeneratedInviteCard | null>(null);
  const [copiedKey, setCopiedKey] = useState<'code' | 'link' | 'both' | null>(null);

  const [changingCodeForId, setChangingCodeForId] = useState<string | null>(null);
  const [replacementCode, setReplacementCode] = useState('');
  const [codeUpdateError, setCodeUpdateError] = useState('');
  const [userToRemove, setUserToRemove] = useState<{ id: string; name: string } | null>(null);

  // Banner images
  const bannerFileInputRef = useRef<HTMLInputElement>(null);
  const [isUploadingBanners, setIsUploadingBanners] = useState(false);
  const [bannerStatus, setBannerStatus] = useState<{ text: string; tone: 'success' | 'danger' } | null>(null);
  const [confirmResetBannersOpen, setConfirmResetBannersOpen] = useState(false);
  const activePeriod = getTimePeriod();

  // Local backup
  const [pasteJSON, setPasteJSON] = useState('');
  const [importError, setImportError] = useState('');
  const [csvImportStatus, setCsvImportStatus] = useState('');
  const [confirmSampleOpen, setConfirmSampleOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const jsonFileInputRef = useRef<HTMLInputElement>(null);
  const csvFileInputRef = useRef<HTMLInputElement>(null);

  const activeMembersCount = data.members.filter((m) => m.status === 'Active').length;
  const coManagersCount = accessConfig.users.filter((u) => u.role === 'manager').length;

  const copyText = async (text: string, key: 'code' | 'link' | 'both') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showToast(key === 'code' ? 'Access code copied' : key === 'link' ? 'One-time link copied' : 'Code & link copied', 'success');
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      showToast('Could not copy automatically — please select and copy', 'danger');
    }
  };

  const shareInviteMessage = async (inv: GeneratedInviteCard) => {
    const text =
      `Family Expense Manager Invite for ${inv.name} (${getRoleLabel(inv.role)})\n` +
      (inv.code ? `Access Code: ${inv.code}\n` : '') +
      `One-Time Join Link: ${inv.shareUrl}\n` +
      `(This link works one time only.)`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Family Expense Manager Invite',
          text,
          url: inv.shareUrl,
        });
        return;
      } catch {
        // User cancelled or share unsupported — fall back to copy
      }
    }
    await copyText(text, 'both');
  };

  // Drive button handlers with mandatory confirmation before overwriting/restoring
  const handleDriveSaveClick = async () => {
    const meta = await checkDriveBackup();
    if (meta?.exists) {
      setExistingDriveMeta(formatSavedTime(meta.modifiedTime));
      setConfirmDriveSaveOpen(true);
    } else {
      await saveToDriveNow();
    }
  };

  const handleDriveRestoreClick = async () => {
    const meta = await checkDriveBackup();
    if (meta && !meta.exists) {
      showToast('No backup found in Google Drive yet.', 'danger');
      return;
    }
    setExistingDriveMeta(meta?.modifiedTime ? formatSavedTime(meta.modifiedTime) : null);
    setConfirmDriveRestoreOpen(true);
  };

  const handleFirstTimeSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSetupError('');
    if (!setupOwnerName.trim()) {
      setSetupError('Please enter your name.');
      return;
    }
    if (setupOwnerConfirm.trim() && setupOwnerCode.trim() !== setupOwnerConfirm.trim()) {
      setSetupError('Access codes do not match.');
      return;
    }
    if (setupCoEnabled) {
      if (!setupCoName.trim()) {
        setSetupError('Please enter the co-manager name.');
        return;
      }
      if (!setupCoCode.trim()) {
        setSetupError('Please enter an access code for the co-manager.');
        return;
      }
    }
    setSetupBusy(true);
    const res = await completeFirstTimeSetup({
      ownerName: setupOwnerName.trim(),
      ownerMemberName: setupOwnerName.trim(),
      ownerCode: setupOwnerCode.trim(),
      coManager: setupCoEnabled
        ? { name: setupCoName.trim(), memberName: setupCoName.trim(), code: setupCoCode.trim() }
        : undefined,
    });
    setSetupBusy(false);
    if (!res.ok) {
      setSetupError(res.error || 'Could not enable access code lock.');
      return;
    }
    showToast('Access code enabled — signed in on this device!', 'success');
  };

  const handleMemberPickChange = (val: string) => {
    setSelectedMemberPick(val);
    setAccessFormError('');
    setNewAccessName(val === '__custom__' ? '' : val);
  };

  const handleAddAccessMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccessFormError('');
    if (!canManage) return;
    const displayName = newAccessName.trim();
    if (!displayName) {
      setAccessFormError('Please enter a name for the family member.');
      return;
    }
    const chosenCode = newAccessCode.trim() || generateAccessCode(6);
    const memberName = selectedMemberPick === '__custom__' ? displayName : selectedMemberPick;
    setAccessSubmitting(true);
    const res = await addAccessMember({
      name: displayName,
      memberName,
      role: newAccessRole,
      code: chosenCode,
    });
    setAccessSubmitting(false);
    if (!res.ok) {
      setAccessFormError(res.error || 'Could not add member access.');
      return;
    }
    if (res.inviteUrl) {
      setLatestInvite({
        name: displayName,
        role: newAccessRole,
        code: chosenCode,
        shareUrl: res.inviteUrl,
      });
    }
    setNewAccessCode(generateAccessCode(6));
    setNewAccessName('');
    setSelectedMemberPick('__custom__');
    showToast(`${displayName} added with one-time invite link`, 'success');
  };

  const handleNewInviteLink = async (userId: string) => {
    const res = await createInviteForUser(userId);
    if (!res.ok || !res.shareUrl) {
      showToast(res.error || 'Could not generate invite link.', 'danger');
      return;
    }
    setLatestInvite({
      name: res.userName || 'Member',
      role: res.role || 'manager',
      shareUrl: res.shareUrl,
    });
    showToast('New one-time invite link generated', 'success');
  };

  const handleSaveReplacementCode = async (userId: string) => {
    setCodeUpdateError('');
    const res = await updateAccessMemberCode(userId, replacementCode);
    if (!res.ok) {
      setCodeUpdateError(res.error || 'Could not update code.');
      return;
    }
    setChangingCodeForId(null);
    setReplacementCode('');
    showToast('Access code updated', 'success');
  };

  const handleToggleUserRole = (userId: string, currentRole: AccessRole) => {
    const nextRole: AccessRole = currentRole === 'manager' ? 'viewer' : 'manager';
    const res = updateAccessMemberRole(userId, nextRole);
    if (!res.ok) {
      showToast(res.error || 'Could not change role.', 'danger');
      return;
    }
    showToast(`Role updated to ${getRoleLabel(nextRole)}`, 'success');
  };

  const handleBannerFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsUploadingBanners(true);
    setBannerStatus(null);
    const res = await uploadBanners(files);
    setIsUploadingBanners(false);
    e.target.value = '';
    if (res.errors.length > 0 && res.added === 0) {
      setBannerStatus({ text: res.errors[0], tone: 'danger' });
      showToast('Could not upload image(s)', 'danger');
    } else if (res.errors.length > 0) {
      setBannerStatus({ text: `Added ${res.added} photo(s). Note: ${res.errors[0]}`, tone: 'danger' });
      showToast(`Added ${res.added} banner photo(s)`, 'success');
    } else {
      setBannerStatus({
        text: `Uploaded ${res.added} photo(s) and switched Dashboard banner to My Photos.`,
        tone: 'success',
      });
      showToast(`Uploaded ${res.added} banner photo(s)`, 'success');
    }
  };

  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    updateSettings({
      familyName: familyName.trim() || 'Our Family',
      yearStartMonth: Math.min(12, Math.max(1, Number(yearStartMonth) || 4)),
      warnThreshold: Math.min(100, Math.max(10, Number(warnPercent) || 80)) / 100,
      lowBalance: Math.max(0, Number(lowBalance) || 0),
      highExpenseFactor: Math.max(1, Number(highFactor) || 3),
      setAsideFundAccount: fundAccount.trim() || 'Ghanshyam Maharaj',
    });
    showToast('Settings saved', 'success');
  };

  const handleAddShareOption = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    const label = newShareLabel.trim();
    const pct = Number(newSharePercent);
    if (!label || !Number.isFinite(pct) || pct <= 0 || pct > 100) {
      showToast('Enter a valid share label and percent (1–100)', 'danger');
      return;
    }
    if (data.settings.shareOptions.some((o) => o.label.toLowerCase() === label.toLowerCase())) {
      showToast('A share option with this label already exists', 'danger');
      return;
    }
    updateSettings({ shareOptions: [...data.settings.shareOptions, { label, percent: pct }] as ShareOption[] });
    setNewShareLabel('');
    setNewSharePercent('');
    showToast('Share option added', 'success');
  };

  const handleExportJSON = () => {
    triggerDownload(
      `family-expense-manager-backup-${getTodayISO()}.json`,
      JSON.stringify(data, null, 2),
      'application/json'
    );
    showToast('JSON backup downloaded', 'success');
  };

  const handleExportCSV = () => {
    triggerDownload(
      `family-expense-entries-${getTodayISO()}.csv`,
      exportEntriesToCSV(data.entries),
      'text/csv;charset=utf-8;'
    );
    showToast(`Exported ${data.entries.length} entries to CSV`, 'success');
  };

  const handleJSONFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importBackupJSON(String(reader.result || ''));
      if (!res.ok) setImportError(res.error || 'Invalid JSON backup file.');
      else {
        setImportError('');
        setPasteJSON('');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCSVFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = parseEntriesFromCSV(String(reader.result || ''), data);
      if (!res.ok) setCsvImportStatus(`CSV validation failed: ${res.error}`);
      else {
        importCSVEntries(res.entries, 'append');
        setCsvImportStatus(`Imported ${res.entries.length} validated entries.`);
        showToast(`Imported ${res.entries.length} entries from CSV`, 'success');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const inputCls =
    'w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#E2E8F0] focus:border-[#0284C7] focus:outline-none disabled:opacity-60';

  const recentInvites = (accessConfig.invites || []).slice(0, 6);

  return (
    <div className="space-y-5">
      <ScreenHeader
        variant="more"
        title="Settings & Backup"
        subtitle="Google Drive, family access, banner photos & preferences"
        summaryLabel="Family workbook"
        summaryValue={data.settings.familyName}
        compactValue={data.settings.familyName}
        summaryCaption={`${data.entries.length} entries · ${activeMembersCount} active members · ${coManagersCount} co-manager${coManagersCount === 1 ? '' : 's'}`}
      />

      <div className="px-4 sm:px-6 lg:px-0 space-y-5 max-w-5xl">
        {/* View-only notice */}
        {!canManage && (
          <div className="card-surface p-4 bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-amber-900 dark:text-amber-200 font-medium">
              You have <strong>View Only</strong> access. Switch to an Owner or Co-Manager code to
              edit settings.
            </p>
            <button
              type="button"
              onClick={lockApp}
              className="min-h-[40px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold pressable inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Lock className="h-3.5 w-3.5" />
              Switch Member
            </button>
          </div>
        )}

        {/* 0. Install as Web App (PWA) */}
        <PWAInstallButton variant="card" />

        {/* 1. Google Drive Automatic Backup & Restore */}
        <section className="card-surface p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="h-10 w-10 rounded-xl bg-[#F0F9FF] dark:bg-sky-950/60 text-[#0284C7] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
                <Cloud className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-heading text-base font-bold text-[#0F172A] dark:text-[#E2E8F0]">
                  Google Drive Auto-Backup
                </h2>
                <p className="text-sm text-[#64748B] dark:text-slate-400 mt-0.5">
                  Automatically save a structured JSON backup and Excel-ready CSV file into a
                  dedicated <strong>Family Expense Manager - Backups</strong> folder in your Google
                  Drive.
                </p>
              </div>
            </div>

            {!driveConnected ? (
              <GoogleSignInButton
                onClick={() => void connectGoogleDrive()}
                disabled={driveBusy}
                label={driveBusy ? 'Connecting…' : 'Sign in with Google'}
              />
            ) : (
              <button
                type="button"
                onClick={() => void disconnectGoogleDrive()}
                className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#64748B] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 pressable inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                Disconnect
              </button>
            )}
          </div>

          {driveError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs font-semibold text-[#DC2626] dark:text-red-300 flex items-center justify-between gap-2"
            >
              <span>{driveError}</span>
              {!driveConnected && (
                <button
                  type="button"
                  onClick={() => void connectGoogleDrive()}
                  className="underline whitespace-nowrap shrink-0"
                >
                  Reconnect
                </button>
              )}
            </div>
          )}

          {driveConnected && (
            <div className="space-y-4 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[#FCFDFF] dark:bg-[#0B1220] border border-[#DBEAFE] dark:border-slate-800 px-4 py-3">
                <div className="text-sm min-w-0">
                  <div className="font-semibold text-[#0F172A] dark:text-[#E2E8F0] truncate">
                    Connected: {driveUser?.email || driveUser?.displayName || 'Google Account'}
                  </div>
                  <div className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                    Last saved: {formatSavedTime(drivePrefs.lastSavedAt)}
                    {drivePrefs.lastEntryCount > 0 && ` · ${drivePrefs.lastEntryCount} entries`}
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#0C4A6E] dark:text-[#38BDF8] cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={drivePrefs.autoSave}
                    onChange={(e) => setDriveAutoSave(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#0284C7]"
                  />
                  Auto-Save on every change
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={driveBusy}
                  onClick={() => void handleDriveSaveClick()}
                  className="min-h-[42px] px-4 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-60 text-white text-sm font-semibold pressable inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <CloudUpload className="h-4 w-4" />
                  {driveBusy ? 'Syncing…' : 'Save to Drive Now'}
                </button>

                {canManage && (
                  <button
                    type="button"
                    disabled={driveBusy}
                    onClick={() => void handleDriveRestoreClick()}
                    className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] hover:bg-[#F0F9FF] dark:hover:bg-slate-800 text-[#0F172A] dark:text-[#E2E8F0] text-sm font-semibold pressable inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-60"
                  >
                    <Download className="h-4 w-4 text-[#0284C7]" />
                    Restore from Drive
                  </button>
                )}

                {drivePrefs.folderUrl && (
                  <a
                    href={drivePrefs.folderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] hover:bg-[#F0F9FF] dark:hover:bg-slate-800 text-[#0284C7] dark:text-[#38BDF8] text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Open Folder
                  </a>
                )}
              </div>
            </div>
          )}
        </section>

        {/* 2. Family Access Codes & One-Time Shareable Invite Links */}
        <section className="card-surface p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="h-10 w-10 rounded-xl bg-[#F0F9FF] dark:bg-sky-950/60 text-[#0284C7] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-heading text-base font-bold text-[#0F172A] dark:text-[#E2E8F0]">
                  Family Access & One-Time Invite Links
                </h2>
                <p className="text-sm text-[#64748B] dark:text-slate-400 mt-0.5">
                  Auto-generate an access code and a one-time link to invite another family member
                  as a Co-Manager (Full Access) or View Only.
                </p>
              </div>
            </div>

            {accessConfig.setupDone && (
              <button
                type="button"
                onClick={lockApp}
                className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-[#0C4A6E] dark:text-[#38BDF8] text-xs font-semibold hover:bg-[#F0F9FF] dark:hover:bg-slate-800 pressable inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Lock className="h-3.5 w-3.5" />
                Lock / Switch Member
              </button>
            )}
          </div>

          {!accessConfig.setupDone ? (
            <form onSubmit={handleFirstTimeSetup} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="s-owner-name" className="block text-xs font-semibold text-[#64748B] mb-1">
                    Your Name (Owner)
                  </label>
                  <input
                    id="s-owner-name"
                    type="text"
                    value={setupOwnerName}
                    onChange={(e) => setSetupOwnerName(e.target.value)}
                    placeholder="e.g. Darshan"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="s-owner-code" className="block text-xs font-semibold text-[#64748B] mb-1">
                    Owner Access Code
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      id="s-owner-code"
                      type={showNewCode ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={setupOwnerCode}
                      onChange={(e) => {
                        setSetupOwnerCode(e.target.value);
                        setSetupOwnerConfirm(e.target.value);
                      }}
                      className={`${inputCls} font-mono tracking-wider`}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const c = generateAccessCode(6);
                        setSetupOwnerCode(c);
                        setSetupOwnerConfirm(c);
                      }}
                      title="Generate new code"
                      aria-label="Generate new owner code"
                      className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-[#F0F9FF] dark:hover:bg-slate-800 flex items-center justify-center text-[#0284C7] shrink-0"
                    >
                      <RefreshCw className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="s-owner-confirm" className="block text-xs font-semibold text-[#64748B] mb-1">
                    Confirm Code
                  </label>
                  <input
                    id="s-owner-confirm"
                    type={showNewCode ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={setupOwnerConfirm}
                    onChange={(e) => setSetupOwnerConfirm(e.target.value)}
                    placeholder="Same code"
                    className={`${inputCls} font-mono tracking-wider`}
                  />
                </div>
              </div>

              <div className="space-y-3">
                <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F172A] dark:text-[#E2E8F0] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={setupCoEnabled}
                    onChange={(e) => setSetupCoEnabled(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#0284C7]"
                  />
                  Also add a Co-Manager (Full Access) right now
                </label>
                {setupCoEnabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
                    <input
                      type="text"
                      value={setupCoName}
                      onChange={(e) => setSetupCoName(e.target.value)}
                      placeholder="Co-Manager name"
                      className={inputCls}
                    />
                    <div className="flex gap-1.5">
                      <input
                        type={showNewCode ? 'text' : 'password'}
                        value={setupCoCode}
                        onChange={(e) => setSetupCoCode(e.target.value)}
                        className={`${inputCls} font-mono tracking-wider`}
                      />
                      <button
                        type="button"
                        onClick={() => setSetupCoCode(generateAccessCode(6))}
                        title="Generate new code"
                        aria-label="Generate new co-manager code"
                        className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-[#F0F9FF] flex items-center justify-center text-[#0284C7] shrink-0"
                      >
                        <RefreshCw className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {setupError && <p className="text-xs font-semibold text-[#DC2626]">{setupError}</p>}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={setupBusy}
                  className="min-h-[44px] px-5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold pressable inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-60"
                >
                  <KeyRound className="h-4 w-4" />
                  {setupBusy ? 'Enabling…' : 'Enable Access Lock'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewCode((v) => !v)}
                  className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
                >
                  {showNewCode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  {showNewCode ? 'Hide codes' : 'Show codes'}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-5">
              {/* Newly Generated Share Invite Card */}
              {latestInvite && (
                <div className="rounded-xl border border-[#DBEAFE] dark:border-blue-700 bg-[#FCFDFF] dark:bg-sky-950/35 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[#0C4A6E] dark:text-white">
                        One-Time Invite Ready for {latestInvite.name}
                      </div>
                      <p className="text-xs text-[#64748B] dark:text-slate-300 mt-0.5">
                        {getRoleLabel(latestInvite.role)} · Link stops working after 1 use.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLatestInvite(null)}
                      className="text-xs font-semibold text-[#64748B] hover:text-[#0F172A] dark:hover:text-white"
                    >
                      Close
                    </button>
                  </div>

                  {latestInvite.code && (
                    <div className="flex items-center justify-between gap-2 rounded-lg bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 px-3 py-2">
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-[#64748B]">Access Code</div>
                        <div className="font-mono text-base font-bold tracking-widest text-[#0C4A6E] dark:text-[#38BDF8]">
                          {latestInvite.code}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void copyText(latestInvite.code!, 'code')}
                        className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0F172A] dark:text-white hover:bg-[#F0F9FF] dark:hover:bg-slate-800 inline-flex items-center gap-1.5 shrink-0"
                      >
                        {copiedKey === 'code' ? <Check className="h-3.5 w-3.5 text-[#16A34A]" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedKey === 'code' ? 'Copied' : 'Copy Code'}
                      </button>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 rounded-lg bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 px-3 py-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-[#64748B]">One-Time Join Link</div>
                      <div className="text-xs font-mono text-[#0F172A] dark:text-slate-200 truncate">
                        {latestInvite.shareUrl}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyText(latestInvite.shareUrl, 'link')}
                      className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0F172A] dark:text-white hover:bg-[#F0F9FF] dark:hover:bg-slate-800 inline-flex items-center gap-1.5 shrink-0"
                    >
                      {copiedKey === 'link' ? <Check className="h-3.5 w-3.5 text-[#16A34A]" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedKey === 'link' ? 'Copied' : 'Copy Link'}
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void shareInviteMessage(latestInvite)}
                      className="min-h-[40px] px-4 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold pressable inline-flex items-center gap-1.5"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      Share Code & Link
                    </button>
                  </div>
                </div>
              )}

              {/* Signed-in info */}
              {currentUser && (
                <div className="flex items-center gap-3 rounded-xl bg-[#FCFDFF] dark:bg-[#0B1220] border border-slate-200/80 dark:border-slate-800 px-4 py-2.5">
                  <MemberAvatar name={currentUser.memberName || currentUser.name} size="sm" />
                  <div className="text-sm min-w-0">
                    <span className="font-semibold text-[#0F172A] dark:text-[#E2E8F0]">
                      {currentUser.name}
                    </span>
                    <span className="text-[#64748B] dark:text-slate-400">
                      {' · '}
                      {getRoleLabel(currentUser.role)}
                    </span>
                  </div>
                </div>
              )}

              {/* Members list */}
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {accessConfig.users.map((user) => {
                  const isOwner = user.role === 'owner';
                  const isChangingCode = changingCodeForId === user.id;
                  return (
                    <div key={user.id} className="py-3 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <MemberAvatar name={user.memberName || user.name} size="md" />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#0F172A] dark:text-[#E2E8F0] truncate">
                              {user.name}
                              {currentUser?.id === user.id && (
                                <span className="ml-1.5 text-xs font-normal text-[#64748B]">(You)</span>
                              )}
                            </div>
                            <div className="text-xs text-[#64748B] dark:text-slate-400">
                              <span
                                className={
                                  user.role === 'viewer'
                                    ? 'font-medium'
                                    : 'font-semibold text-[#0284C7] dark:text-[#38BDF8]'
                                }
                              >
                                {getRoleLabel(user.role)}
                              </span>
                            </div>
                          </div>
                        </div>

                        {canManage && (
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleNewInviteLink(user.id)}
                              className="min-h-[38px] px-3 rounded-xl bg-[#F0F9FF] dark:bg-sky-500/15 text-[#0C4A6E] dark:text-[#38BDF8] text-xs font-semibold hover:bg-[#E0F2FE] pressable inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <Link2 className="h-3.5 w-3.5" />
                              New One-Time Link
                            </button>
                            {!isOwner && (
                              <button
                                type="button"
                                onClick={() => handleToggleUserRole(user.id, user.role)}
                                className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0F172A] dark:text-[#E2E8F0] hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                              >
                                {user.role === 'manager' ? 'Set View Only' : 'Make Co-Manager'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setChangingCodeForId(isChangingCode ? null : user.id);
                                setReplacementCode(generateAccessCode(6));
                                setCodeUpdateError('');
                              }}
                              className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0284C7] dark:text-[#38BDF8] hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              {isChangingCode ? 'Cancel' : 'Change Code'}
                            </button>
                            {!isOwner && (
                              <button
                                type="button"
                                onClick={() => setUserToRemove({ id: user.id, name: user.name })}
                                className="min-h-[38px] px-2.5 rounded-xl text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                              >
                                <UserMinus className="h-3.5 w-3.5" />
                                Remove
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {canManage && isChangingCode && (
                        <div className="sm:pl-12 flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={replacementCode}
                            onChange={(e) => {
                              setReplacementCode(e.target.value);
                              setCodeUpdateError('');
                            }}
                            className="min-h-[40px] w-44 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3 text-sm font-mono tracking-wider"
                          />
                          <button
                            type="button"
                            onClick={() => setReplacementCode(generateAccessCode(6))}
                            className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0284C7]"
                          >
                            Generate
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleSaveReplacementCode(user.id)}
                            className="min-h-[40px] px-4 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold"
                          >
                            Save Code
                          </button>
                          {codeUpdateError && (
                            <span className="text-xs font-semibold text-[#DC2626]">{codeUpdateError}</span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Add member with auto-generated code + one-time link */}
              {canManage && (
                <form
                  onSubmit={handleAddAccessMember}
                  className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3"
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A] dark:text-[#E2E8F0]">
                    <UserPlus className="h-4 w-4 text-[#0284C7]" />
                    <span>Invite another family member</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label htmlFor="acc-pick" className="block text-xs font-semibold text-[#64748B] mb-1">
                        Member
                      </label>
                      <select
                        id="acc-pick"
                        value={selectedMemberPick}
                        onChange={(e) => handleMemberPickChange(e.target.value)}
                        className={inputCls}
                      >
                        {data.members.map((m) => (
                          <option key={m.id} value={m.name}>
                            {m.name}
                          </option>
                        ))}
                        <option value="__custom__">Other / custom name</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="acc-name" className="block text-xs font-semibold text-[#64748B] mb-1">
                        Name
                      </label>
                      <input
                        id="acc-name"
                        type="text"
                        value={newAccessName}
                        onChange={(e) => {
                          setNewAccessName(e.target.value);
                          setAccessFormError('');
                        }}
                        placeholder="e.g. Spouse / Parent"
                        className={inputCls}
                      />
                    </div>

                    <div>
                      <label htmlFor="acc-role" className="block text-xs font-semibold text-[#64748B] mb-1">
                        Role
                      </label>
                      <select
                        id="acc-role"
                        value={newAccessRole}
                        onChange={(e) => setNewAccessRole(e.target.value as AccessRole)}
                        className={inputCls}
                      >
                        <option value="manager">Co-Manager · Full Access</option>
                        <option value="viewer">Member · View Only</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="acc-code" className="block text-xs font-semibold text-[#64748B] mb-1">
                        Auto-Generated Code
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          id="acc-code"
                          type="text"
                          value={newAccessCode}
                          onChange={(e) => {
                            setNewAccessCode(e.target.value);
                            setAccessFormError('');
                          }}
                          className={`${inputCls} font-mono tracking-wider`}
                        />
                        <button
                          type="button"
                          onClick={() => setNewAccessCode(generateAccessCode(6))}
                          title="Generate a new random code"
                          aria-label="Generate a new random code"
                          className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-[#F0F9FF] dark:hover:bg-slate-800 flex items-center justify-center text-[#0284C7] shrink-0"
                        >
                          <RefreshCw className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {accessFormError && (
                    <p className="text-xs font-semibold text-[#DC2626]">{accessFormError}</p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-[#64748B] dark:text-slate-400">
                      One-time links work once on this browser/device. Access codes are hashed with
                      SHA-256 locally.
                    </p>
                    <button
                      type="submit"
                      disabled={accessSubmitting}
                      className="min-h-[42px] px-5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold pressable inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
                    >
                      <Link2 className="h-4 w-4" />
                      {accessSubmitting ? 'Creating…' : 'Create Code & One-Time Link'}
                    </button>
                  </div>
                </form>
              )}

              {/* Recent Invites Status */}
              {recentInvites.length > 0 && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-semibold text-[#64748B]">Recent One-Time Links</div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {recentInvites.map((inv) => {
                      const statusText = inv.revoked
                        ? 'Revoked'
                        : inv.usedAt
                        ? 'Used'
                        : 'Active · One-time';
                      return (
                        <div key={inv.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                          <div className="min-w-0 truncate">
                            <span className="font-semibold text-[#0F172A] dark:text-[#E2E8F0]">
                              {inv.memberName}
                            </span>
                            <span className="text-[#64748B]"> · {statusText}</span>
                          </div>
                          {canManage && !inv.usedAt && !inv.revoked && (
                            <button
                              type="button"
                              onClick={() => revokeAccessInvite(inv.id)}
                              className="text-xs font-semibold text-[#DC2626] hover:underline shrink-0"
                            >
                              Revoke
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* 3. Dashboard Greeting Banner Photos */}
        <section className="card-surface p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="h-10 w-10 rounded-xl bg-[#F0F9FF] dark:bg-sky-950/60 text-[#0284C7] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
                <Images className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-heading text-base font-bold text-[#0F172A] dark:text-[#E2E8F0]">
                  Dashboard Banner Photos
                </h2>
                <p className="text-sm text-[#64748B] dark:text-slate-400 mt-0.5">
                  Use built-in Morning / Afternoon / Evening photos or upload multiple of your own.
                </p>
              </div>
            </div>
            {canManage && customBanners.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmResetBannersOpen(true)}
                className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#64748B] hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Default
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!canManage}
              onClick={() => updateBannerPrefs({ mode: 'default' })}
              className={`min-h-[40px] px-4 rounded-xl text-sm font-semibold border whitespace-nowrap ${
                bannerPrefs.mode === 'default'
                  ? 'bg-[#0284C7] border-[#0284C7] text-white'
                  : 'bg-white dark:bg-[#0B1220] border-slate-200 dark:border-slate-700 text-[#0F172A] dark:text-[#E2E8F0]'
              } disabled:opacity-60`}
            >
              Default (Time of Day)
            </button>
            <button
              type="button"
              disabled={!canManage || customBanners.length === 0}
              onClick={() => updateBannerPrefs({ mode: 'custom' })}
              className={`min-h-[40px] px-4 rounded-xl text-sm font-semibold border whitespace-nowrap ${
                bannerPrefs.mode === 'custom' && customBanners.length > 0
                  ? 'bg-[#0284C7] border-[#0284C7] text-white'
                  : 'bg-white dark:bg-[#0B1220] border-slate-200 dark:border-slate-700 text-[#0F172A] dark:text-[#E2E8F0]'
              } disabled:opacity-50`}
            >
              My Photos ({customBanners.length})
            </button>
            <button
              type="button"
              disabled={!canManage || isUploadingBanners || customBanners.length >= 15}
              onClick={() => bannerFileInputRef.current?.click()}
              className="min-h-[40px] px-4 rounded-xl border border-[#DBEAFE] dark:border-blue-700 bg-[#F0F9FF] dark:bg-sky-950/50 text-[#0C4A6E] dark:text-[#38BDF8] text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              {isUploadingBanners ? 'Uploading…' : 'Upload Multiple Photos'}
            </button>
            <input
              ref={bannerFileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              className="hidden"
              onChange={handleBannerFilesSelected}
            />
          </div>

          {bannerStatus && (
            <p
              className={`text-xs font-semibold ${
                bannerStatus.tone === 'danger' ? 'text-[#DC2626]' : 'text-[#16A34A]'
              }`}
            >
              {bannerStatus.text}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {DEFAULT_PREVIEW_PERIODS.map(({ key, subtitle }) => {
              const img = DEFAULT_BANNER_IMAGES[key];
              const isNow = key === activePeriod || (key === 'evening' && activePeriod === 'night');
              return (
                <div
                  key={key}
                  className={`relative overflow-hidden rounded-xl border h-24 ${
                    bannerPrefs.mode === 'default' && isNow
                      ? 'border-[#0284C7] ring-2 ring-[#0284C7]/20'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <img
                    src={img.url}
                    alt={img.alt}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-right"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#082F49]/80 via-[#082F49]/20 to-transparent"
                  />
                  <div className="absolute inset-x-3 bottom-2 flex items-end justify-between gap-2 text-white">
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{img.label}</div>
                      <div className="text-[11px] text-sky-100/90">{subtitle}</div>
                    </div>
                    {isNow && <span className="text-[11px] font-semibold text-sky-200">Now</span>}
                  </div>
                </div>
              );
            })}
          </div>

          {customBanners.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              {customBanners.length > 1 && (
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <label className="inline-flex items-center gap-2 font-semibold text-[#0F172A] dark:text-[#E2E8F0] cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!canManage}
                      checked={bannerPrefs.selectedId === 'rotate'}
                      onChange={(e) =>
                        updateBannerPrefs({
                          mode: 'custom',
                          selectedId: e.target.checked ? 'rotate' : customBanners[0]?.id || 'rotate',
                        })
                      }
                      className="h-4 w-4 rounded accent-[#0284C7]"
                    />
                    Auto-rotate photos
                  </label>
                  {bannerPrefs.selectedId === 'rotate' && (
                    <select
                      aria-label="Rotation interval"
                      disabled={!canManage}
                      value={bannerPrefs.rotateSeconds}
                      onChange={(e) => updateBannerPrefs({ rotateSeconds: Number(e.target.value) || 12 })}
                      className="min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-2.5 text-xs font-semibold"
                    >
                      <option value={6}>Every 6 sec</option>
                      <option value={12}>Every 12 sec</option>
                      <option value={25}>Every 25 sec</option>
                      <option value={45}>Every 45 sec</option>
                    </select>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {customBanners.map((img) => {
                  const pinned = bannerPrefs.mode === 'custom' && bannerPrefs.selectedId === img.id;
                  return (
                    <div
                      key={img.id}
                      className={`relative overflow-hidden rounded-xl border h-24 ${
                        pinned ? 'border-[#0284C7] ring-2 ring-[#0284C7]/25' : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={!canManage}
                        onClick={() => updateBannerPrefs({ mode: 'custom', selectedId: img.id })}
                        className="block h-full w-full text-left"
                      >
                        {isSafeImageUrl(img.dataUrl) ? (
                          <img
                            src={img.dataUrl}
                            alt={img.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center bg-slate-100 text-slate-400">
                            <ImageIcon className="h-5 w-5" />
                          </div>
                        )}
                        <div className="absolute inset-x-2 bottom-1.5 flex items-center justify-between text-white text-[11px] font-semibold drop-shadow">
                          <span className="truncate">{img.name}</span>
                          {pinned && <CheckCircle2 className="h-3.5 w-3.5 text-sky-300 shrink-0" />}
                        </div>
                      </button>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => {
                            void removeBanner(img.id);
                            showToast('Photo removed', 'neutral');
                          }}
                          aria-label={`Delete ${img.name}`}
                          className="absolute top-1.5 right-1.5 h-7 w-7 rounded-full bg-slate-900/65 hover:bg-[#DC2626] text-white flex items-center justify-center"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* 4. Family Settings & Share Options */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="card-surface p-5 lg:col-span-7">
            <h2 className="font-heading text-base font-bold text-[#0F172A] dark:text-[#E2E8F0]">
              Family & Financial Settings
            </h2>
            <form onSubmit={handleSaveGeneral} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="set-fam" className="block text-xs font-semibold text-[#64748B] mb-1">
                    Family Name
                  </label>
                  <input
                    id="set-fam"
                    type="text"
                    disabled={!canManage}
                    value={familyName}
                    onChange={(e) => setFamilyName(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="set-fy" className="block text-xs font-semibold text-[#64748B] mb-1">
                    Financial Year Start Month
                  </label>
                  <select
                    id="set-fy"
                    disabled={!canManage}
                    value={yearStartMonth}
                    onChange={(e) => setYearStartMonth(e.target.value)}
                    className={inputCls}
                  >
                    {MONTH_NAMES.map((m, i) => (
                      <option key={m} value={i + 1}>
                        {i + 1} — {m}
                        {i + 1 === 4 ? ' (Default)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="set-warn" className="flex items-center gap-1 text-xs font-semibold text-[#64748B] mb-1">
                    <span>Budget Warning (%)</span>
                    <InfoTooltip label="About warning threshold" text="Shows an amber warning when spending reaches this percent of budget." />
                  </label>
                  <input
                    id="set-warn"
                    type="number"
                    min="10"
                    max="100"
                    disabled={!canManage}
                    value={warnPercent}
                    onChange={(e) => setWarnPercent(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label htmlFor="set-low" className="block text-xs font-semibold text-[#64748B] mb-1">
                    Low Balance Alert (₹)
                  </label>
                  <input
                    id="set-low"
                    type="number"
                    min="0"
                    step="50"
                    disabled={!canManage}
                    value={lowBalance}
                    onChange={(e) => setLowBalance(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label htmlFor="set-high" className="block text-xs font-semibold text-[#64748B] mb-1">
                    High Expense Multiplier (×)
                  </label>
                  <input
                    id="set-high"
                    type="number"
                    min="1"
                    step="0.5"
                    disabled={!canManage}
                    value={highFactor}
                    onChange={(e) => setHighFactor(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label htmlFor="set-fund" className="block text-xs font-semibold text-[#64748B] mb-1">
                    Set-Aside Fund Account
                  </label>
                  <input
                    id="set-fund"
                    type="text"
                    disabled={!canManage}
                    value={fundAccount}
                    onChange={(e) => setFundAccount(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>
              {canManage && (
                <button
                  type="submit"
                  className="min-h-[42px] px-5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold pressable inline-flex items-center gap-2"
                >
                  <Save className="h-4 w-4" />
                  Save Settings
                </button>
              )}
            </form>
          </section>

          <section className="card-surface p-5 space-y-4 lg:col-span-5">
            <h2 className="font-heading text-base font-bold text-[#0F172A] dark:text-[#E2E8F0]">
              Set-Aside Share Options
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.settings.shareOptions.map((opt) => (
                <div key={opt.label} className="py-2 flex items-center justify-between gap-2">
                  <div className="text-sm">
                    <span className="font-semibold text-[#0F172A] dark:text-[#E2E8F0]">{opt.label}</span>
                    <span className="ml-2 text-xs font-mono font-bold text-[#0284C7]">{opt.percent}%</span>
                  </div>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => {
                        updateSettings({
                          shareOptions: data.settings.shareOptions.filter((o) => o.label !== opt.label),
                        });
                        showToast('Share option removed', 'neutral');
                      }}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-[#DC2626] hover:bg-red-50"
                      aria-label={`Remove ${opt.label}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            {canManage && (
              <form onSubmit={handleAddShareOption} className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Label"
                    value={newShareLabel}
                    onChange={(e) => setNewShareLabel(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    max="100"
                    placeholder="%"
                    value={newSharePercent}
                    onChange={(e) => setNewSharePercent(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[40px] rounded-xl border border-[#0284C7] text-[#0284C7] hover:bg-[#F0F9FF] text-sm font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  Add Share Option
                </button>
              </form>
            )}
          </section>
        </div>

        {/* 5. Manual Export / Import */}
        <section className="card-surface p-5 space-y-4">
          <div>
            <h2 className="font-heading text-base font-bold text-[#0F172A] dark:text-[#E2E8F0]">
              Local Backup & Export
            </h2>
            <p className="text-sm text-[#64748B] dark:text-slate-400 mt-0.5">
              Download JSON or Excel-ready CSV files directly, or import a validated backup.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleExportJSON}
              className="min-h-[42px] px-4 rounded-xl bg-[#0C4A6E] hover:bg-[#0284C7] text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F0F9FF] text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap"
            >
              <FileSpreadsheet className="h-4 w-4 text-[#0284C7]" />
              Export CSV
            </button>
            {canManage && (
              <>
                <button
                  type="button"
                  onClick={() => jsonFileInputRef.current?.click()}
                  className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] hover:bg-[#F0F9FF] text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Upload className="h-4 w-4 text-[#0284C7]" />
                  Import JSON
                </button>
                <input
                  ref={jsonFileInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={handleJSONFileSelected}
                />
                <button
                  type="button"
                  onClick={() => csvFileInputRef.current?.click()}
                  className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] hover:bg-[#F0F9FF] text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Upload className="h-4 w-4 text-[#64748B]" />
                  Import CSV
                </button>
                <input
                  ref={csvFileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={handleCSVFileSelected}
                />
              </>
            )}
          </div>
          {csvImportStatus && (
            <p className={`text-xs font-semibold ${csvImportStatus.startsWith('CSV validation failed') ? 'text-[#DC2626]' : 'text-[#16A34A]'}`}>
              {csvImportStatus}
            </p>
          )}
          {canManage && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <textarea
                rows={3}
                placeholder='Paste JSON backup here...'
                value={pasteJSON}
                onChange={(e) => {
                  setPasteJSON(e.target.value);
                  setImportError('');
                }}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#FCFDFF] dark:bg-[#0B1220] px-3 py-2 text-xs font-mono focus:border-[#0284C7] focus:outline-none"
              />
              {importError && <p className="text-xs font-semibold text-[#DC2626]">{importError}</p>}
              <button
                type="button"
                onClick={() => {
                  if (!pasteJSON.trim()) {
                    setImportError('Paste a JSON backup first.');
                    return;
                  }
                  const res = importBackupJSON(pasteJSON);
                  if (!res.ok) setImportError(res.error || 'Invalid JSON.');
                  else {
                    setImportError('');
                    setPasteJSON('');
                  }
                }}
                className="min-h-[40px] px-4 rounded-xl border border-[#0284C7] text-[#0284C7] hover:bg-[#F0F9FF] text-sm font-semibold"
              >
                Validate & Import JSON
              </button>
            </div>
          )}
        </section>

        {/* 6. Sample Data, Reset & Tour */}
        <section className="card-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            {canManage && (
              <>
                <button
                  type="button"
                  onClick={() => (data.entries.length > 0 ? setConfirmSampleOpen(true) : loadSampleData())}
                  className="min-h-[42px] px-4 rounded-xl border border-[#DBEAFE] bg-[#F0F9FF] text-[#0C4A6E] hover:bg-[#E0F2FE] text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Database className="h-4 w-4 text-[#0284C7]" />
                  Load Sample Data
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearOpen(true)}
                  className="min-h-[42px] px-4 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Trash2 className="h-4 w-4" />
                  Clear All Data
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#64748B]">
              {isDark ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
              {isDark ? 'Dark' : 'Light'}
            </span>
            <button
              type="button"
              onClick={openTour}
              className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0C4A6E] dark:text-[#38BDF8] hover:bg-[#F0F9FF] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Compass className="h-3.5 w-3.5" />
              Replay tour
            </button>
          </div>
        </section>
      </div>

      {/* Confirmation Dialogs */}
      <ConfirmDialog
        open={confirmDriveSaveOpen}
        title="Update Google Drive backup?"
        description={`A backup already exists in Google Drive${existingDriveMeta ? ` (last saved ${existingDriveMeta})` : ''}. Saving now will update family-expense-backup.json and family-expense-entries.csv with your current ${data.entries.length} entries.`}
        confirmLabel="Update Drive Backup"
        tone="primary"
        onConfirm={() => {
          setConfirmDriveSaveOpen(false);
          void saveToDriveNow();
        }}
        onCancel={() => setConfirmDriveSaveOpen(false)}
      />

      <ConfirmDialog
        open={confirmDriveRestoreOpen}
        title="Restore data from Google Drive?"
        description={`This will replace your current local entries and settings with the backup saved in Google Drive${existingDriveMeta ? ` (${existingDriveMeta})` : ''}.`}
        confirmLabel="Restore Backup"
        tone="danger"
        onConfirm={() => {
          setConfirmDriveRestoreOpen(false);
          void restoreFromDrive();
        }}
        onCancel={() => setConfirmDriveRestoreOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(userToRemove)}
        title={`Remove access for ${userToRemove?.name || ''}?`}
        description="Their access code and any active one-time invite links will stop working immediately. Past entries remain intact."
        confirmLabel="Remove Access"
        tone="danger"
        onConfirm={() => {
          if (userToRemove) {
            const res = removeAccessMember(userToRemove.id);
            if (!res.ok) showToast(res.error || 'Could not remove access.', 'danger');
            else showToast(`Removed access for ${userToRemove.name}`, 'neutral');
          }
          setUserToRemove(null);
        }}
        onCancel={() => setUserToRemove(null)}
      />

      <ConfirmDialog
        open={confirmResetBannersOpen}
        title="Reset banner photos to default?"
        description="This removes uploaded custom banner photos and restores the built-in Morning, Afternoon, and Evening photos."
        confirmLabel="Reset to Default"
        tone="primary"
        onConfirm={async () => {
          await resetBannersToDefault();
          setConfirmResetBannersOpen(false);
          setBannerStatus({ text: 'Switched back to built-in time-of-day photos.', tone: 'success' });
          showToast('Banner photos reset to default', 'neutral');
        }}
        onCancel={() => setConfirmResetBannersOpen(false)}
      />

      <ConfirmDialog
        open={confirmSampleOpen}
        title="Load sample data?"
        description="This replaces your current entries, budgets, and opening balances with the November 2026 sample dataset."
        confirmLabel="Load sample data"
        tone="primary"
        onConfirm={() => {
          loadSampleData();
          setConfirmSampleOpen(false);
        }}
        onCancel={() => setConfirmSampleOpen(false)}
      />

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear all family data?"
        description="This will erase all local entries, budgets, and custom balances and restore defaults."
        confirmLabel="Clear everything"
        tone="danger"
        requireDoubleConfirm
        doubleConfirmPrompt="Final check: make sure you saved a backup to Google Drive or downloaded JSON. Tap again to clear local data."
        onConfirm={() => {
          clearAllData();
          setConfirmClearOpen(false);
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
