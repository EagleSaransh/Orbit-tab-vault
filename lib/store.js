// Orbit — storage helpers shared by the popup and the background worker.

export const COLORS = {
  blue: '#5b8cff',
  purple: '#a06bff',
  pink: '#ff6bb0',
  red: '#ff6b6b',
  orange: '#ff9f5b',
  yellow: '#ffd25b',
  green: '#4fd1a1',
  cyan: '#4cc9e8',
  grey: '#9aa4b2',
};

export const EMOJIS = ['📁', '💼', '📚', '🎧', '🛒', '🧪', '🎮', '✈️', '💡', '🔧', '📰', '🌱', '🎬', '💬', '🏠', '⭐'];

export const DEFAULT_SETTINGS = {
  groupTabs: true, // open a folder as a named, coloured Chrome tab group
  newWindow: false, // open a folder in a fresh window instead of the current one
  startupFolderId: '', // folder to open automatically when Chrome starts ('' = none)
};

const KEY = 'orbit';

export const uid = () => crypto.randomUUID().slice(0, 8);

/** Pages that make no sense to save (new tab page, blank pages, extension pages, devtools). */
export function isSavable(url) {
  if (!url) return false;
  return !/^(about:|chrome:\/\/newtab|chrome-extension:|devtools:|view-source:)/i.test(url);
}

export async function load() {
  const data = (await chrome.storage.local.get(KEY))[KEY] || {};
  return {
    folders: Array.isArray(data.folders) ? data.folders : [],
    settings: { ...DEFAULT_SETTINGS, ...(data.settings || {}) },
  };
}

export async function save(state) {
  await chrome.storage.local.set({ [KEY]: state });
}

export function makeFolder({ name, color = 'blue', emoji = '📁', tabs = [] }) {
  return {
    id: uid(),
    name: (name || '').trim() || 'Untitled',
    color,
    emoji,
    tabs,
    createdAt: Date.now(),
  };
}

/** Add Chrome tab objects to a folder, skipping duplicates and unsavable pages. Returns how many were added. */
export function addTabs(folder, tabs) {
  const have = new Set(folder.tabs.map((t) => t.url));
  let added = 0;
  for (const tab of tabs) {
    if (!isSavable(tab.url) || have.has(tab.url)) continue;
    folder.tabs.push({ url: tab.url, title: tab.title || tab.url });
    have.add(tab.url);
    added++;
  }
  return added;
}
