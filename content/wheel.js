// Orbit — the radial folder wheel.
// Injected into the current page on the keyboard shortcut (shadow DOM overlay), and also loaded by
// wheel.html as a fallback window for pages Chrome won't let extensions touch (chrome://, Web Store…).
// Running it again while it is open closes it, so the shortcut toggles the wheel.

(async () => {
  'use strict';

  const HOST_ID = '__orbit_wheel_host__';
  const IN_EXT_PAGE = location.protocol === 'chrome-extension:';
  const MAX_FOLDERS = 12;

  const previous = document.getElementById(HOST_ID);
  if (previous) {
    previous.dispatchEvent(new CustomEvent('orbit:close'));
    return;
  }

  /* ---------- geometry ---------- */

  const R = 175; // outer radius of the ring
  const r = 72; // inner radius
  const GAP = 2.4; // degrees between segments
  const rad = (deg) => (deg * Math.PI) / 180;
  const polar = (radius, deg) => [radius * Math.cos(rad(deg)), radius * Math.sin(rad(deg))];
  const f2 = (n) => n.toFixed(2);

  function ringPath() {
    return `M ${R} 0 A ${R} ${R} 0 1 1 ${-R} 0 A ${R} ${R} 0 1 1 ${R} 0 Z M ${r} 0 A ${r} ${r} 0 1 0 ${-r} 0 A ${r} ${r} 0 1 0 ${r} 0 Z`;
  }

  function segmentPath(i, n) {
    if (n === 1) return ringPath();
    const step = 360 / n;
    const start = -90 - step / 2 + i * step;
    const a0 = start + GAP / 2;
    const a1 = start + step - GAP / 2;
    const large = a1 - a0 > 180 ? 1 : 0;
    const [ox0, oy0] = polar(R, a0);
    const [ox1, oy1] = polar(R, a1);
    const [ix1, iy1] = polar(r, a1);
    const [ix0, iy0] = polar(r, a0);
    return `M ${f2(ox0)} ${f2(oy0)} A ${R} ${R} 0 ${large} 1 ${f2(ox1)} ${f2(oy1)} L ${f2(ix1)} ${f2(iy1)} A ${r} ${r} 0 ${large} 0 ${f2(ix0)} ${f2(iy0)} Z`;
  }

  /* ---------- helpers ---------- */

  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const clip = (s, max) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);
  const safeHex = (hex) => (/^#[0-9a-f]{6}$/i.test(hex) ? hex : '#7c8cff');

  /* ---------- styles (live inside the shadow root, so the page can't touch them) ---------- */

  const CSS = `
    *{box-sizing:border-box}
    .scrim{position:fixed;inset:0;background:radial-gradient(circle at 50% 50%,rgba(16,18,32,.5),rgba(6,7,14,.8));
      -webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);animation:fade .18s ease-out}
    .stage{position:fixed;inset:0;display:grid;place-items:center;pointer-events:none;
      font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#eef0ff}
    .wheel{position:relative;width:min(440px,88vmin);aspect-ratio:1;pointer-events:auto;
      animation:pop .22s cubic-bezier(.2,.9,.3,1.15)}
    svg{width:100%;height:100%;display:block;overflow:visible}
    .disc{fill:rgba(16,18,30,.84);stroke:rgba(255,255,255,.09);stroke-width:1}
    .core{fill:rgba(255,255,255,.04);stroke:rgba(255,255,255,.1)}
    .seg{cursor:pointer;transition:transform .16s cubic-bezier(.2,.9,.3,1.2)}
    .seg.on{transform:translate(var(--dx),var(--dy))}
    .shape{fill:var(--c);fill-opacity:.16;stroke:var(--c);stroke-opacity:.5;stroke-width:1.5;
      transition:fill-opacity .15s,stroke-opacity .15s,filter .15s}
    .seg.on .shape{fill-opacity:.42;stroke-opacity:1;filter:drop-shadow(0 0 9px var(--c))}
    text{text-anchor:middle;dominant-baseline:central;pointer-events:none;fill:#eef0ff;user-select:none}
    .label{font-size:11px;font-weight:600}
    .num{font-size:9px;opacity:.5}
    .center{position:absolute;left:50%;top:50%;width:30%;transform:translate(-50%,-50%);text-align:center;pointer-events:none}
    .c-emoji{font-size:30px;line-height:1.15}
    .c-name{font-weight:650;font-size:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .c-sub{font-size:12px;opacity:.65;margin-top:2px}
    .hint{position:fixed;left:0;right:0;bottom:26px;text-align:center;font:12px system-ui,sans-serif;
      color:rgba(238,240,255,.62);letter-spacing:.02em}
    .hint b{font-weight:600;color:rgba(238,240,255,.9)}
    @keyframes fade{from{opacity:0}}
    @keyframes pop{from{opacity:0;transform:scale(.88)}}
    @media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
  `;

  /* ---------- mount ---------- */

  const host = document.createElement('div');
  host.id = HOST_ID;
  host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;display:block;';
  const root = host.attachShadow({ mode: 'closed' });
  root.innerHTML = `<style>${CSS}</style><div class="scrim"></div><div class="stage"><div class="wheel" id="wheel"></div></div><div class="hint" id="hint"></div>`;
  (document.body || document.documentElement).appendChild(host);

  const wheelEl = root.getElementById('wheel');
  const hintEl = root.getElementById('hint');

  let folders = [];
  let active = -1;

  /* ---------- closing ---------- */

  function close() {
    window.removeEventListener('keydown', onKey, true);
    host.remove();
    if (IN_EXT_PAGE) window.close();
  }
  host.addEventListener('orbit:close', close);

  /* ---------- picking ---------- */

  async function pick(i) {
    const folder = folders[i];
    if (!folder) return;
    try {
      await chrome.runtime.sendMessage({ type: 'openFolder', id: folder.id });
    } catch {
      /* extension was reloaded while this page was open — nothing more we can do */
    }
    close();
  }

  /* ---------- active segment ---------- */

  function setActive(i) {
    active = i;
    root.querySelectorAll('.seg').forEach((el) => el.classList.toggle('on', Number(el.dataset.i) === i));
    const center = root.getElementById('center');
    if (!center) return;
    const f = folders[i];
    if (f) {
      center.innerHTML = `<div class="c-emoji">${esc(f.emoji || '📁')}</div><div class="c-name">${esc(f.name)}</div><div class="c-sub">${f.count} tab${f.count === 1 ? '' : 's'}</div>`;
    } else {
      center.innerHTML = folders.length
        ? `<div class="c-name">Pick a folder</div><div class="c-sub">${folders.length} in your vault</div>`
        : `<div class="c-name">No folders yet</div><div class="c-sub">Create one from the Orbit toolbar icon</div>`;
    }
  }

  /* ---------- keyboard ---------- */

  function onKey(e) {
    const n = folders.length;
    const swallow = () => {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
    };
    if (e.key === 'Escape') {
      swallow();
      close();
    } else if (/^[1-9]$/.test(e.key) && Number(e.key) <= n) {
      swallow();
      pick(Number(e.key) - 1);
    } else if (n && (e.key === 'ArrowRight' || e.key === 'ArrowDown')) {
      swallow();
      setActive((active + 1) % n);
    } else if (n && (e.key === 'ArrowLeft' || e.key === 'ArrowUp')) {
      swallow();
      setActive(active < 0 ? n - 1 : (active - 1 + n) % n);
    } else if (e.key === 'Enter' && active >= 0) {
      swallow();
      pick(active);
    }
  }
  window.addEventListener('keydown', onKey, true);

  // Clicking anywhere that isn't a segment dismisses the wheel.
  root.addEventListener('click', (e) => {
    const seg = e.target.closest?.('.seg');
    if (seg) pick(Number(seg.dataset.i));
    else close();
  });

  if (IN_EXT_PAGE) window.addEventListener('blur', () => setTimeout(close, 150));

  /* ---------- render ---------- */

  function draw(palette) {
    const n = folders.length;
    const step = n ? 360 / n : 0;
    const rm = (R + r) / 2;
    const showLabel = n <= 8;
    const labelMax = n <= 5 ? 16 : 12;

    const segs = folders
      .map((f, i) => {
        const mid = -90 + i * step;
        const [mx, my] = polar(rm, mid);
        const [dx, dy] = polar(8, mid);
        const [nx, ny] = polar(R - 13, mid);
        const hex = safeHex(palette[f.color]);
        return `
          <g class="seg" data-i="${i}" style="--c:${hex};--dx:${f2(dx)}px;--dy:${f2(dy)}px">
            <path class="shape" d="${segmentPath(i, n)}" fill-rule="evenodd"/>
            <text x="${f2(mx)}" y="${f2(my - (showLabel ? 9 : 0))}" style="font-size:${n <= 8 ? 26 : 22}px">${esc(f.emoji || '📁')}</text>
            ${showLabel ? `<text class="label" x="${f2(mx)}" y="${f2(my + 15)}">${esc(clip(f.name, labelMax))}</text>` : ''}
            ${i < 9 && n > 1 ? `<text class="num" x="${f2(nx)}" y="${f2(ny)}">${i + 1}</text>` : ''}
          </g>`;
      })
      .join('');

    wheelEl.innerHTML = `
      <svg viewBox="-200 -200 400 400" role="menu" aria-label="Orbit folders">
        <circle class="disc" r="188"/>
        ${n ? '' : `<path class="shape" style="--c:#7c8cff" d="${ringPath()}" fill-rule="evenodd"/>`}
        ${segs}
        <circle class="core" r="${r - 8}"/>
      </svg>
      <div class="center" id="center"></div>`;

    wheelEl.querySelectorAll('.seg').forEach((el) => {
      const i = Number(el.dataset.i);
      el.addEventListener('pointerenter', () => setActive(i));
      el.addEventListener('pointerleave', () => active === i && setActive(-1));
    });

    hintEl.innerHTML = n
      ? 'Click or press <b>1–9</b> · <b>← →</b> to browse · <b>Enter</b> to open · <b>Esc</b> to close'
      : '<b>Esc</b> to close';
    setActive(-1);
  }

  /* ---------- go ---------- */

  try {
    const data = await chrome.runtime.sendMessage({ type: 'getFolders' });
    folders = (data?.folders || []).slice(0, MAX_FOLDERS);
    draw(data?.palette || {});
  } catch {
    wheelEl.innerHTML = `<div class="center" id="center"><div class="c-name">Orbit was updated</div><div class="c-sub">Reload this page and try again</div></div>`;
    hintEl.innerHTML = '<b>Esc</b> to close';
  }
})();
