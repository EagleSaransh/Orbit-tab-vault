// Orbit — popup UI: manage folders and the tabs inside them.

import { load, save, COLORS, EMOJIS, makeFolder, addTabs, isSavable } from '../lib/store.js';

const app = document.getElementById('app');
const toastEl = document.getElementById('toast');

let state = { folders: [], settings: {} };
let view = { name: 'list', id: null }; // 'list' | 'folder' | 'settings'
let editor = null; // { mode: 'new' | 'edit', id?, name, emoji, color, tabs? }
let shortcut = '';

/* ---------- small helpers ---------- */

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const colorOf = (name) => COLORS[name] || COLORS.blue;
const favicon = (url) => `${chrome.runtime.getURL('/_favicon/')}?pageUrl=${encodeURIComponent(url)}&size=32`;
const hostOf = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '') || url;
  } catch {
    return url;
  }
};
const currentFolder = () => state.folders.find((f) => f.id === view.id);

function toast(message) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  toastEl.replaceChildren(el);
  setTimeout(() => el.remove(), 2000);
}

async function persist() {
  await save(state);
}

/* ---------- icons ---------- */

const svg = (inner) =>
  `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

const ICON = {
  play: svg('<path d="M7 5v14l12-7z" fill="currentColor" stroke="none"/>'),
  sliders: svg('<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>'),
  wheel: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v6M12 15v6M3 12h6M15 12h6"/>'),
  back: svg('<path d="M15 18l-6-6 6-6"/>'),
  edit: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
  trash: svg('<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  up: svg('<path d="M6 15l6-6 6 6"/>'),
  down: svg('<path d="M6 9l6 6 6-6"/>'),
  x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
};

const LOGO = `<svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6f86ff"/><stop offset="1" stop-color="#b07cff"/></linearGradient></defs><rect width="32" height="32" rx="9" fill="url(#lg)"/><circle cx="16" cy="16" r="8.5" fill="none" stroke="#fff" stroke-width="2.4"/><circle cx="16" cy="16" r="2.3" fill="#fff"/><circle cx="22" cy="10" r="3" fill="#ffd666" stroke="#8a7dff" stroke-width="1.4"/></svg>`;

const EMPTY_ART = `<svg viewBox="0 0 96 96" aria-hidden="true"><defs><linearGradient id="eg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6f86ff"/><stop offset="1" stop-color="#b07cff"/></linearGradient></defs><circle cx="48" cy="48" r="30" fill="none" stroke="url(#eg)" stroke-width="3" stroke-dasharray="3 7" stroke-linecap="round"/><circle cx="48" cy="48" r="9" fill="url(#eg)"/><circle cx="72" cy="30" r="6" fill="#ffd666"/><circle cx="22" cy="62" r="4" fill="#4fd1a1"/></svg>`;

const chip = (f) => `<span class="chip" style="--c:${colorOf(f.color)}">${esc(f.emoji || '📁')}</span>`;

/* ---------- views ---------- */

function listView() {
  const cards = state.folders
    .map(
      (f) => `
      <div class="card" role="button" tabindex="0" data-act="view-folder" data-id="${esc(f.id)}" style="--c:${colorOf(f.color)}">
        ${chip(f)}
        <div class="meta">
          <div class="name">${esc(f.name)}</div>
          <div class="sub">${plural(f.tabs.length, 'tab')}</div>
        </div>
        <button class="play" data-act="open-folder" data-id="${esc(f.id)}" title="Open all tabs" aria-label="Open ${esc(f.name)}" ${f.tabs.length ? '' : 'disabled'}>${ICON.play}</button>
      </div>`,
    )
    .join('');

  const empty = `
    <div class="empty">
      ${EMPTY_ART}
      <h2>Your vault is empty</h2>
      <p>Make a folder, then drop in the tabs you open every day.</p>
    </div>`;

  const keys = shortcut
    ? shortcut.split('+').map((k) => `<kbd>${esc(k)}</kbd>`).join('')
    : '<span class="muted">not set</span>';

  return `
    <header class="top">
      <div class="brand">${LOGO}<span>Orbit</span></div>
      <div class="spacer"></div>
      <button class="icon" data-act="wheel" title="Open the wheel" aria-label="Open the wheel">${ICON.wheel}</button>
      <button class="icon" data-act="settings" title="Settings" aria-label="Settings">${ICON.sliders}</button>
    </header>
    <main class="scroll">
      <div class="actions">
        <button class="btn primary block" data-act="new">${ICON.plus} New folder</button>
        <button class="btn block" data-act="save-window" title="Save every tab in this window as a new folder">Save this window</button>
      </div>
      ${state.folders.length ? cards : empty}
    </main>
    <footer class="foot">
      <span>Wheel ${keys}</span>
      <span>Address bar <kbd>orbit</kbd> + Space</span>
    </footer>`;
}

function folderView() {
  const f = currentFolder();
  if (!f) {
    view = { name: 'list', id: null };
    return listView();
  }
  const idx = state.folders.indexOf(f);
  const rows = f.tabs
    .map(
      (t, i) => `
      <li class="tab">
        <img class="fav" src="${esc(favicon(t.url))}" alt="" />
        <div class="t">
          <div class="title" title="${esc(t.title)}">${esc(t.title)}</div>
          <div class="host">${esc(hostOf(t.url))}</div>
        </div>
        <button class="icon sm" data-act="remove-tab" data-i="${i}" title="Remove from folder" aria-label="Remove ${esc(t.title)}">${ICON.x}</button>
      </li>`,
    )
    .join('');

  return `
    <header class="top">
      <button class="icon" data-act="back" title="Back" aria-label="Back">${ICON.back}</button>
      <div class="titleblock">${chip(f)}<h1>${esc(f.name)}</h1></div>
      <button class="icon sm" data-act="move-up" title="Move earlier on the wheel" aria-label="Move earlier" ${idx === 0 ? 'disabled' : ''}>${ICON.up}</button>
      <button class="icon sm" data-act="move-down" title="Move later on the wheel" aria-label="Move later" ${idx === state.folders.length - 1 ? 'disabled' : ''}>${ICON.down}</button>
      <button class="icon sm" data-act="edit-folder" title="Rename / restyle" aria-label="Edit folder">${ICON.edit}</button>
      <button class="icon sm danger" data-act="delete-folder" title="Delete folder" aria-label="Delete folder">${ICON.trash}</button>
    </header>
    <main class="scroll">
      <div class="actions">
        <button class="btn primary block" data-act="open-folder" data-id="${esc(f.id)}" ${f.tabs.length ? '' : 'disabled'}>${ICON.play} Open all${f.tabs.length ? ` (${f.tabs.length})` : ''}</button>
      </div>
      <div class="actions">
        <button class="btn sm block" data-act="add-tab">${ICON.plus} This tab</button>
        <button class="btn sm block" data-act="add-window">${ICON.plus} All tabs in window</button>
      </div>
      ${
        f.tabs.length
          ? `<ul class="tabs">${rows}</ul>`
          : `<div class="empty"><p>No tabs yet. Open a page and press <b>This tab</b>.</p></div>`
      }
    </main>`;
}

function settingsView() {
  const s = state.settings;
  const options = [`<option value="">Nothing</option>`]
    .concat(
      state.folders.map(
        (f) => `<option value="${esc(f.id)}" ${s.startupFolderId === f.id ? 'selected' : ''}>${esc(f.name)}</option>`,
      ),
    )
    .join('');
  const keys = shortcut || 'Not set';

  return `
    <header class="top">
      <button class="icon" data-act="back" title="Back" aria-label="Back">${ICON.back}</button>
      <div class="titleblock"><h1>Settings</h1></div>
    </header>
    <main class="scroll">
      <div class="group">
        <label class="setrow">
          <div class="grow"><div class="t">Group opened tabs</div><div class="d">Open a folder as a named, coloured tab group</div></div>
          <span class="switch"><input type="checkbox" data-setting="groupTabs" ${s.groupTabs ? 'checked' : ''} /><i></i></span>
        </label>
        <label class="setrow">
          <div class="grow"><div class="t">Open in a new window</div><div class="d">Keep your current window untouched</div></div>
          <span class="switch"><input type="checkbox" data-setting="newWindow" ${s.newWindow ? 'checked' : ''} /><i></i></span>
        </label>
        <label class="setrow">
          <div class="grow"><div class="t">Open when Chrome starts</div><div class="d">Pick a folder to launch automatically</div></div>
          <select data-setting="startupFolderId" aria-label="Folder to open at startup">${options}</select>
        </label>
      </div>
      <div class="group">
        <div class="setrow" style="cursor:default">
          <div class="grow"><div class="t">Wheel shortcut</div><div class="d">${esc(keys)}</div></div>
          <button class="btn sm" data-act="shortcuts">Change</button>
        </div>
        <div class="setrow" style="cursor:default">
          <div class="grow"><div class="t">Backup</div><div class="d">Export or import your folders as JSON</div></div>
          <button class="btn sm" data-act="export">Export</button>
          <button class="btn sm" data-act="import">Import</button>
          <input id="import-file" type="file" accept="application/json,.json" hidden />
        </div>
      </div>
    </main>`;
}

function editorSheet() {
  const e = editor;
  const emojis = EMOJIS.map(
    (em) => `<button type="button" class="em ${em === e.emoji ? 'sel' : ''}" data-act="ed-emoji" data-v="${em}" aria-label="Icon ${em}">${em}</button>`,
  ).join('');
  const swatches = Object.entries(COLORS)
    .map(
      ([name, hex]) =>
        `<button type="button" class="sw ${name === e.color ? 'sel' : ''}" data-act="ed-color" data-v="${name}" style="--c:${hex}" aria-label="${name}" title="${name}"></button>`,
    )
    .join('');

  return `
    <div class="scrim" data-act="ed-cancel"></div>
    <form class="sheet" id="ed-form" autocomplete="off">
      <h2>${e.mode === 'new' ? 'New folder' : 'Edit folder'}</h2>
      <div class="field">
        <label class="lbl" for="ed-name">Name</label>
        <input id="ed-name" type="text" maxlength="40" placeholder="Study, Work, Morning reads…" value="${esc(e.name)}" />
      </div>
      <div class="field"><span class="lbl">Icon</span><div class="emojis">${emojis}</div></div>
      <div class="field"><span class="lbl">Colour</span><div class="swatches">${swatches}</div></div>
      ${e.tabs ? `<div class="note">Includes ${plural(e.tabs.length, 'tab')} from this window.</div>` : ''}
      <div class="row">
        <button type="button" class="btn" data-act="ed-cancel">Cancel</button>
        <button type="submit" class="btn primary">${e.mode === 'new' ? 'Create' : 'Save'}</button>
      </div>
    </form>`;
}

function render() {
  const html = view.name === 'settings' ? settingsView() : view.name === 'folder' ? folderView() : listView();
  app.innerHTML = html + (editor ? editorSheet() : '');
}

function openEditor(next) {
  editor = { name: '', emoji: EMOJIS[0], color: 'blue', ...next };
  render();
  const input = document.getElementById('ed-name');
  input?.focus();
  input?.select();
}

/* ---------- actions ---------- */

async function windowTabs() {
  const tabs = await chrome.tabs.query({ currentWindow: true });
  return tabs.filter((t) => isSavable(t.url));
}

async function importBackup(file) {
  try {
    const data = JSON.parse(await file.text());
    const incoming = Array.isArray(data.folders) ? data.folders : [];
    let count = 0;
    for (const f of incoming) {
      if (!f || typeof f.name !== 'string') continue;
      const tabs = (Array.isArray(f.tabs) ? f.tabs : [])
        .filter((t) => t && typeof t.url === 'string' && isSavable(t.url))
        .map((t) => ({ url: t.url, title: String(t.title || t.url) }));
      state.folders.push(
        makeFolder({
          name: f.name.slice(0, 40),
          color: COLORS[f.color] ? f.color : 'blue',
          emoji: typeof f.emoji === 'string' && f.emoji ? [...f.emoji].slice(0, 4).join('') : '📁',
          tabs,
        }),
      );
      count++;
    }
    await persist();
    render();
    toast(count ? `Imported ${plural(count, 'folder')}` : 'Nothing to import');
  } catch {
    toast('That file is not a valid Orbit backup');
  }
}

function exportBackup() {
  const payload = { app: 'orbit', version: 1, folders: state.folders, settings: state.settings };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `orbit-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function openFolder(id) {
  const res = await chrome.runtime.sendMessage({ type: 'openFolder', id });
  if (res?.ok) window.close();
  else toast(res?.error || 'Could not open that folder');
}

app.addEventListener('click', async (event) => {
  const el = event.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;

  switch (act) {
    case 'new':
      return openEditor({ mode: 'new' });

    case 'save-window': {
      const tabs = await windowTabs();
      if (!tabs.length) return toast('No savable tabs in this window');
      return openEditor({ mode: 'new', tabs });
    }

    case 'view-folder':
      view = { name: 'folder', id: el.dataset.id };
      return render();

    case 'open-folder':
      return openFolder(el.dataset.id);

    case 'back':
      view = { name: 'list', id: null };
      return render();

    case 'settings':
      view = { name: 'settings', id: null };
      return render();

    case 'wheel':
      await chrome.runtime.sendMessage({ type: 'showWheel' });
      return window.close();

    case 'shortcuts':
      return chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });

    case 'export':
      return exportBackup();

    case 'import':
      return document.getElementById('import-file').click();

    case 'add-tab': {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const added = tab ? addTabs(currentFolder(), [tab]) : 0;
      if (added) await persist();
      render();
      return toast(added ? 'Tab added' : 'Already in this folder, or not savable');
    }

    case 'add-window': {
      const added = addTabs(currentFolder(), await windowTabs());
      if (added) await persist();
      render();
      return toast(added ? `Added ${plural(added, 'tab')}` : 'Nothing new to add');
    }

    case 'remove-tab':
      currentFolder().tabs.splice(Number(el.dataset.i), 1);
      await persist();
      return render();

    case 'move-up':
    case 'move-down': {
      const i = state.folders.indexOf(currentFolder());
      const j = act === 'move-up' ? i - 1 : i + 1;
      if (j < 0 || j >= state.folders.length) return;
      [state.folders[i], state.folders[j]] = [state.folders[j], state.folders[i]];
      await persist();
      return render();
    }

    case 'edit-folder': {
      const f = currentFolder();
      return openEditor({ mode: 'edit', id: f.id, name: f.name, emoji: f.emoji, color: f.color });
    }

    case 'delete-folder': {
      const f = currentFolder();
      if (!confirm(`Delete “${f.name}” and its ${plural(f.tabs.length, 'saved tab')}?`)) return;
      state.folders = state.folders.filter((x) => x.id !== f.id);
      if (state.settings.startupFolderId === f.id) state.settings.startupFolderId = '';
      await persist();
      view = { name: 'list', id: null };
      return render();
    }

    case 'ed-emoji':
      editor.emoji = el.dataset.v;
      return app.querySelectorAll('.em').forEach((b) => b.classList.toggle('sel', b === el));

    case 'ed-color':
      editor.color = el.dataset.v;
      return app.querySelectorAll('.sw').forEach((b) => b.classList.toggle('sel', b === el));

    case 'ed-cancel':
      editor = null;
      return render();
  }
});

app.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!editor) return;
  const name = document.getElementById('ed-name').value;

  if (editor.mode === 'new') {
    const folder = makeFolder({ name, color: editor.color, emoji: editor.emoji });
    if (editor.tabs) addTabs(folder, editor.tabs);
    state.folders.push(folder);
    view = { name: 'folder', id: folder.id };
  } else {
    const folder = state.folders.find((f) => f.id === editor.id);
    if (folder) Object.assign(folder, { name: name.trim() || folder.name, color: editor.color, emoji: editor.emoji });
  }
  editor = null;
  await persist();
  render();
});

app.addEventListener('change', async (event) => {
  const t = event.target;
  if (t.id === 'import-file' && t.files?.[0]) return importBackup(t.files[0]);
  const key = t.dataset?.setting;
  if (!key) return;
  state.settings[key] = t.type === 'checkbox' ? t.checked : t.value;
  await persist();
  toast('Saved');
});

// Cards are div[role=button]: make Enter / Space behave like a click.
app.addEventListener('keydown', (event) => {
  if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('.card')) {
    event.preventDefault();
    event.target.click();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && editor) {
    editor = null;
    render();
  }
});

// Hide favicons that fail to load instead of showing a broken-image icon.
document.addEventListener(
  'error',
  (event) => {
    if (event.target.tagName === 'IMG') event.target.classList.add('broken');
  },
  true,
);

/* ---------- boot ---------- */

(async function init() {
  state = await load();
  try {
    const commands = await chrome.commands.getAll();
    shortcut = commands.find((c) => c.name === 'open-wheel')?.shortcut || '';
  } catch {
    /* shortcut display is optional */
  }
  render();
})();
