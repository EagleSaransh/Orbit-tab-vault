// Orbit — background service worker.
// Opens folders, listens for the keyboard shortcut and the "orbit" address-bar keyword,
// and shows the wheel (as an overlay on the page, or in a small window on pages Chrome won't let us touch).

import { load, COLORS } from './lib/store.js';

const WHEEL_URL = chrome.runtime.getURL('wheel.html');

/* ---------- opening a folder ---------- */

async function defaultWindowId() {
  const wins = await chrome.windows.getAll({ windowTypes: ['normal'] });
  return (wins.find((w) => w.focused) ?? wins[wins.length - 1])?.id ?? null;
}

async function openFolder(id, windowId = null) {
  const { folders, settings } = await load();
  const folder = folders.find((f) => f.id === id);
  if (!folder) return { ok: false, error: 'Folder not found' };

  const urls = folder.tabs.map((t) => t.url);
  if (!urls.length) return { ok: false, error: 'Folder is empty' };

  if (windowId == null) windowId = await defaultWindowId();

  const tabIds = [];
  if (settings.newWindow || windowId == null) {
    const win = await chrome.windows.create({ url: urls, focused: true });
    tabIds.push(...win.tabs.map((t) => t.id));
  } else {
    for (const [i, url] of urls.entries()) {
      const tab = await chrome.tabs.create({ windowId, url, active: i === 0 });
      tabIds.push(tab.id);
    }
    await chrome.windows.update(windowId, { focused: true });
  }

  if (settings.groupTabs && tabIds.length) {
    try {
      const groupId = await chrome.tabs.group({ tabIds });
      await chrome.tabGroups.update(groupId, { title: folder.name, color: folder.color, collapsed: false });
    } catch (err) {
      console.warn('Orbit: could not create tab group', err);
    }
  }
  return { ok: true, count: urls.length };
}

/* ---------- the wheel ---------- */

async function openWheelWindow() {
  // Calling this again while the wheel window is open closes it (toggle).
  const open = await chrome.tabs.query({ url: WHEEL_URL });
  if (open.length) {
    await chrome.windows.remove(open[0].windowId);
    return;
  }

  const W = 460;
  const H = 520;
  const opts = { url: WHEEL_URL, type: 'popup', width: W, height: H, focused: true };
  try {
    const last = await chrome.windows.getLastFocused();
    if (last.type === 'normal') {
      await chrome.storage.session.set({ wheelTarget: last.id });
      if (Number.isFinite(last.left) && Number.isFinite(last.width)) {
        opts.left = Math.round(last.left + (last.width - W) / 2);
        opts.top = Math.round(last.top + (last.height - H) / 2);
      }
    }
  } catch {
    /* no window to centre on — let Chrome place it */
  }
  await chrome.windows.create(opts);
}

async function showWheel() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (tab?.id != null) {
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content/wheel.js'] });
      return;
    } catch {
      /* chrome:// pages, the Web Store, PDFs viewers, etc. — fall through to the window */
    }
  }
  await openWheelWindow();
}

chrome.commands.onCommand.addListener((command) => {
  if (command === 'open-wheel') showWheel();
});

/* ---------- messages from the popup and the wheel ---------- */

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    try {
      switch (msg?.type) {
        case 'getFolders': {
          const { folders } = await load();
          sendResponse({
            folders: folders.map((f) => ({ id: f.id, name: f.name, color: f.color, emoji: f.emoji, count: f.tabs.length })),
            palette: COLORS,
          });
          break;
        }
        case 'openFolder': {
          let windowId = null;
          if (sender.url?.startsWith(WHEEL_URL)) {
            // Picked from the fallback wheel window: open into the window the user came from.
            const { wheelTarget } = await chrome.storage.session.get('wheelTarget');
            if (wheelTarget != null) {
              try {
                await chrome.windows.get(wheelTarget);
                windowId = wheelTarget;
              } catch {
                /* that window is gone — use the default */
              }
            }
          } else if (sender.tab) {
            // Picked from the overlay wheel injected into a page.
            windowId = sender.tab.windowId;
          }
          sendResponse(await openFolder(msg.id, windowId));
          break;
        }
        case 'showWheel':
          await showWheel();
          sendResponse({ ok: true });
          break;
        default:
          sendResponse({ ok: false, error: 'Unknown message' });
      }
    } catch (err) {
      console.error('Orbit:', err);
      sendResponse({ ok: false, error: String(err?.message || err) });
    }
  })();
  return true; // keep the channel open for the async response
});

/* ---------- address bar: type "orbit", then Space ---------- */

const escXml = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);

chrome.omnibox.setDefaultSuggestion({
  description: 'Orbit — type a folder name and press Enter to open all its tabs',
});

chrome.omnibox.onInputChanged.addListener(async (text, suggest) => {
  const q = text.trim().toLowerCase();
  const { folders } = await load();
  const hits = folders.filter((f) => !q || f.name.toLowerCase().includes(q));
  suggest(
    hits.slice(0, 8).map((f) => ({
      content: f.id,
      description: `${escXml(f.emoji)} <match>${escXml(f.name)}</match> <dim>· ${f.tabs.length} tab${f.tabs.length === 1 ? '' : 's'}</dim>`,
    })),
  );
});

chrome.omnibox.onInputEntered.addListener(async (text) => {
  const q = text.trim().toLowerCase();
  if (!q) return openWheelWindow();
  const { folders } = await load();
  const name = (f) => f.name.toLowerCase();
  const folder =
    folders.find((f) => f.id === text.trim()) ||
    folders.find((f) => name(f) === q) ||
    folders.find((f) => name(f).startsWith(q)) ||
    folders.find((f) => name(f).includes(q));
  if (folder) await openFolder(folder.id);
  else await openWheelWindow();
});

/* ---------- optional: open a folder when Chrome starts ---------- */

chrome.runtime.onStartup.addListener(async () => {
  const { settings } = await load();
  if (settings.startupFolderId) await openFolder(settings.startupFolderId);
});
