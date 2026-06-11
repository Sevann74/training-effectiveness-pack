// Bookmark utilities — persist learner's position across sessions

const BOOKMARK_KEY_PREFIX = 'authoring-tool:bookmark:';

export interface Bookmark {
  screenIndex: number;
  screenId: string;
  timestamp: number;
}

export function saveBookmark(projectId: string, bookmark: Bookmark): void {
  try {
    localStorage.setItem(BOOKMARK_KEY_PREFIX + projectId, JSON.stringify(bookmark));
  } catch (e) {
    console.warn('Failed to save bookmark', e);
  }
}

export function getBookmark(projectId: string): Bookmark | null {
  try {
    const raw = localStorage.getItem(BOOKMARK_KEY_PREFIX + projectId);
    if (!raw) return null;
    return JSON.parse(raw) as Bookmark;
  } catch (e) {
    console.warn('Failed to read bookmark', e);
    return null;
  }
}

export function clearBookmark(projectId: string): void {
  try {
    localStorage.removeItem(BOOKMARK_KEY_PREFIX + projectId);
  } catch (e) {
    console.warn('Failed to clear bookmark', e);
  }
}
