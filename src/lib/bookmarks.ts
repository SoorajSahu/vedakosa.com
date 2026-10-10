export interface BookmarkItem {
  id: string;
  bookSlug: string;
  chapterNum: string;
  unit?: string;
  ref: string;
  title?: string;
  snippet?: string;
  path: string;
  timestamp: number;
}

export interface StarredHighlightItem {
  id: string;
  unitId?: string;
  ref: string;
  text: string;
  type?: 'verse' | 'translation' | 'quote' | 'purport';
  note?: string;
  path: string;
  timestamp: number;
}

const BOOKMARKS_KEY = 'vedic_bookmarks';
const STARRED_KEY = 'vedic_starred_highlights';
const LAST_READ_KEY = 'vedic_last_read';

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof localStorage !== 'undefined';
}

function cleanPath(p?: string): string {
  if (!p) return '';
  return p.split('?')[0].replace(/\/+$/, '').toLowerCase();
}

const DEFAULT_INITIAL_BOOKMARK: BookmarkItem = {
  id: 'bg-1-1',
  bookSlug: 'bg',
  chapterNum: '1',
  unit: '1',
  ref: 'Bhagavad-gītā 1.1',
  title: 'TEXT 1 (Chapter 1: Observing the Armies)',
  snippet: 'Dhṛtarāṣṭra said: O Sañjaya, after assembling in the place of pilgrimage at Kurukṣetra, what did my sons and the sons of Pāṇḍu do, being desirous to fight?',
  path: '/library/bg/1/1',
  timestamp: Date.now()
};

export function getBookmarks(): BookmarkItem[] {
  if (!isBrowser()) return [];
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (!raw || raw === '[]') {
      if (!localStorage.getItem('vedic_bookmarks_explicit_clear')) {
        const initialList = [DEFAULT_INITIAL_BOOKMARK];
        try {
          localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(initialList));
        } catch (e) {}
        return initialList;
      }
      return [];
    }
    return JSON.parse(raw);
  } catch (e) {
    return [];
  }
}

export function addBookmark(item: BookmarkItem): void {
  if (!isBrowser()) return;
  try {
    localStorage.removeItem('vedic_bookmarks_explicit_clear');
    const normPath = cleanPath(item.path);
    const list = getBookmarks().filter(
      (b) => b.id !== item.id && cleanPath(b.path) !== normPath
    );
    list.unshift({ ...item, timestamp: Date.now() });
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(list));
    window.dispatchEvent(new CustomEvent('vedic-bookmarks-updated', { detail: list }));
  } catch (e) {}
}

export function removeBookmark(idOrPath: string, optionalPath?: string): void {
  if (!isBrowser()) return;
  try {
    const norm1 = cleanPath(idOrPath);
    const norm2 = optionalPath ? cleanPath(optionalPath) : '';
    const list = getBookmarks().filter((b) => {
      const bNorm = cleanPath(b.path);
      if (b.id === idOrPath || (norm1 && bNorm === norm1)) return false;
      if (optionalPath && (b.id === optionalPath || (norm2 && bNorm === norm2))) return false;
      return true;
    });
    if (list.length === 0) {
      localStorage.setItem('vedic_bookmarks_explicit_clear', 'true');
    }
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(list));
    window.dispatchEvent(new CustomEvent('vedic-bookmarks-updated', { detail: list }));
  } catch (e) {}
}

export function isBookmarked(idOrPath: string): boolean {
  if (!idOrPath) return false;
  const norm = cleanPath(idOrPath);
  return getBookmarks().some(
    (b) => b.id === idOrPath || (norm && cleanPath(b.path) === norm)
  );
}

export function toggleBookmark(item: BookmarkItem): boolean {
  if (isBookmarked(item.id) || isBookmarked(item.path)) {
    removeBookmark(item.id, item.path);
    return false;
  } else {
    addBookmark(item);
    return true;
  }
}

export function getStarred(): StarredHighlightItem[] {
  if (!isBrowser()) return [];
  try {
    const raw = localStorage.getItem(STARRED_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

export function addStarred(item: StarredHighlightItem): void {
  if (!isBrowser()) return;
  try {
    const list = getStarred().filter((s) => {
      if (s.id === item.id) return false;
      if (item.unitId && s.unitId === item.unitId) return false;
      return true;
    });
    list.unshift({ ...item, timestamp: Date.now() });
    localStorage.setItem(STARRED_KEY, JSON.stringify(list));
    window.dispatchEvent(new CustomEvent('vedic-starred-updated', { detail: list }));
  } catch (e) {}
}

export function removeStarred(idOrUnitId: string): void {
  if (!isBrowser()) return;
  try {
    const list = getStarred().filter((s) => s.id !== idOrUnitId && s.unitId !== idOrUnitId);
    localStorage.setItem(STARRED_KEY, JSON.stringify(list));
    window.dispatchEvent(new CustomEvent('vedic-starred-updated', { detail: list }));
  } catch (e) {}
}

export function isStarred(idOrUnitId: string): boolean {
  if (!idOrUnitId) return false;
  return getStarred().some((s) => s.id === idOrUnitId || s.unitId === idOrUnitId);
}

export function getLastRead(): { path: string; ref: string; title: string; timestamp: number } | null {
  if (!isBrowser()) return null;
  try {
    const raw = localStorage.getItem(LAST_READ_KEY);
    if (raw) return JSON.parse(raw);
    return {
      path: '/library/bg/1/1',
      ref: 'Bhagavad-gītā 1.1',
      title: 'Chapter 1, Verse 1',
      timestamp: Date.now()
    };
  } catch (e) {
    return {
      path: '/library/bg/1/1',
      ref: 'Bhagavad-gītā 1.1',
      title: 'Chapter 1, Verse 1',
      timestamp: Date.now()
    };
  }
}

export function addDefaultInitialBookmark(): void {
  addBookmark(DEFAULT_INITIAL_BOOKMARK);
}

export function clearBookmarks(): void {
  if (!isBrowser()) return;
  try {
    localStorage.setItem('vedic_bookmarks_explicit_clear', 'true');
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify([]));
    window.dispatchEvent(new CustomEvent('vedic-bookmarks-updated', { detail: [] }));
  } catch (e) {}
}

export function setLastRead(path: string, ref: string, title: string): void {
  if (!isBrowser()) return;
  try {
    localStorage.setItem(
      LAST_READ_KEY,
      JSON.stringify({ path, ref, title, timestamp: Date.now() })
    );
  } catch (e) {}
}
