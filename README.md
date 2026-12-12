# Orbit — Tab Vault

Save the tabs you open every day into named folders, then bring them all back with one click, one
address-bar command, or a radial wheel on a keyboard shortcut.

## Features

- **Folders** — as many as you like, each with its own name, icon and colour.
- **One-click restore** — opens every tab in a folder, optionally as a named, coloured Chrome tab group.
- **Wheel** — press `Alt+Shift+O` (change it at `chrome://extensions/shortcuts`) and a wheel of your
  folders appears over the page. Click a slice, press `1`–`9`, or use the arrow keys and `Enter`.
  On pages Chrome blocks extensions from (new tab, `chrome://`), it opens as a small window instead.
- **Address-bar command** — type `orbit`, press Space, then a folder name (or pick from suggestions).
- **Open on startup** — optionally open one folder every time Chrome starts.
- **Backup** — export / import all folders as JSON.
- Everything is stored locally in `chrome.storage.local`. No accounts, no network requests.

## Install (developer mode)

1. Open `chrome://extensions`
2. Turn on **Developer mode** (top right)
3. Click **Load unpacked** and choose this folder (the one containing `manifest.json`)
4. Pin Orbit from the puzzle-piece menu so the icon is always visible

Requires Chrome 116 or newer.

## Using it

| You want to…                     | Do this                                                     |
| -------------------------------- | ----------------------------------------------------------- |
| Create a folder                  | Click the toolbar icon → **New folder**                     |
| Save tabs into it                | Open the folder → **This tab** or **All tabs in window**    |
| Turn the current window into one | Toolbar icon → **Save this window**                         |
| Open a folder                    | Press ▶ on its card, use the wheel, or type `orbit <name>`  |
| Change wheel order               | Open a folder → ▲ / ▼ (the wheel shows the first 12)        |

## Project layout

```
manifest.json        Manifest V3
background.js        Service worker: opening folders, shortcut, omnibox, wheel launcher
lib/store.js         Storage helpers + folder model shared by popup and worker
popup/               Toolbar popup (folder list, folder view, settings, editor)
content/wheel.js     The wheel (shadow-DOM overlay; also used by wheel.html)
wheel.html           Fallback window for pages where the overlay can't be injected
icons/               Extension icons
```

## Ideas for contributors

- Drag-and-drop reordering of folders and tabs
- Sync across devices with `chrome.storage.sync` (mind the per-item size limit)
- Save pinned state and tab-group collapse state
- Firefox port (the wheel and popup are plain JS/CSS)
- Per-folder keyboard shortcuts

## License

MIT — see [LICENSE](LICENSE).
