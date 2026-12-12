# Contributing to Orbit

Thanks for helping out! Orbit is plain JavaScript, HTML and CSS with no build step, so getting started is quick.

## Run it locally

1. Clone the repo
2. Open `chrome://extensions` and turn on **Developer mode**
3. **Load unpacked** and select the repo folder (the one with `manifest.json`)
4. After editing code, click the reload icon on the Orbit card. Popup changes only need the popup reopened.

## Where things live

| Path               | What it does                                           |
| ------------------ | ------------------------------------------------------ |
| `background.js`    | Service worker: opens folders, shortcut, address bar   |
| `lib/store.js`     | Storage helpers and the folder data model              |
| `popup/`           | Toolbar popup UI                                       |
| `content/wheel.js` | The radial wheel (overlay and fallback window)         |

## Guidelines

- Keep it dependency-free. If something needs a library, open an issue first.
- Only request permissions the feature really needs, and explain why in the PR.
- Test the popup in both dark and light mode.
- Keep data local. No analytics, no network calls.

## Pull requests

1. Fork, then create a branch from `main`
2. Keep PRs focused: one change per PR
3. Describe what changed and how you tested it, with a screenshot for UI changes

## Releasing (maintainers)

Tag a version that matches `manifest.json` and push it. A GitHub Action attaches a zip to the release.

```
git tag v1.0.0
git push origin v1.0.0
```
