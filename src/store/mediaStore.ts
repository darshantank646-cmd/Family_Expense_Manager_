import morningImg from '../assets/images/hero_morning_home_1798704949770.jpg';
import afternoonImg from '../assets/images/hero_afternoon_sky_1798704948883.jpg';
import eveningImg from '../assets/images/hero_evening_calm_1798704949610.jpg';

export type TimePeriod = 'morning' | 'afternoon' | 'evening' | 'night';

export interface BannerImage {
  id: string;
  name: string;
  dataUrl: string;
  addedAt: string;
}

export interface BannerPrefs {
  /** 'default' uses the built-in time-of-day images; 'custom' uses uploaded photos */
  mode: 'default' | 'custom';
  /** Specific image id to pin, or 'rotate' to cycle through all uploaded images */
  selectedId: string | 'rotate';
  /** Rotation interval in seconds when mode === 'custom' and selectedId === 'rotate' */
  rotateSeconds: number;
}

export const DEFAULT_BANNER_IMAGES: Record<
  TimePeriod,
  { url: string; label: string; alt: string }
> = {
  morning: {
    url: morningImg,
    label: 'Morning Home',
    alt: 'Peaceful sunlit family home veranda under a soft morning sky',
  },
  afternoon: {
    url: afternoonImg,
    label: 'Afternoon Sky',
    alt: 'Calm residential greenery under a bright blue afternoon sky',
  },
  evening: {
    url: eveningImg,
    label: 'Evening Horizon',
    alt: 'Quiet neighborhood skyline at twilight beneath a deep indigo sky',
  },
  night: {
    url: eveningImg,
    label: 'Night Calm',
    alt: 'Tranquil deep-blue night horizon with warm distant home lights',
  },
};

export function getTimePeriod(date: Date = new Date()): TimePeriod {
  const hr = date.getHours();
  if (hr >= 5 && hr < 12) return 'morning';
  if (hr >= 12 && hr < 17) return 'afternoon';
  if (hr >= 17 && hr < 21) return 'evening';
  return 'night';
}

export function getGreetingForPeriod(period: TimePeriod): string {
  switch (period) {
    case 'morning':
      return 'Good Morning';
    case 'afternoon':
      return 'Good Afternoon';
    case 'evening':
      return 'Good Evening';
    case 'night':
      return 'Good Night';
  }
}

const MEDIA_DB_NAME = 'FamilyExpenseManagerMediaDB';
const MEDIA_DB_VERSION = 1;
const MEDIA_STORE = 'banners';
const PREFS_LS_KEY = 'fem_banner_prefs_v1';
const FALLBACK_IMAGES_LS_KEY = 'fem_banner_images_fallback_v1';
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB raw upload limit before compression
const MAX_IMAGES = 15;

const DEFAULT_PREFS: BannerPrefs = {
  mode: 'default',
  selectedId: 'rotate',
  rotateSeconds: 12,
};

function openMediaDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(MEDIA_DB_NAME, MEDIA_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(MEDIA_STORE)) {
        db.createObjectStore(MEDIA_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open media DB'));
  });
}

export function loadBannerPrefs(): BannerPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = localStorage.getItem(PREFS_LS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<BannerPrefs>;
    return {
      mode: parsed.mode === 'custom' ? 'custom' : 'default',
      selectedId:
        typeof parsed.selectedId === 'string' && parsed.selectedId.trim()
          ? parsed.selectedId
          : 'rotate',
      rotateSeconds:
        typeof parsed.rotateSeconds === 'number' && parsed.rotateSeconds >= 4
          ? parsed.rotateSeconds
          : 12,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveBannerPrefs(prefs: BannerPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PREFS_LS_KEY, JSON.stringify(prefs));
    window.dispatchEvent(new CustomEvent('fem:banner-updated'));
  } catch {
    // ignore storage errors
  }
}

export async function loadCustomBanners(): Promise<BannerImage[]> {
  try {
    const db = await openMediaDB();
    const list = await new Promise<BannerImage[]>((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE, 'readonly');
      const req = tx.objectStore(MEDIA_STORE).getAll();
      req.onsuccess = () => resolve((req.result as BannerImage[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return list.sort((a, b) => a.addedAt.localeCompare(b.addedAt));
  } catch {
    try {
      const raw = localStorage.getItem(FALLBACK_IMAGES_LS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as BannerImage[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
}

export async function saveCustomBanner(img: BannerImage): Promise<void> {
  try {
    const db = await openMediaDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE, 'readwrite');
      tx.objectStore(MEDIA_STORE).put(img);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    window.dispatchEvent(new CustomEvent('fem:banner-updated'));
    return;
  } catch {
    // fallback to localStorage
  }

  try {
    const existing = await loadCustomBanners();
    const next = [...existing.filter((x) => x.id !== img.id), img];
    localStorage.setItem(FALLBACK_IMAGES_LS_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('fem:banner-updated'));
  } catch {
    throw new Error('Browser storage is full. Try removing an older image first.');
  }
}

export async function deleteCustomBanner(id: string): Promise<void> {
  try {
    const db = await openMediaDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE, 'readwrite');
      tx.objectStore(MEDIA_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    try {
      const raw = localStorage.getItem(FALLBACK_IMAGES_LS_KEY);
      if (raw) {
        const list = (JSON.parse(raw) as BannerImage[]).filter((x) => x.id !== id);
        localStorage.setItem(FALLBACK_IMAGES_LS_KEY, JSON.stringify(list));
      }
    } catch {
      // ignore
    }
  }
  window.dispatchEvent(new CustomEvent('fem:banner-updated'));
}

export async function clearCustomBanners(): Promise<void> {
  try {
    const db = await openMediaDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE, 'readwrite');
      tx.objectStore(MEDIA_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    try {
      localStorage.removeItem(FALLBACK_IMAGES_LS_KEY);
    } catch {
      // ignore
    }
  }
  saveBannerPrefs({ ...DEFAULT_PREFS, mode: 'default' });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function compressImageDataUrl(rawDataUrl: string, maxWidth = 1600, quality = 0.82): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const targetW = Math.max(1, Math.round(img.width * scale));
      const targetH = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);
      try {
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

/** Validate, compress, and store multiple selected banner images */
export async function uploadBannerFiles(
  files: FileList | File[],
  existingCount: number
): Promise<{ added: BannerImage[]; errors: string[] }> {
  const list = Array.from(files);
  const added: BannerImage[] = [];
  const errors: string[] = [];

  let remainingSlots = Math.max(0, MAX_IMAGES - existingCount);

  for (const file of list) {
    if (remainingSlots <= 0) {
      errors.push(`Maximum ${MAX_IMAGES} custom images allowed.`);
      break;
    }
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      errors.push(`${file.name}: unsupported file type (use JPG, PNG, WebP, or GIF).`);
      continue;
    }
    if (file.size > MAX_FILE_BYTES) {
      errors.push(`${file.name}: exceeds 10 MB limit.`);
      continue;
    }

    try {
      const rawUrl = await readFileAsDataUrl(file);
      const dataUrl =
        file.type === 'image/gif' ? rawUrl : await compressImageDataUrl(rawUrl, 1600, 0.84);
      const cleanName = file.name.replace(/\.[^/.]+$/, '').slice(0, 60) || 'Family banner';
      const item: BannerImage = {
        id: `bn-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: cleanName,
        dataUrl,
        addedAt: new Date().toISOString(),
      };
      await saveCustomBanner(item);
      added.push(item);
      remainingSlots--;
    } catch (err) {
      errors.push(
        err instanceof Error ? `${file.name}: ${err.message}` : `${file.name}: upload failed.`
      );
    }
  }

  return { added, errors };
}

/** Validate image URLs so only safe local/bundled/data-image URLs render in <img src> */
export function isSafeImageUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/') || url.startsWith('./')) return true;
  if (url.startsWith('data:image/')) return true;
  if (url.startsWith('https://') || url.startsWith('http://')) return true;
  return false;
}
