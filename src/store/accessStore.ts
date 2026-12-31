export type AccessRole = 'owner' | 'manager' | 'viewer';

export interface AccessUser {
  id: string;
  /** Display name shown on sign-in & sidebar */
  name: string;
  /** Linked family member name (for personalization & Member View) */
  memberName: string;
  role: AccessRole;
  codeSalt: string;
  codeHash: string;
  createdAt: string;
}

export interface AccessInvite {
  id: string;
  userId: string;
  memberName: string;
  role: AccessRole;
  tokenSalt: string;
  tokenHash: string;
  createdAt: string;
  /** Non-null once the one-time invite link has been used */
  usedAt: string | null;
  revoked?: boolean;
}

export interface AccessConfig {
  setupDone: boolean;
  users: AccessUser[];
  invites: AccessInvite[];
  /** One-time device login: remembers who unlocked this device until manually locked */
  deviceUnlockedUserId: string | null;
  unlockedAt: string | null;
}

const ACCESS_STORAGE_KEY = 'fem_access_config_v1';

const DEFAULT_CONFIG: AccessConfig = {
  setupDone: false,
  users: [],
  invites: [],
  deviceUnlockedUserId: null,
  unlockedAt: null,
};

export function getRoleLabel(role: AccessRole): string {
  switch (role) {
    case 'owner':
      return 'Owner · Full Access';
    case 'manager':
      return 'Co-Manager · Full Access';
    case 'viewer':
      return 'Member · View Only';
  }
}

export function canManageAll(role: AccessRole | undefined): boolean {
  return role === 'owner' || role === 'manager';
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateSalt(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint8Array(16);
    crypto.getRandomValues(buf);
    return bytesToHex(buf);
  }
  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
}

/** Generate a family-friendly unique 6-digit numeric access code */
export function generateAccessCode(length = 6): string {
  const digits = '0123456789';
  let result = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint8Array(length);
    crypto.getRandomValues(buf);
    for (let i = 0; i < length; i++) {
      // Avoid leading zero so codes read cleanly
      const idx = i === 0 ? 1 + (buf[i] % 9) : buf[i] % 10;
      result += digits[idx];
    }
    return result;
  }
  for (let i = 0; i < length; i++) {
    result += i === 0 ? String(1 + Math.floor(Math.random() * 9)) : String(Math.floor(Math.random() * 10));
  }
  return result;
}

/** Generate a cryptographically strong one-time invite token for shareable links */
export function generateInviteToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint8Array(20);
    crypto.getRandomValues(buf);
    return bytesToHex(buf);
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
}

/** Build a shareable invite link using the URL hash so the token never hits server logs */
export function buildInviteShareUrl(rawToken: string, memberName: string, role: AccessRole): string {
  if (typeof window === 'undefined') return '';
  const base = `${window.location.origin}${window.location.pathname}`;
  const params = new URLSearchParams({
    invite: rawToken,
    name: memberName,
    role,
  });
  return `${base}#${params.toString()}`;
}

/** Parse and immediately clean any #invite=... fragment from the URL bar */
export function consumeInviteTokenFromUrl(): {
  token: string;
  name?: string;
  role?: AccessRole;
} | null {
  if (typeof window === 'undefined') return null;
  const rawHash = window.location.hash;
  if (!rawHash || !rawHash.includes('invite=')) return null;
  try {
    const params = new URLSearchParams(rawHash.replace(/^#/, ''));
    const token = params.get('invite')?.trim();
    if (!token) return null;
    const name = params.get('name')?.trim() || undefined;
    const rawRole = params.get('role');
    const role: AccessRole | undefined =
      rawRole === 'owner' || rawRole === 'manager' || rawRole === 'viewer' ? rawRole : undefined;

    // Immediately strip token from URL so it isn't leaked via browser history or screenshots
    const cleanUrl = `${window.location.pathname}${window.location.search}`;
    window.history.replaceState(null, '', cleanUrl);
    return { token, name, role };
  } catch {
    return null;
  }
}

/** Fallback non-WebCrypto deterministic digest strictly for restricted contexts */
function fallbackHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

export async function hashAccessCode(code: string, salt: string): Promise<string> {
  const normalized = code.trim();
  const payload = `${salt}:${normalized}`;
  if (
    typeof crypto !== 'undefined' &&
    crypto.subtle &&
    typeof crypto.subtle.digest === 'function' &&
    typeof TextEncoder !== 'undefined'
  ) {
    const data = new TextEncoder().encode(payload);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return bytesToHex(new Uint8Array(digest));
  }
  return fallbackHash(payload);
}

/** Constant-time string compare to avoid timing hints */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function loadAccessConfig(): AccessConfig {
  if (typeof window === 'undefined') return DEFAULT_CONFIG;
  try {
    const raw = localStorage.getItem(ACCESS_STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AccessConfig>;
    if (!parsed || !Array.isArray(parsed.users)) return DEFAULT_CONFIG;
    return {
      setupDone: Boolean(parsed.setupDone && parsed.users.length > 0),
      users: parsed.users.filter(
        (u): u is AccessUser =>
          Boolean(u) &&
          typeof u.id === 'string' &&
          typeof u.name === 'string' &&
          typeof u.codeHash === 'string' &&
          typeof u.codeSalt === 'string'
      ),
      invites: Array.isArray(parsed.invites)
        ? parsed.invites.filter(
            (inv): inv is AccessInvite =>
              Boolean(inv) &&
              typeof inv.id === 'string' &&
              typeof inv.userId === 'string' &&
              typeof inv.tokenHash === 'string' &&
              typeof inv.tokenSalt === 'string'
          )
        : [],
      deviceUnlockedUserId:
        typeof parsed.deviceUnlockedUserId === 'string' ? parsed.deviceUnlockedUserId : null,
      unlockedAt: typeof parsed.unlockedAt === 'string' ? parsed.unlockedAt : null,
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function saveAccessConfig(config: AccessConfig): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ACCESS_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage errors
  }
}

export function validateCodeFormat(code: string): string | null {
  const trimmed = code.trim();
  if (trimmed.length < 4) return 'Access code must be at least 4 characters or digits.';
  if (trimmed.length > 20) return 'Access code must be 20 characters or fewer.';
  return null;
}

export async function createAccessUser(
  name: string,
  memberName: string,
  role: AccessRole,
  rawCode: string
): Promise<AccessUser> {
  const salt = generateSalt();
  const codeHash = await hashAccessCode(rawCode, salt);
  return {
    id: `U-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: name.trim(),
    memberName: memberName.trim() || name.trim(),
    role,
    codeSalt: salt,
    codeHash,
    createdAt: new Date().toISOString(),
  };
}

export async function createAccessInvite(
  user: AccessUser
): Promise<{ invite: AccessInvite; rawToken: string; shareUrl: string }> {
  const rawToken = generateInviteToken();
  const tokenSalt = generateSalt();
  const tokenHash = await hashAccessCode(rawToken, tokenSalt);
  const invite: AccessInvite = {
    id: `INV-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId: user.id,
    memberName: user.name,
    role: user.role,
    tokenSalt,
    tokenHash,
    createdAt: new Date().toISOString(),
    usedAt: null,
  };
  return {
    invite,
    rawToken,
    shareUrl: buildInviteShareUrl(rawToken, user.name, user.role),
  };
}

export async function findInviteByToken(
  invites: AccessInvite[],
  rawToken: string
): Promise<AccessInvite | null> {
  const trimmed = rawToken.trim();
  if (!trimmed) return null;
  for (const inv of invites) {
    const h = await hashAccessCode(trimmed, inv.tokenSalt);
    if (safeEqual(h, inv.tokenHash)) {
      return inv;
    }
  }
  return null;
}

export async function verifyUserAccessCode(
  users: AccessUser[],
  rawCode: string,
  preferredUserId?: string
): Promise<AccessUser | null> {
  const trimmed = rawCode.trim();
  if (!trimmed) return null;

  if (preferredUserId) {
    const target = users.find((u) => u.id === preferredUserId);
    if (target) {
      const h = await hashAccessCode(trimmed, target.codeSalt);
      if (safeEqual(h, target.codeHash)) return target;
      return null;
    }
  }

  for (const user of users) {
    const h = await hashAccessCode(trimmed, user.codeSalt);
    if (safeEqual(h, user.codeHash)) {
      return user;
    }
  }
  return null;
}
