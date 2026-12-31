import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  Account,
  AppData,
  Budget,
  Category,
  DashboardFilter,
  Entry,
  Member,
  ScreenId,
  Settings,
} from '../types';
import {
  computeSetAsideAmount,
  getAccountUsageCount,
  getAvailableFinancialYears,
  getCategoryUsageCount,
  getFinancialYearLabel,
  getFinancialYearStart,
  getNextEntryId,
} from '../calc/calc';
import { getTodayISO, round2 } from '../calc/format';
import { getDefaultCategoryIcon } from '../data/icons';
import { createEmptySeedData, createSampleData } from '../data/seed';
import { repository, validateBackupJSON } from './storage';
import {
  AccessConfig,
  AccessRole,
  AccessUser,
  canManageAll,
  consumeInviteTokenFromUrl,
  createAccessInvite,
  createAccessUser,
  findInviteByToken,
  hashAccessCode,
  loadAccessConfig,
  saveAccessConfig,
  validateCodeFormat,
  verifyUserAccessCode,
  generateSalt,
} from './accessStore';
import {
  backupAppDataToDrive,
  checkExistingDriveBackup,
  DriveAuthExpiredError,
  DrivePrefs,
  getCachedDriveToken,
  initDriveAuth,
  loadDrivePrefs,
  restoreAppDataFromDrive,
  saveDrivePrefs,
  signInWithGoogleDrive,
  signOutGoogleDrive,
} from './googleDrive';
import {
  BannerImage,
  BannerPrefs,
  clearCustomBanners,
  deleteCustomBanner,
  loadBannerPrefs,
  loadCustomBanners,
  saveBannerPrefs,
  uploadBannerFiles,
} from './mediaStore';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'neutral' | 'success' | 'danger';
}

interface AppStoreValue {
  data: AppData;
  isLoading: boolean;
  screen: ScreenId;
  setScreen: (screen: ScreenId) => void;
  filter: DashboardFilter;
  setFilter: React.Dispatch<React.SetStateAction<DashboardFilter>>;
  availableFYs: string[];

  // Access code login & Co-Manager permissions (one-time device login)
  accessConfig: AccessConfig;
  currentUser: AccessUser | null;
  isUnlocked: boolean;
  canManage: boolean;
  completeFirstTimeSetup: (params: {
    ownerName: string;
    ownerMemberName: string;
    ownerCode: string;
    coManager?: { name: string; memberName: string; code: string };
  }) => Promise<{ ok: boolean; error?: string }>;
  unlockWithCode: (
    rawCode: string,
    preferredUserId?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  lockApp: () => void;
  addAccessMember: (params: {
    name: string;
    memberName: string;
    role: AccessRole;
    code: string;
  }) => Promise<{ ok: boolean; error?: string; inviteUrl?: string; user?: AccessUser }>;
  createInviteForUser: (
    userId: string
  ) => Promise<{ ok: boolean; error?: string; shareUrl?: string; userName?: string; role?: AccessRole }>;
  revokeAccessInvite: (inviteId: string) => void;
  inviteNotice: { text: string; tone: 'success' | 'danger' } | null;
  dismissInviteNotice: () => void;
  updateAccessMemberCode: (
    userId: string,
    newCode: string
  ) => Promise<{ ok: boolean; error?: string }>;
  updateAccessMemberRole: (userId: string, role: AccessRole) => { ok: boolean; error?: string };
  removeAccessMember: (userId: string) => { ok: boolean; error?: string };

  // Google Drive auto-backup & restore (in-memory token only)
  driveUser: FirebaseUser | null;
  driveConnected: boolean;
  drivePrefs: DrivePrefs;
  driveBusy: boolean;
  driveError: string | null;
  connectGoogleDrive: () => Promise<{ ok: boolean; error?: string }>;
  disconnectGoogleDrive: () => Promise<void>;
  setDriveAutoSave: (enabled: boolean) => void;
  saveToDriveNow: () => Promise<{ ok: boolean; error?: string }>;
  checkDriveBackup: () => Promise<{ exists: boolean; modifiedTime: string | null; folderUrl: string | null } | null>;
  restoreFromDrive: () => Promise<{ ok: boolean; error?: string; savedAt?: string | null }>;

  // Dashboard greeting banner images (default time-of-day + multiple custom uploads)
  bannerPrefs: BannerPrefs;
  customBanners: BannerImage[];
  updateBannerPrefs: (patch: Partial<BannerPrefs>) => void;
  uploadBanners: (files: FileList | File[]) => Promise<{ added: number; errors: string[] }>;
  removeBanner: (id: string) => Promise<void>;
  resetBannersToDefault: () => Promise<void>;

  // Add / Edit Entry Sheet control
  isEntrySheetOpen: boolean;
  editingEntry: Entry | null;
  entrySheetInitialDate: string | null;
  openAddEntry: (prefillDate?: string) => void;
  openEditEntry: (entry: Entry) => void;
  closeEntrySheet: () => void;

  // Toast feedback
  toast: ToastMessage | null;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;

  // UI-only navigation, tour, and theme state
  isMoreOpen: boolean;
  setIsMoreOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isTourOpen: boolean;
  openTour: () => void;
  closeTour: () => void;
  isDark: boolean;

  // Entry mutations
  saveEntry: (entry: Omit<Entry, 'id' | 'setAsideAmount'> & { id?: string }) => Entry;
  deleteEntry: (id: string) => void;
  importCSVEntries: (entries: Entry[], mode: 'append' | 'replace') => void;

  // Member mutations
  addMember: (name: string, relation: string) => { ok: boolean; error?: string };
  updateMember: (id: string, updates: Partial<Member>) => { ok: boolean; error?: string };

  // Account mutations
  addAccount: (account: Omit<Account, 'id'>) => { ok: boolean; error?: string };
  updateAccount: (id: string, updates: Partial<Account>) => { ok: boolean; error?: string };
  deleteAccount: (id: string) => { ok: boolean; error?: string };

  // Category mutations
  addCategory: (type: 'Income' | 'Expense', name: string, icon?: string) => { ok: boolean; error?: string };
  updateCategory: (id: string, updates: Partial<Category>) => { ok: boolean; error?: string };
  deleteCategory: (id: string) => { ok: boolean; error?: string };

  // Budget mutations
  upsertBudget: (budget: Omit<Budget, 'id'> & { id?: string }) => void;
  deleteBudget: (id: string) => void;

  // Settings & Data management
  updateSettings: (updates: Partial<Settings>) => void;
  loadSampleData: () => void;
  clearAllData: () => void;
  importBackupJSON: (jsonText: string) => { ok: boolean; error?: string };
}

const AppStoreContext = createContext<AppStoreValue | null>(null);
const TOUR_SEEN_KEY = 'fem_welcome_tour_seen_v1';

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(() => createEmptySeedData());
  const [isLoading, setIsLoading] = useState(true);
  const [screen, setScreen] = useState<ScreenId>('dashboard');
  const [accessConfig, setAccessConfig] = useState<AccessConfig>(() => loadAccessConfig());
  const [inviteNotice, setInviteNotice] = useState<{ text: string; tone: 'success' | 'danger' } | null>(null);
  const [driveUser, setDriveUser] = useState<FirebaseUser | null>(null);
  const [driveConnected, setDriveConnected] = useState(false);
  const [drivePrefs, setDrivePrefs] = useState<DrivePrefs>(() => loadDrivePrefs());
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [bannerPrefs, setBannerPrefs] = useState<BannerPrefs>(() => loadBannerPrefs());
  const [customBanners, setCustomBanners] = useState<BannerImage[]>([]);
  const dataInitializedRef = useRef(false);
  const autoSaveTimerRef = useRef<number | null>(null);

  const [filter, setFilter] = useState<DashboardFilter>(() => {
    const today = getTodayISO();
    const fy = getFinancialYearLabel(getFinancialYearStart(today, 4), 4);
    return {
      fy,
      month: 'All',
      member: 'All',
      account: 'All',
      category: 'All',
    };
  });

  const [isEntrySheetOpen, setIsEntrySheetOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<Entry | null>(null);
  const [entrySheetInitialDate, setEntrySheetInitialDate] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [isTourOpen, setIsTourOpen] = useState(false);
  const isDark = false;

  // Fixed Warm White + Sky Blue light theme regardless of system dark mode
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('dark');
    }
  }, []);

  const openTour = useCallback(() => {
    setIsMoreOpen(false);
    setIsTourOpen(true);
  }, []);

  const closeTour = useCallback(() => {
    setIsTourOpen(false);
    try {
      localStorage.setItem(TOUR_SEEN_KEY, '1');
    } catch {
      // ignore storage errors
    }
  }, []);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'neutral') => {
    const id = Date.now();
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 2800);
  }, []);

  // Load persisted data from IndexedDB/localStorage on mount
  useEffect(() => {
    let active = true;
    repository.load().then((loaded) => {
      if (!active) return;
      if (loaded) {
        const validated = validateBackupJSON(loaded);
        if (validated.ok) {
          const needsBackfill = loaded.categories?.some((c) => !c.icon || !c.icon.trim());
          if (needsBackfill) {
            repository.save(validated.data);
          }
          setData(validated.data);
          const sm = validated.data.settings.yearStartMonth;
          const latestDate =
            validated.data.entries.length > 0
              ? validated.data.entries.reduce(
                  (max, e) => (e.date > max ? e.date : max),
                  validated.data.entries[0].date
                )
              : getTodayISO();
          const defaultFY = getFinancialYearLabel(getFinancialYearStart(latestDate, sm), sm);
          setFilter((prev) => ({ ...prev, fy: defaultFY }));
        }
      } else {
        const seed = createEmptySeedData();
        setData(seed);
        repository.save(seed);
      }
      setIsLoading(false);
      dataInitializedRef.current = true;
      try {
        if (!localStorage.getItem(TOUR_SEEN_KEY)) {
          setIsTourOpen(true);
        }
      } catch {
        // ignore storage errors
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Load uploaded custom banner images from IndexedDB on mount
  useEffect(() => {
    let active = true;
    const refresh = () => {
      loadCustomBanners().then((list) => {
        if (active) setCustomBanners(list);
      });
      setBannerPrefs(loadBannerPrefs());
    };
    refresh();
    window.addEventListener('fem:banner-updated', refresh);
    return () => {
      active = false;
      window.removeEventListener('fem:banner-updated', refresh);
    };
  }, []);

  // Listen to Firebase Auth state for Google Drive (token kept strictly in memory)
  useEffect(() => {
    const unsubscribe = initDriveAuth(
      (user) => {
        setDriveUser(user);
        setDriveConnected(Boolean(getCachedDriveToken()));
      },
      () => {
        setDriveUser(null);
        setDriveConnected(false);
      }
    );
    return unsubscribe;
  }, []);

  // Redeem one-time #invite=... shareable link on mount
  useEffect(() => {
    const pending = consumeInviteTokenFromUrl();
    if (!pending) return;
    let active = true;
    const cfg = loadAccessConfig();
    findInviteByToken(cfg.invites || [], pending.token).then((matched) => {
      if (!active) return;
      if (!matched) {
        setInviteNotice({
          text: 'This invite link is invalid or was created on a different device. Ask the owner for your Access Code or a fresh invite link.',
          tone: 'danger',
        });
        return;
      }
      if (matched.revoked) {
        setInviteNotice({
          text: 'This invite link has been revoked by the owner. Ask them to generate a new link.',
          tone: 'danger',
        });
        return;
      }
      if (matched.usedAt) {
        setInviteNotice({
          text: 'This one-time invite link has already been used. Ask the owner for a new link or sign in with your access code.',
          tone: 'danger',
        });
        return;
      }
      const targetUser = cfg.users.find((u) => u.id === matched.userId);
      if (!targetUser) {
        setInviteNotice({
          text: 'The family member linked to this invite no longer has access.',
          tone: 'danger',
        });
        return;
      }
      const usedAt = new Date().toISOString();
      const updatedCfg: AccessConfig = {
        ...cfg,
        setupDone: true,
        invites: (cfg.invites || []).map((inv) =>
          inv.id === matched.id ? { ...inv, usedAt } : inv
        ),
        deviceUnlockedUserId: targetUser.id,
        unlockedAt: usedAt,
      };
      setAccessConfig(updatedCfg);
      saveAccessConfig(updatedCfg);
      setInviteNotice({
        text: `Welcome ${targetUser.name}! Joined with one-time link (${targetUser.role === 'viewer' ? 'View Only' : 'Full Access'}). This link is now marked used.`,
        tone: 'success',
      });
      showToast(`Joined as ${targetUser.name}!`, 'success');
    });
    return () => {
      active = false;
    };
  }, [showToast]);

  // Access Control derived state & methods
  const currentUser = useMemo(() => {
    if (!accessConfig.setupDone || !accessConfig.deviceUnlockedUserId) return null;
    return (
      accessConfig.users.find((u) => u.id === accessConfig.deviceUnlockedUserId) ?? null
    );
  }, [accessConfig]);

  // Before any access code is set up, open directly to Dashboard with full access.
  // Once setupDone is true, one-time login keeps the device unlocked until locked.
  const isUnlocked = !accessConfig.setupDone || Boolean(currentUser);
  const canManage = !accessConfig.setupDone || (currentUser ? canManageAll(currentUser.role) : false);

  const ensureCanManage = useCallback((): boolean => {
    if (accessConfig.setupDone && (!currentUser || !canManageAll(currentUser.role))) {
      showToast('View-only access. Sign in as Owner or Co-Manager to make changes.', 'danger');
      return false;
    }
    return true;
  }, [accessConfig.setupDone, currentUser, showToast]);

  const commitAccessConfig = useCallback((next: AccessConfig) => {
    setAccessConfig(next);
    saveAccessConfig(next);
  }, []);

  const completeFirstTimeSetup = useCallback(
    async ({
      ownerName,
      ownerMemberName,
      ownerCode,
      coManager,
    }: {
      ownerName: string;
      ownerMemberName: string;
      ownerCode: string;
      coManager?: { name: string; memberName: string; code: string };
    }) => {
      const codeErr = validateCodeFormat(ownerCode);
      if (codeErr) return { ok: false, error: codeErr };

      const ownerUser = await createAccessUser(ownerName, ownerMemberName, 'owner', ownerCode);
      const users: AccessUser[] = [ownerUser];

      if (coManager) {
        const coErr = validateCodeFormat(coManager.code);
        if (coErr) return { ok: false, error: `Co-manager: ${coErr}` };
        if (coManager.code.trim() === ownerCode.trim()) {
          return {
            ok: false,
            error: 'Please give the co-manager a different access code than yours.',
          };
        }
        const coUser = await createAccessUser(
          coManager.name,
          coManager.memberName,
          'manager',
          coManager.code
        );
        users.push(coUser);
      }

      commitAccessConfig({
        setupDone: true,
        users,
        invites: accessConfig.invites || [],
        deviceUnlockedUserId: ownerUser.id,
        unlockedAt: new Date().toISOString(),
      });
      return { ok: true };
    },
    [accessConfig.invites, commitAccessConfig]
  );

  const unlockWithCode = useCallback(
    async (rawCode: string, preferredUserId?: string) => {
      const match = await verifyUserAccessCode(accessConfig.users, rawCode, preferredUserId);
      if (!match) {
        return { ok: false, error: 'Incorrect access code. Please try again.' };
      }
      commitAccessConfig({
        ...accessConfig,
        deviceUnlockedUserId: match.id,
        unlockedAt: new Date().toISOString(),
      });
      showToast(`Welcome back, ${match.name}!`, 'success');
      return { ok: true };
    },
    [accessConfig, commitAccessConfig, showToast]
  );

  const lockApp = useCallback(() => {
    setIsMoreOpen(false);
    commitAccessConfig({
      ...accessConfig,
      deviceUnlockedUserId: null,
      unlockedAt: null,
    });
    showToast('App locked — enter access code to unlock', 'neutral');
  }, [accessConfig, commitAccessConfig, showToast]);

  const addAccessMember = useCallback(
    async ({
      name,
      memberName,
      role,
      code,
    }: {
      name: string;
      memberName: string;
      role: AccessRole;
      code: string;
    }) => {
      if (!canManage) return { ok: false, error: 'You do not have permission to add access.' };
      const trimmedName = name.trim();
      if (!trimmedName) return { ok: false, error: 'Please enter a name.' };
      const codeErr = validateCodeFormat(code);
      if (codeErr) return { ok: false, error: codeErr };

      // Ensure unique code so auto-detect login stays unambiguous
      const duplicate = await verifyUserAccessCode(accessConfig.users, code);
      if (duplicate) {
        return {
          ok: false,
          error: 'That access code is already used by another member. Choose a unique code.',
        };
      }

      const newUser = await createAccessUser(trimmedName, memberName, role, code);
      const { invite, shareUrl } = await createAccessInvite(newUser);
      commitAccessConfig({
        ...accessConfig,
        users: [...accessConfig.users, newUser],
        invites: [invite, ...(accessConfig.invites || [])],
      });
      return { ok: true, inviteUrl: shareUrl, user: newUser };
    },
    [accessConfig, canManage, commitAccessConfig]
  );

  const createInviteForUser = useCallback(
    async (userId: string) => {
      if (!canManage) return { ok: false, error: 'Permission denied.' };
      const target = accessConfig.users.find((u) => u.id === userId);
      if (!target) return { ok: false, error: 'Member not found.' };
      const { invite, shareUrl } = await createAccessInvite(target);
      commitAccessConfig({
        ...accessConfig,
        invites: [invite, ...(accessConfig.invites || [])],
      });
      return { ok: true, shareUrl, userName: target.name, role: target.role };
    },
    [accessConfig, canManage, commitAccessConfig]
  );

  const revokeAccessInvite = useCallback(
    (inviteId: string) => {
      if (!canManage) return;
      commitAccessConfig({
        ...accessConfig,
        invites: (accessConfig.invites || []).map((inv) =>
          inv.id === inviteId ? { ...inv, revoked: true } : inv
        ),
      });
      showToast('Invite link revoked', 'neutral');
    },
    [accessConfig, canManage, commitAccessConfig, showToast]
  );

  const dismissInviteNotice = useCallback(() => setInviteNotice(null), []);

  const updateAccessMemberCode = useCallback(
    async (userId: string, newCode: string) => {
      if (!canManage) return { ok: false, error: 'Permission denied.' };
      const codeErr = validateCodeFormat(newCode);
      if (codeErr) return { ok: false, error: codeErr };

      const otherUsers = accessConfig.users.filter((u) => u.id !== userId);
      const duplicate = await verifyUserAccessCode(otherUsers, newCode);
      if (duplicate) {
        return {
          ok: false,
          error: 'That access code is already assigned to another member.',
        };
      }

      const newSalt = generateSalt();
      const newHash = await hashAccessCode(newCode, newSalt);
      commitAccessConfig({
        ...accessConfig,
        users: accessConfig.users.map((u) =>
          u.id === userId ? { ...u, codeSalt: newSalt, codeHash: newHash } : u
        ),
      });
      return { ok: true };
    },
    [accessConfig, canManage, commitAccessConfig]
  );

  const updateAccessMemberRole = useCallback(
    (userId: string, role: AccessRole) => {
      if (!canManage) return { ok: false, error: 'Permission denied.' };
      const target = accessConfig.users.find((u) => u.id === userId);
      if (!target) return { ok: false, error: 'User not found.' };
      if (target.role === 'owner') {
        return { ok: false, error: 'Owner role cannot be downgraded.' };
      }
      commitAccessConfig({
        ...accessConfig,
        users: accessConfig.users.map((u) => (u.id === userId ? { ...u, role } : u)),
      });
      return { ok: true };
    },
    [accessConfig, canManage, commitAccessConfig]
  );

  const removeAccessMember = useCallback(
    (userId: string) => {
      if (!canManage) return { ok: false, error: 'Permission denied.' };
      const target = accessConfig.users.find((u) => u.id === userId);
      if (!target) return { ok: false, error: 'User not found.' };
      if (target.role === 'owner') {
        return { ok: false, error: 'Cannot remove the primary owner account.' };
      }
      commitAccessConfig({
        ...accessConfig,
        users: accessConfig.users.filter((u) => u.id !== userId),
        invites: (accessConfig.invites || []).filter((inv) => inv.userId !== userId),
        deviceUnlockedUserId:
          accessConfig.deviceUnlockedUserId === userId
            ? null
            : accessConfig.deviceUnlockedUserId,
      });
      return { ok: true };
    },
    [accessConfig, canManage, commitAccessConfig]
  );

  // Google Drive Backup & Auto-Save methods
  const updateDrivePrefs = useCallback((patch: Partial<DrivePrefs>) => {
    setDrivePrefs((prev) => {
      const next = { ...prev, ...patch };
      saveDrivePrefs(next);
      return next;
    });
  }, []);

  const connectGoogleDrive = useCallback(async () => {
    setDriveError(null);
    setDriveBusy(true);
    try {
      const { user } = await signInWithGoogleDrive();
      setDriveUser(user);
      setDriveConnected(true);
      showToast(`Connected to Google Drive (${user.email || 'Google'})`, 'success');
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Sign-in was cancelled or blocked. Allow pop-ups and try again.';
      setDriveError(msg);
      return { ok: false, error: msg };
    } finally {
      setDriveBusy(false);
    }
  }, [showToast]);

  const disconnectGoogleDrive = useCallback(async () => {
    await signOutGoogleDrive().catch(() => {});
    setDriveUser(null);
    setDriveConnected(false);
    setDriveError(null);
    updateDrivePrefs({ autoSave: false });
    showToast('Disconnected from Google Drive', 'neutral');
  }, [showToast, updateDrivePrefs]);

  const setDriveAutoSave = useCallback(
    (enabled: boolean) => {
      updateDrivePrefs({ autoSave: enabled });
      showToast(
        enabled ? 'Google Drive auto-save enabled' : 'Google Drive auto-save paused',
        enabled ? 'success' : 'neutral'
      );
    },
    [showToast, updateDrivePrefs]
  );

  const saveToDriveNow = useCallback(
    async (silent = false): Promise<{ ok: boolean; error?: string }> => {
      const token = getCachedDriveToken();
      if (!token) {
        setDriveConnected(false);
        const msg = 'Please connect Google Drive first.';
        if (!silent) setDriveError(msg);
        return { ok: false, error: msg };
      }
      setDriveBusy(true);
      setDriveError(null);
      try {
        const res = await backupAppDataToDrive(token, data);
        updateDrivePrefs({
          folderId: res.folderId,
          folderUrl: res.folderUrl,
          lastSavedAt: res.savedAt,
          lastEntryCount: res.entryCount,
        });
        if (!silent) {
          showToast('Saved JSON & CSV backups to Google Drive', 'success');
        }
        return { ok: true };
      } catch (err) {
        if (err instanceof DriveAuthExpiredError) {
          setDriveConnected(false);
        }
        const msg = err instanceof Error ? err.message : 'Google Drive backup failed.';
        setDriveError(msg);
        if (!silent) showToast(msg, 'danger');
        return { ok: false, error: msg };
      } finally {
        setDriveBusy(false);
      }
    },
    [data, showToast, updateDrivePrefs]
  );

  const checkDriveBackup = useCallback(async () => {
    const token = getCachedDriveToken();
    if (!token) return null;
    try {
      const found = await checkExistingDriveBackup(token);
      if (!found) return { exists: false, modifiedTime: null, folderUrl: null };
      return { exists: true, modifiedTime: found.modifiedTime, folderUrl: found.folderUrl };
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        setDriveConnected(false);
        setDriveError(err.message);
      }
      return null;
    }
  }, []);

  const restoreFromDrive = useCallback(async () => {
    if (!ensureCanManage()) {
      return { ok: false, error: 'View-only access cannot restore data.' };
    }
    const token = getCachedDriveToken();
    if (!token) {
      setDriveConnected(false);
      return { ok: false, error: 'Please sign in with Google first.' };
    }
    setDriveBusy(true);
    setDriveError(null);
    try {
      const res = await restoreAppDataFromDrive(token);
      if (!res.ok) {
        setDriveError(res.error);
        return { ok: false, error: res.error };
      }
      setData(res.data);
      repository.save(res.data);
      const sm = res.data.settings.yearStartMonth;
      const latestDate =
        res.data.entries.length > 0
          ? res.data.entries.reduce(
              (max, e) => (e.date > max ? e.date : max),
              res.data.entries[0].date
            )
          : getTodayISO();
      setFilter({
        fy: getFinancialYearLabel(getFinancialYearStart(latestDate, sm), sm),
        month: 'All',
        member: 'All',
        account: 'All',
        category: 'All',
      });
      showToast('Family data restored from Google Drive', 'success');
      return { ok: true, savedAt: res.savedAt };
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        setDriveConnected(false);
      }
      const msg = err instanceof Error ? err.message : 'Restore failed.';
      setDriveError(msg);
      return { ok: false, error: msg };
    } finally {
      setDriveBusy(false);
    }
  }, [ensureCanManage, showToast]);

  // Debounced auto-save to Google Drive whenever data changes (only when explicitly enabled & connected)
  useEffect(() => {
    if (!dataInitializedRef.current || !driveConnected || !drivePrefs.autoSave) return;
    if (autoSaveTimerRef.current) {
      window.clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = window.setTimeout(() => {
      void saveToDriveNow(true);
    }, 3500);
    return () => {
      if (autoSaveTimerRef.current) {
        window.clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [data, driveConnected, drivePrefs.autoSave, saveToDriveNow]);

  // Dashboard Banner Image methods
  const updateBannerPrefs = useCallback(
    (patch: Partial<BannerPrefs>) => {
      if (!ensureCanManage()) return;
      setBannerPrefs((prev) => {
        const next = { ...prev, ...patch };
        saveBannerPrefs(next);
        return next;
      });
    },
    [ensureCanManage]
  );

  const uploadBanners = useCallback(
    async (files: FileList | File[]) => {
      if (!ensureCanManage()) {
        return { added: 0, errors: ['View-only access cannot upload banner photos.'] };
      }
      const { added, errors } = await uploadBannerFiles(files, customBanners.length);
      if (added.length > 0) {
        const updatedList = await loadCustomBanners();
        setCustomBanners(updatedList);
        const nextPrefs: BannerPrefs = {
          ...bannerPrefs,
          mode: 'custom',
          selectedId: updatedList.length > 1 ? 'rotate' : updatedList[0]?.id || 'rotate',
        };
        setBannerPrefs(nextPrefs);
        saveBannerPrefs(nextPrefs);
      }
      return { added: added.length, errors };
    },
    [customBanners.length, bannerPrefs, ensureCanManage]
  );

  const removeBanner = useCallback(
    async (id: string) => {
      if (!ensureCanManage()) return;
      await deleteCustomBanner(id);
      const updatedList = await loadCustomBanners();
      setCustomBanners(updatedList);
      if (updatedList.length === 0) {
        const next: BannerPrefs = { ...bannerPrefs, mode: 'default', selectedId: 'rotate' };
        setBannerPrefs(next);
        saveBannerPrefs(next);
      } else if (bannerPrefs.selectedId === id) {
        const next: BannerPrefs = { ...bannerPrefs, selectedId: 'rotate' };
        setBannerPrefs(next);
        saveBannerPrefs(next);
      }
    },
    [bannerPrefs, ensureCanManage]
  );

  const resetBannersToDefault = useCallback(async () => {
    if (!ensureCanManage()) return;
    await clearCustomBanners();
    setCustomBanners([]);
    const next: BannerPrefs = { mode: 'default', selectedId: 'rotate', rotateSeconds: 12 };
    setBannerPrefs(next);
    saveBannerPrefs(next);
  }, [ensureCanManage]);

  // Persist helper
  const updateData = useCallback((updater: (prev: AppData) => AppData) => {
    setData((prev) => {
      const next = updater(prev);
      repository.save(next);
      return next;
    });
  }, []);

  const availableFYs = useMemo(
    () =>
      getAvailableFinancialYears(data.entries, data.budgets, data.settings.yearStartMonth),
    [data.entries, data.budgets, data.settings.yearStartMonth]
  );

  const openAddEntry = useCallback(
    (prefillDate?: string) => {
      if (currentUser && !canManageAll(currentUser.role)) {
        showToast('View-only access. Sign in as Owner or Co-Manager to add entries.', 'danger');
        return;
      }
      setEditingEntry(null);
      setEntrySheetInitialDate(prefillDate || null);
      setIsEntrySheetOpen(true);
    },
    [currentUser, showToast]
  );

  const openEditEntry = useCallback(
    (entry: Entry) => {
      if (currentUser && !canManageAll(currentUser.role)) {
        showToast('View-only access. Sign in as Owner or Co-Manager to edit entries.', 'danger');
        return;
      }
      setEditingEntry(entry);
      setEntrySheetInitialDate(null);
      setIsEntrySheetOpen(true);
    },
    [currentUser, showToast]
  );

  const closeEntrySheet = useCallback(() => {
    setIsEntrySheetOpen(false);
    setEditingEntry(null);
    setEntrySheetInitialDate(null);
  }, []);

  // Entry CRUD
  const saveEntry = useCallback(
    (input: Omit<Entry, 'id' | 'setAsideAmount'> & { id?: string }): Entry => {
      if (!ensureCanManage()) {
        return {
          ...input,
          id: input.id || 'VIEW-ONLY',
          setAsideAmount: 0,
        };
      }
      let savedEntry: Entry | null = null;
      updateData((prev) => {
        const id = input.id || getNextEntryId(prev.entries);
        const normalized: Entry = {
          ...input,
          id,
          amount: round2(input.amount),
          category: input.type === 'Transfer' ? 'Transfer' : input.category,
          spentFor: input.type === 'Expense' ? input.spentFor : input.type === 'Income' ? input.spentFor || 'Whole Family' : '',
          toAccount: input.type === 'Transfer' ? input.toAccount : '',
          setAside: input.type === 'Income' ? input.setAside.trim() : '',
          setAsideAmount: 0,
        };
        normalized.setAsideAmount = computeSetAsideAmount(normalized, prev.settings);
        savedEntry = normalized;

        const existsIdx = prev.entries.findIndex((e) => e.id === id);
        const nextEntries =
          existsIdx >= 0
            ? prev.entries.map((e, i) => (i === existsIdx ? normalized : e))
            : [...prev.entries, normalized];
        return { ...prev, entries: nextEntries };
      });
      return savedEntry!;
    },
    [updateData, ensureCanManage]
  );

  const deleteEntry = useCallback(
    (id: string) => {
      if (!ensureCanManage()) return;
      updateData((prev) => ({
        ...prev,
        entries: prev.entries.filter((e) => e.id !== id),
      }));
      showToast('Entry deleted', 'neutral');
    },
    [updateData, showToast, ensureCanManage]
  );

  const importCSVEntries = useCallback(
    (entries: Entry[], mode: 'append' | 'replace') => {
      if (!ensureCanManage()) return;
      updateData((prev) => {
        if (mode === 'replace') {
          return { ...prev, entries };
        }
        const existingIds = new Set(prev.entries.map((e) => e.id));
        let running = [...prev.entries];
        for (const incoming of entries) {
          const finalId = existingIds.has(incoming.id) ? getNextEntryId(running) : incoming.id;
          existingIds.add(finalId);
          running.push({ ...incoming, id: finalId });
        }
        return { ...prev, entries: running };
      });
    },
    [updateData, ensureCanManage]
  );

  // Member CRUD
  const addMember = useCallback(
    (name: string, relation: string) => {
      if (!ensureCanManage()) return { ok: false, error: 'View-only access.' };
      const trimmed = name.trim();
      if (!trimmed) return { ok: false, error: 'Member name cannot be empty.' };
      if (data.members.length >= 10) return { ok: false, error: 'Maximum of 10 members reached.' };
      if (
        trimmed.toLowerCase() === 'whole family' ||
        data.members.some((m) => m.name.toLowerCase() === trimmed.toLowerCase())
      ) {
        return { ok: false, error: 'A member with this name already exists.' };
      }
      updateData((prev) => {
        const nextNum =
          prev.members.reduce((max, m) => Math.max(max, Number(m.id.replace(/\D/g, '')) || 0), 0) +
          1;
        return {
          ...prev,
          members: [
            ...prev.members,
            { id: `M${nextNum}`, name: trimmed, relation: relation.trim(), status: 'Active' },
          ],
        };
      });
      return { ok: true };
    },
    [data.members, updateData, ensureCanManage]
  );

  const updateMember = useCallback(
    (id: string, updates: Partial<Member>) => {
      if (!ensureCanManage()) return { ok: false, error: 'View-only access.' };
      const existing = data.members.find((m) => m.id === id);
      if (!existing) return { ok: false, error: 'Member not found.' };

      const newName = updates.name !== undefined ? updates.name.trim() : existing.name;
      if (!newName) return { ok: false, error: 'Member name cannot be empty.' };
      if (
        newName.toLowerCase() !== existing.name.toLowerCase() &&
        (newName.toLowerCase() === 'whole family' ||
          data.members.some((m) => m.id !== id && m.name.toLowerCase() === newName.toLowerCase()))
      ) {
        return { ok: false, error: 'A member with this name already exists.' };
      }

      updateData((prev) => {
        const oldName = existing.name;
        const renamed = oldName !== newName;
        return {
          ...prev,
          members: prev.members.map((m) =>
            m.id === id
              ? {
                  ...m,
                  ...updates,
                  name: newName,
                  relation: updates.relation !== undefined ? updates.relation.trim() : m.relation,
                }
              : m
          ),
          accounts: renamed
            ? prev.accounts.map((a) => (a.owner === oldName ? { ...a, owner: newName } : a))
            : prev.accounts,
          entries: renamed
            ? prev.entries.map((e) => ({
                ...e,
                paidOrEarnedBy: e.paidOrEarnedBy === oldName ? newName : e.paidOrEarnedBy,
                spentFor: e.spentFor === oldName ? newName : e.spentFor,
              }))
            : prev.entries,
        };
      });
      return { ok: true };
    },
    [data.members, updateData, ensureCanManage]
  );

  // Account CRUD
  const addAccount = useCallback(
    (account: Omit<Account, 'id'>) => {
      if (!ensureCanManage()) return { ok: false, error: 'View-only access.' };
      const trimmed = account.name.trim();
      if (!trimmed) return { ok: false, error: 'Account name cannot be empty.' };
      if (data.accounts.some((a) => a.name.toLowerCase() === trimmed.toLowerCase())) {
        return { ok: false, error: 'An account with this name already exists.' };
      }
      updateData((prev) => {
        const nextNum =
          prev.accounts.reduce(
            (max, a) => Math.max(max, Number(a.id.replace(/\D/g, '')) || 0),
            0
          ) + 1;
        return {
          ...prev,
          accounts: [
            ...prev.accounts,
            {
              ...account,
              id: `AC-${String(nextNum).padStart(2, '0')}`,
              name: trimmed,
              openingBalance: round2(account.openingBalance || 0),
            },
          ],
        };
      });
      return { ok: true };
    },
    [data.accounts, updateData, ensureCanManage]
  );

  const updateAccount = useCallback(
    (id: string, updates: Partial<Account>) => {
      if (!ensureCanManage()) return { ok: false, error: 'View-only access.' };
      const existing = data.accounts.find((a) => a.id === id);
      if (!existing) return { ok: false, error: 'Account not found.' };

      const newName = updates.name !== undefined ? updates.name.trim() : existing.name;
      if (!newName) return { ok: false, error: 'Account name cannot be empty.' };
      if (
        newName.toLowerCase() !== existing.name.toLowerCase() &&
        data.accounts.some((a) => a.id !== id && a.name.toLowerCase() === newName.toLowerCase())
      ) {
        return { ok: false, error: 'An account with this name already exists.' };
      }

      updateData((prev) => {
        const oldName = existing.name;
        const renamed = oldName !== newName;
        const isFund = prev.settings.setAsideFundAccount === oldName;

        const nextSettings =
          renamed && isFund
            ? { ...prev.settings, setAsideFundAccount: newName }
            : prev.settings;

        return {
          ...prev,
          settings: nextSettings,
          accounts: prev.accounts.map((a) =>
            a.id === id
              ? {
                  ...a,
                  ...updates,
                  name: newName,
                  openingBalance:
                    updates.openingBalance !== undefined
                      ? round2(updates.openingBalance)
                      : a.openingBalance,
                }
              : a
          ),
          entries: renamed
            ? prev.entries.map((e) => ({
                ...e,
                account: e.account === oldName ? newName : e.account,
                toAccount: e.toAccount === oldName ? newName : e.toAccount,
              }))
            : prev.entries,
        };
      });
      return { ok: true };
    },
    [data.accounts, updateData, ensureCanManage]
  );

  const deleteAccount = useCallback(
    (id: string) => {
      if (!ensureCanManage()) return { ok: false, error: 'View-only access.' };
      const acc = data.accounts.find((a) => a.id === id);
      if (!acc) return { ok: false, error: 'Account not found.' };
      if (acc.name === data.settings.setAsideFundAccount) {
        return { ok: false, error: 'Cannot delete the active set-aside fund account.' };
      }
      const usage = getAccountUsageCount(data.entries, acc.name);
      if (usage > 0) {
        return {
          ok: false,
          error: `Used by ${usage} ${usage === 1 ? 'entry' : 'entries'}. Deactivate it instead so history remains valid.`,
        };
      }
      updateData((prev) => ({
        ...prev,
        accounts: prev.accounts.filter((a) => a.id !== id),
      }));
      return { ok: true };
    },
    [data.accounts, data.entries, data.settings.setAsideFundAccount, updateData, ensureCanManage]
  );

  // Category CRUD
  const addCategory = useCallback(
    (type: 'Income' | 'Expense', name: string, icon?: string) => {
      if (!ensureCanManage()) return { ok: false, error: 'View-only access.' };
      const trimmed = name.trim();
      if (!trimmed) return { ok: false, error: 'Category name cannot be empty.' };
      if (
        data.categories.some(
          (c) => c.type === type && c.name.toLowerCase() === trimmed.toLowerCase()
        )
      ) {
        return { ok: false, error: `A ${type.toLowerCase()} category with this name already exists.` };
      }
      updateData((prev) => {
        const nextNum =
          prev.categories.reduce(
            (max, c) => Math.max(max, Number(c.id.replace(/\D/g, '')) || 0),
            0
          ) + 1;
        return {
          ...prev,
          categories: [
            ...prev.categories,
            {
              id: `C${String(nextNum).padStart(3, '0')}`,
              type,
              name: trimmed,
              status: 'Active',
              icon: (icon && icon.trim()) || getDefaultCategoryIcon(trimmed, type),
            },
          ],
        };
      });
      return { ok: true };
    },
    [data.categories, updateData, ensureCanManage]
  );

  const updateCategory = useCallback(
    (id: string, updates: Partial<Category>) => {
      if (!ensureCanManage()) return { ok: false, error: 'View-only access.' };
      const existing = data.categories.find((c) => c.id === id);
      if (!existing) return { ok: false, error: 'Category not found.' };
      const newName = updates.name !== undefined ? updates.name.trim() : existing.name;
      if (!newName) return { ok: false, error: 'Category name cannot be empty.' };
      if (
        newName.toLowerCase() !== existing.name.toLowerCase() &&
        data.categories.some(
          (c) => c.id !== id && c.type === existing.type && c.name.toLowerCase() === newName.toLowerCase()
        )
      ) {
        return { ok: false, error: 'A category with this name already exists.' };
      }

      updateData((prev) => {
        const oldName = existing.name;
        const renamed = oldName !== newName;
        return {
          ...prev,
          categories: prev.categories.map((c) =>
            c.id === id ? { ...c, ...updates, name: newName } : c
          ),
          entries: renamed
            ? prev.entries.map((e) =>
                e.type === existing.type && e.category === oldName
                  ? { ...e, category: newName }
                  : e
              )
            : prev.entries,
          budgets:
            renamed && existing.type === 'Expense'
              ? prev.budgets.map((b) => (b.category === oldName ? { ...b, category: newName } : b))
              : prev.budgets,
        };
      });
      return { ok: true };
    },
    [data.categories, updateData, ensureCanManage]
  );

  const deleteCategory = useCallback(
    (id: string) => {
      if (!ensureCanManage()) return { ok: false, error: 'View-only access.' };
      const cat = data.categories.find((c) => c.id === id);
      if (!cat) return { ok: false, error: 'Category not found.' };
      const usage = getCategoryUsageCount(data.entries, cat.name);
      if (usage > 0) {
        return {
          ok: false,
          error: `Used by ${usage} ${usage === 1 ? 'entry' : 'entries'}. Deactivate it instead so old entries stay valid.`,
        };
      }
      updateData((prev) => ({
        ...prev,
        categories: prev.categories.filter((c) => c.id !== id),
      }));
      return { ok: true };
    },
    [data.categories, data.entries, updateData, ensureCanManage]
  );

  // Budget CRUD
  const upsertBudget = useCallback(
    (budget: Omit<Budget, 'id'> & { id?: string }) => {
      if (!ensureCanManage()) return;
      updateData((prev) => {
        const cleanAmount = round2(budget.amount);
        const existingIdx = prev.budgets.findIndex(
          (b) =>
            (budget.id && b.id === budget.id) ||
            (b.year === budget.year && b.month === budget.month && b.category === budget.category)
        );
        const item: Budget = {
          id:
            budget.id ||
            (existingIdx >= 0
              ? prev.budgets[existingIdx].id
              : `B-${budget.year}-${budget.month}-${budget.category}`),
          year: budget.year,
          month: budget.month,
          category: budget.category,
          amount: cleanAmount,
        };
        const nextBudgets =
          existingIdx >= 0
            ? prev.budgets.map((b, i) => (i === existingIdx ? item : b))
            : [...prev.budgets, item];
        return { ...prev, budgets: nextBudgets };
      });
    },
    [updateData, ensureCanManage]
  );

  const deleteBudget = useCallback(
    (id: string) => {
      if (!ensureCanManage()) return;
      updateData((prev) => ({
        ...prev,
        budgets: prev.budgets.filter((b) => b.id !== id),
      }));
    },
    [updateData, ensureCanManage]
  );

  // Settings & Data Management
  const updateSettings = useCallback(
    (updates: Partial<Settings>) => {
      if (!ensureCanManage()) return;
      updateData((prev) => {
        const oldFund = prev.settings.setAsideFundAccount;
        const newFund =
          updates.setAsideFundAccount !== undefined
            ? updates.setAsideFundAccount.trim() || oldFund
            : oldFund;

        const nextSettings: Settings = {
          ...prev.settings,
          ...updates,
          setAsideFundAccount: newFund,
        };

        // If fund account name changed and there isn't already an account with the new name, rename the old fund account
        const fundRenamed = newFund !== oldFund;
        const targetAlreadyExists = prev.accounts.some((a) => a.name === newFund);

        const nextAccounts =
          fundRenamed && !targetAlreadyExists
            ? prev.accounts.map((a) => (a.name === oldFund ? { ...a, name: newFund } : a))
            : prev.accounts;

        const nextEntries = prev.entries.map((e) => {
          const updatedAcc =
            fundRenamed && !targetAlreadyExists
              ? {
                  ...e,
                  account: e.account === oldFund ? newFund : e.account,
                  toAccount: e.toAccount === oldFund ? newFund : e.toAccount,
                }
              : e;
          return {
            ...updatedAcc,
            setAsideAmount: computeSetAsideAmount(updatedAcc, nextSettings),
          };
        });

        return {
          ...prev,
          settings: nextSettings,
          accounts: nextAccounts,
          entries: nextEntries,
        };
      });

      if (updates.yearStartMonth !== undefined) {
        const sm = updates.yearStartMonth;
        setFilter((prev) => ({
          ...prev,
          fy: getFinancialYearLabel(getFinancialYearStart(getTodayISO(), sm), sm),
        }));
      }
    },
    [updateData, ensureCanManage]
  );

  const loadSampleData = useCallback(() => {
    if (!ensureCanManage()) return;
    const sample = createSampleData();
    setData(sample);
    repository.save(sample);
    setFilter({
      fy: '2026-27',
      month: 'All',
      member: 'All',
      account: 'All',
      category: 'All',
    });
    showToast('Sample data loaded (FY 2026-27)', 'success');
  }, [showToast, ensureCanManage]);

  const clearAllData = useCallback(() => {
    if (!ensureCanManage()) return;
    const fresh = createEmptySeedData();
    setData(fresh);
    repository.save(fresh);
    const today = getTodayISO();
    setFilter({
      fy: getFinancialYearLabel(getFinancialYearStart(today, fresh.settings.yearStartMonth), fresh.settings.yearStartMonth),
      month: 'All',
      member: 'All',
      account: 'All',
      category: 'All',
    });
    showToast('All data cleared and reset to defaults', 'neutral');
  }, [showToast, ensureCanManage]);

  const importBackupJSON = useCallback(
    (jsonText: string): { ok: boolean; error?: string } => {
      if (!ensureCanManage()) {
        return { ok: false, error: 'View-only access cannot import backup data.' };
      }
      try {
        const parsed = JSON.parse(jsonText);
        const result = validateBackupJSON(parsed);
        if (!result.ok) {
          return { ok: false, error: result.error };
        }
        setData(result.data);
        repository.save(result.data);
        const sm = result.data.settings.yearStartMonth;
        const latestDate =
          result.data.entries.length > 0
            ? result.data.entries.reduce(
                (max, e) => (e.date > max ? e.date : max),
                result.data.entries[0].date
              )
            : getTodayISO();
        setFilter({
          fy: getFinancialYearLabel(getFinancialYearStart(latestDate, sm), sm),
          month: 'All',
          member: 'All',
          account: 'All',
          category: 'All',
        });
        showToast('Backup imported successfully', 'success');
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Invalid JSON format.',
        };
      }
    },
    [showToast, ensureCanManage]
  );

  const value: AppStoreValue = {
    data,
    isLoading,
    screen,
    setScreen,
    filter,
    setFilter,
    availableFYs,
    accessConfig,
    currentUser,
    isUnlocked,
    canManage,
    completeFirstTimeSetup,
    unlockWithCode,
    lockApp,
    addAccessMember,
    createInviteForUser,
    revokeAccessInvite,
    inviteNotice,
    dismissInviteNotice,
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
    isEntrySheetOpen,
    editingEntry,
    entrySheetInitialDate,
    openAddEntry,
    openEditEntry,
    closeEntrySheet,
    toast,
    showToast,
    isMoreOpen,
    setIsMoreOpen,
    isTourOpen,
    openTour,
    closeTour,
    isDark,
    saveEntry,
    deleteEntry,
    importCSVEntries,
    addMember,
    updateMember,
    addAccount,
    updateAccount,
    deleteAccount,
    addCategory,
    updateCategory,
    deleteCategory,
    upsertBudget,
    deleteBudget,
    updateSettings,
    loadSampleData,
    clearAllData,
    importBackupJSON,
  };

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
}

export function useAppStore(): AppStoreValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) throw new Error('useAppStore must be used inside AppStoreProvider');
  return ctx;
}
