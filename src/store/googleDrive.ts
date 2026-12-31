import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { AppData } from '../types';
import { exportEntriesToCSV, validateBackupJSON } from './storage';

/** Least-privilege Google Drive scope: only manages files/folders created by this app */
export const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive.file'] as const;

const DRIVE_FOLDER_NAME = 'Family Expense Manager - Backups';
const JSON_BACKUP_FILENAME = 'family-expense-backup.json';
const CSV_BACKUP_FILENAME = 'family-expense-entries.csv';
const DRIVE_META_LS_KEY = 'fem_drive_prefs_v1';

export interface DrivePrefs {
  autoSave: boolean;
  folderId: string | null;
  folderUrl: string | null;
  lastSavedAt: string | null;
  lastEntryCount: number;
}

const DEFAULT_DRIVE_PREFS: DrivePrefs = {
  autoSave: false,
  folderId: null,
  folderUrl: null,
  lastSavedAt: null,
  lastEntryCount: 0,
};

export function loadDrivePrefs(): DrivePrefs {
  if (typeof window === 'undefined') return DEFAULT_DRIVE_PREFS;
  try {
    const raw = localStorage.getItem(DRIVE_META_LS_KEY);
    if (!raw) return DEFAULT_DRIVE_PREFS;
    const parsed = JSON.parse(raw) as Partial<DrivePrefs>;
    return {
      autoSave: Boolean(parsed.autoSave),
      folderId: typeof parsed.folderId === 'string' ? parsed.folderId : null,
      folderUrl: typeof parsed.folderUrl === 'string' ? parsed.folderUrl : null,
      lastSavedAt: typeof parsed.lastSavedAt === 'string' ? parsed.lastSavedAt : null,
      lastEntryCount:
        typeof parsed.lastEntryCount === 'number' && Number.isFinite(parsed.lastEntryCount)
          ? parsed.lastEntryCount
          : 0,
    };
  } catch {
    return DEFAULT_DRIVE_PREFS;
  }
}

export function saveDrivePrefs(prefs: DrivePrefs): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(DRIVE_META_LS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

// Reuse existing Firebase app instance if already initialized
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of DRIVE_SCOPES) {
  provider.addScope(scope);
}

// Strictly in-memory OAuth access token cache (never stored in localStorage/sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export function initDriveAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
}

export async function signInWithGoogleDrive(): Promise<{
  user: User;
  accessToken: string;
}> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not retrieve Google Drive permission token. Please try again.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getCachedDriveToken(): string | null {
  return cachedAccessToken;
}

export function clearCachedDriveToken(): void {
  cachedAccessToken = null;
}

export async function signOutGoogleDrive(): Promise<void> {
  cachedAccessToken = null;
  await auth.signOut();
}

export class DriveAuthExpiredError extends Error {
  constructor() {
    super('Google Drive session expired. Please sign in with Google again.');
    this.name = 'DriveAuthExpiredError';
  }
}

async function driveFetch(url: string, accessToken: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers || {}),
    },
  });
  if (res.status === 401) {
    cachedAccessToken = null;
    throw new DriveAuthExpiredError();
  }
  return res;
}

interface DriveFileMeta {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

async function findFile(
  accessToken: string,
  query: string
): Promise<DriveFileMeta | null> {
  const params = new URLSearchParams({
    q: query,
    pageSize: '1',
    fields: 'files(id,name,modifiedTime,webViewLink)',
    spaces: 'drive',
  });
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Google Drive lookup failed (${res.status}). ${errText.slice(0, 120)}`);
  }
  const json = (await res.json()) as { files?: DriveFileMeta[] };
  return json.files?.[0] ?? null;
}

export async function ensureBackupFolder(
  accessToken: string
): Promise<{ id: string; url: string }> {
  const escaped = DRIVE_FOLDER_NAME.replace(/'/g, "\\'");
  const existing = await findFile(
    accessToken,
    `name = '${escaped}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  if (existing) {
    return {
      id: existing.id,
      url: existing.webViewLink || `https://drive.google.com/drive/folders/${existing.id}`,
    };
  }

  const res = await driveFetch('https://www.googleapis.com/drive/v3/files?fields=id,webViewLink', accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: DRIVE_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  if (!res.ok) {
    throw new Error(`Could not create Google Drive backup folder (${res.status}).`);
  }
  const created = (await res.json()) as { id: string; webViewLink?: string };
  return {
    id: created.id,
    url: created.webViewLink || `https://drive.google.com/drive/folders/${created.id}`,
  };
}

async function upsertMultipartFile(
  accessToken: string,
  folderId: string,
  filename: string,
  mimeType: string,
  content: string
): Promise<DriveFileMeta> {
  const escapedName = filename.replace(/'/g, "\\'");
  const existing = await findFile(
    accessToken,
    `name = '${escapedName}' and '${folderId}' in parents and trashed = false`
  );

  const boundary = `fem_boundary_${Date.now().toString(16)}`;
  const metadata = existing
    ? { name: filename }
    : { name: filename, parents: [folderId], mimeType };

  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${mimeType}; charset=UTF-8\r\n\r\n` +
    `${content}\r\n` +
    `--${boundary}--`;

  const url = existing
    ? `https://www.googleapis.com/upload/drive/v3/files/${existing.id}?uploadType=multipart&fields=id,name,modifiedTime,webViewLink`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime,webViewLink';

  const res = await driveFetch(url, accessToken, {
    method: existing ? 'PATCH' : 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Could not save ${filename} to Google Drive (${res.status}). ${errText.slice(0, 120)}`);
  }

  return (await res.json()) as DriveFileMeta;
}

export async function checkExistingDriveBackup(
  accessToken: string
): Promise<{ folderId: string; folderUrl: string; modifiedTime: string | null } | null> {
  const escapedFolder = DRIVE_FOLDER_NAME.replace(/'/g, "\\'");
  const folder = await findFile(
    accessToken,
    `name = '${escapedFolder}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  if (!folder) return null;

  const escapedJson = JSON_BACKUP_FILENAME.replace(/'/g, "\\'");
  const file = await findFile(
    accessToken,
    `name = '${escapedJson}' and '${folder.id}' in parents and trashed = false`
  );
  if (!file) return null;

  return {
    folderId: folder.id,
    folderUrl: folder.webViewLink || `https://drive.google.com/drive/folders/${folder.id}`,
    modifiedTime: file.modifiedTime || null,
  };
}

/** Save structured JSON backup + Excel-friendly CSV entries into the dedicated Drive folder */
export async function backupAppDataToDrive(
  accessToken: string,
  data: AppData
): Promise<{ folderId: string; folderUrl: string; savedAt: string; entryCount: number }> {
  const folder = await ensureBackupFolder(accessToken);
  const savedAt = new Date().toISOString();

  const jsonPayload = JSON.stringify(
    {
      ...data,
      backupMeta: {
        app: 'Family Expense Manager',
        savedAt,
        familyName: data.settings.familyName,
        entryCount: data.entries.length,
        memberCount: data.members.length,
        accountCount: data.accounts.length,
      },
    },
    null,
    2
  );

  const csvPayload = exportEntriesToCSV(data.entries);

  await Promise.all([
    upsertMultipartFile(
      accessToken,
      folder.id,
      JSON_BACKUP_FILENAME,
      'application/json',
      jsonPayload
    ),
    upsertMultipartFile(
      accessToken,
      folder.id,
      CSV_BACKUP_FILENAME,
      'text/csv',
      csvPayload
    ),
  ]);

  return {
    folderId: folder.id,
    folderUrl: folder.url,
    savedAt,
    entryCount: data.entries.length,
  };
}

/** Download and validate the full JSON backup from Google Drive */
export async function restoreAppDataFromDrive(
  accessToken: string
): Promise<{ ok: true; data: AppData; savedAt: string | null } | { ok: false; error: string }> {
  const existing = await checkExistingDriveBackup(accessToken);
  if (!existing) {
    return {
      ok: false,
      error: 'No backup file was found in your Google Drive folder yet.',
    };
  }

  const escapedJson = JSON_BACKUP_FILENAME.replace(/'/g, "\\'");
  const file = await findFile(
    accessToken,
    `name = '${escapedJson}' and '${existing.folderId}' in parents and trashed = false`
  );
  if (!file) {
    return {
      ok: false,
      error: 'Backup JSON file not found in Google Drive.',
    };
  }

  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`,
    accessToken
  );
  if (!res.ok) {
    return {
      ok: false,
      error: `Failed to download backup from Google Drive (${res.status}).`,
    };
  }

  try {
    const raw = await res.json();
    const validated = validateBackupJSON(raw);
    if (!validated.ok) {
      return { ok: false, error: validated.error };
    }
    const savedAt =
      typeof (raw as { backupMeta?: { savedAt?: string } })?.backupMeta?.savedAt === 'string'
        ? (raw as { backupMeta: { savedAt: string } }).backupMeta.savedAt
        : file.modifiedTime || null;
    return { ok: true, data: validated.data, savedAt };
  } catch {
    return { ok: false, error: 'Backup file in Google Drive could not be parsed.' };
  }
}
