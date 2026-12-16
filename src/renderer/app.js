/* =========================================================
   Morph — UI
   Plain JavaScript, no framework. Talks to the computer only through window.morph.
   ========================================================= */
(() => {
  'use strict';
  const api = window.morph;
  const $ = (s, r = document) => r.querySelector(s);

  /* ---------------- tiny DOM helpers ---------------- */
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') {
        for (const [sk, sv] of Object.entries(v)) sk.startsWith('--') ? el.style.setProperty(sk, sv) : (el.style[sk] = sv);
      } else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat(Infinity)) {
      if (c == null || c === false) continue;
      el.append(c.nodeType ? c : document.createTextNode(String(c)));
    }
    return el;
  }
  function icon(name, cls = '') {
    const s = document.createElement('span');
    s.className = 'ico ' + cls;
    s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${window.ICONS[name] || ''}</svg>`;
    return s;
  }
  const setIcon = (el, name) => { el.replaceChildren(icon(name)); };

  /* ---------------- formatting ---------------- */
  function fmtBytes(b) {
    if (!b) return '0 B';
    const u = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.min(u.length - 1, Math.floor(Math.log(b) / Math.log(1024)));
    return `${(b / 1024 ** i).toFixed(i >= 2 ? 1 : 0)} ${u[i]}`;
  }
  function fmtDur(s) {
    if (!s || !isFinite(s)) return '0:00';
    s = Math.round(s);
    const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
    return hh ? `${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${mm}:${String(ss).padStart(2, '0')}`;
  }
  function fmtTime(s) { // precise: m:ss.d
    s = Math.max(0, s || 0);
    const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
    const sec = ss.toFixed(1).padStart(4, '0');
    return hh ? `${hh}:${String(mm).padStart(2, '0')}:${sec}` : `${mm}:${sec}`;
  }
  function parseTime(str) {
    const parts = String(str).trim().split(':').map((x) => parseFloat(x.replace(',', '.')));
    if (parts.some((n) => isNaN(n))) return null;
    return parts.reduce((acc, n) => acc * 60 + n, 0);
  }
  function fmtEta(s) {
    if (s == null) return '';
    if (s < 1) return 'almost done';
    if (s < 60) return `${Math.ceil(s)}s left`;
    return `${Math.floor(s / 60)}m ${Math.round(s % 60)}s left`;
  }
  function fileUrl(p) {
    let s = p.replace(/\\/g, '/');
    if (!s.startsWith('/')) s = '/' + s;
    return 'file://' + s.split('/').map((seg) => (/^[A-Za-z]:$/.test(seg) ? seg : encodeURIComponent(seg))).join('/');
  }
  const baseName = (p) => p.split(/[\\/]/).pop();
  const dirName = (p) => p.split(/[\\/]/).slice(0, -1).join(p.includes('\\') ? '\\' : '/');
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  /* ---------------- state ---------------- */
  const state = {
    tools: [],
    tool: null,
    opts: {},
    files: [], // { id, path, name, info, thumb, error, loading }
    links: [], // { id, url, info, loading, warn } for the Download tool
    selected: 0,
    category: 'All',
    search: '',
    settings: {},
    engine: null,
    jobs: new Map(),
    media: null, // current <video>/<audio> in the preview
    batch: new Set(), // job ids from the latest start, for the celebration
  };
  let fileSeq = 1;

  /* =========================================================
     Boot
     ========================================================= */
  async function init() {
    document.documentElement.classList.add('platform-' + api.platform);
    document.body.classList.add('platform-' + api.platform);
    $('#brand-logo').innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round">${window.ICONS.logo}</svg>`;
    setIcon($('.activity-ico'), 'activity');
    setIcon($('#settings-btn'), 'sliders');
    setIcon($('#back-btn .back-ico'), 'back');
    setIcon($('#close-activity'), 'x');
    setIcon($('#cmd-copy'), 'copy');
    setIcon($('.search-ico'), 'search');
    setIcon($('.drop-ico'), 'upload');
    $('.dest-ico').replaceWith(icon('folder', 'dest-ico'));
    $('.cmd-ico').replaceWith(icon('code'));
    $('.chev').replaceWith(icon('chevron', 'chev'));

    const [settings, tools, engine] = await Promise.all([api.settings(), api.tools(), api.engine()]);
    state.settings = settings;
    state.tools = tools;
    state.engine = engine;
    applyTheme();
    applyMotion();
    renderEngine();
    renderGreeting();
    renderCategories();
    renderHome();
    showView('home', true);
    bindGlobal();
    api.onJob(onJobUpdate);
    api.onInstall(onInstallProgress);
    api.onEngine((e) => { state.engine = e; renderEngine(); if (currentView === 'tool') updateStart(); });
    (await api.jobs()).forEach(onJobUpdate);
    if (!engine.ok) setTimeout(openSetupModal, 500);
  }

  /* ---------------- theme ---------------- */
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  function resolvedTheme() {
    const t = state.settings.theme;
    return t === 'system' || !t ? (mq.matches ? 'dark' : 'light') : t;
  }
  function applyTheme() {
    const t = resolvedTheme();
    document.documentElement.dataset.theme = t;
    setIcon($('#theme-btn'), t === 'dark' ? 'sun' : 'moon');
  }
  mq.addEventListener('change', applyTheme);
  function applyMotion() { document.documentElement.dataset.motion = state.settings.motion || 'full'; }
  const reducedMotion = () => state.settings.motion === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches;

  async function setSetting(patch) {
    const r = await api.setSettings(patch);
    state.settings = { ...state.settings, ...r };
    if (r.engine) { state.engine = r.engine; renderEngine(); }
    applyTheme();
    applyMotion();
    renderDest();
    return r;
  }

  /* ---------------- engine pill ---------------- */
  function renderEngine() {
    const e = state.engine || {};
    const pill = $('#engine-pill');
    // Quiet when all is well; only speaks up (red) when something needs setting up.
    pill.classList.toggle('bad', !e.ok);
    pill.replaceChildren(h('span', { class: 'dot' }), e.ok ? 'Ready' : 'Setup needed');
    pill.title = e.ok ? `Everything's ready. Using FFmpeg ${e.version || ''}\n${e.ffmpeg}` : 'Morph needs FFmpeg to work. Click to set it up.';
  }

  /* =========================================================
     Views
     ========================================================= */
  let currentView = 'home';
  function showView(name, instant) {
    const next = $('#view-' + name);
    const prev = $('#view-' + currentView);
    if (prev && prev !== next && !instant) {
      prev.classList.remove('active');
      prev.classList.add('leaving');
      setTimeout(() => prev.classList.remove('leaving'), 280);
    }
    if (instant) { document.querySelectorAll('.view').forEach((v) => v.classList.remove('active')); next.classList.add('active'); }
    else setTimeout(() => next.classList.add('active'), prev === next ? 0 : 120);
    currentView = name;
  }

  /* =========================================================
     Home
     ========================================================= */
  function renderGreeting() {
    const hr = new Date().getHours();
    $('#greeting').textContent = hr < 5 ? 'Working late?' : hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
    const words = ['create', 'convert', 'shrink', 'trim', 'share', 'fix', 'remix'];
    let i = 0;
    const el = $('#hero-word');
    setInterval(() => {
      if (document.hidden || currentView !== 'home' || reducedMotion()) return;
      i = (i + 1) % words.length;
      el.textContent = words[i];
      el.classList.remove('swap');
      void el.offsetWidth;
      el.classList.add('swap');
    }, 2600);
  }

  function renderCategories() {
    const cats = ['All', ...new Set(state.tools.map((t) => t.category))];
    $('#categories').replaceChildren(...cats.map((c) => h('button', {
      class: 'chip' + (c === state.category ? ' active' : ''),
      onclick: () => { state.category = c; renderCategories(); renderHome(); },
    }, c)));
  }

  /** The few tools most people want for each kind of file. Only these get "Suggested". */
  const TOP_TOOLS = {
    video: ['compress', 'trim', 'convert', 'extract-audio'],
    audio: ['convert', 'trim', 'audio-fix'],
    image: ['convert', 'resize', 'watermark'],
  };

  function readyKinds() {
    return new Set(state.files.filter((f) => f.info).map((f) => f.info.kind));
  }

  function renderHome() {
    const q = state.search.trim().toLowerCase();
    const kinds = readyKinds();
    const list = state.tools.filter((t) => {
      if (state.category !== 'All' && t.category !== state.category) return false;
      if (!q) return true;
      const hay = `${t.name} ${t.tagline} ${t.description} ${(t.keywords || []).join(' ')}`.toLowerCase();
      return q.split(/\s+/).every((w) => hay.includes(w));
    });
    const grid = $('#tool-grid');
    // Category captions only help while searching (otherwise the chips above say it).
    grid.classList.toggle('searching', !!q);
    $('#view-home').classList.toggle('compact', !!state.settings.returning);
    if (!list.length) {
      grid.replaceChildren(h('div', { class: 'empty' }, h('b', {}, 'No tool matches that'), 'Try a simpler word like "video", "audio" or "smaller". Or use ', h('a', { href: '#', onclick: (e) => { e.preventDefault(); openTool('custom'); } }, 'Custom Command'), '.'));
      return;
    }
    grid.replaceChildren(...list.map((t, i) => {
      const fits = t.accepts.some((k) => kinds.has(k));
      const suggested = fits && [...kinds].some((k) => (TOP_TOOLS[k] || []).includes(t.id));
      const card = h('button', {
        class: 'tool-card' + (suggested ? ' suggested' : '') + (kinds.size && !fits ? ' dim' : ''),
        style: { '--c': t.color, '--i': i },
        onclick: () => openTool(t.id),
        onmousemove: (e) => {
          const r = card.getBoundingClientRect();
          card.style.setProperty('--mx', `${e.clientX - r.left}px`);
          card.style.setProperty('--my', `${e.clientY - r.top}px`);
        },
      },
      h('div', { class: 'tool-ic' }, icon(t.icon)),
      icon('arrow', 'go'),
      h('h3', {}, t.name),
      h('p', {}, t.tagline),
      h('div', { class: 'cat' }, t.category));
      return card;
    }));
  }

  function renderReadyBar() {
    const bar = $('#ready-bar');
    const n = state.files.length;
    if (!n) { bar.hidden = true; return; }
    bar.hidden = false;
    const thumbs = state.files.slice(0, 4).map((f) => (f.thumb ? h('img', { src: fileUrl(f.thumb) }) : h('span', { class: 'ph' })));
    bar.replaceChildren(
      h('div', { class: 'thumbs' }, thumbs),
      h('div', { class: 'txt' }, `${n} file${n > 1 ? 's' : ''} ready`, h('small', {}, 'Pick a tool below. The suggested tools are highlighted.')),
      h('button', { class: 'icon-btn small', title: 'Clear files', onclick: () => { state.files = []; renderReadyBar(); renderHome(); } }, icon('x')),
    );
  }

  /* =========================================================
     Tool workspace
     ========================================================= */
  function openTool(id) {
    const tool = state.tools.find((t) => t.id === id);
    if (!tool) return;
    state.tool = tool;
    state.opts = {};
    for (const f of tool.fields) if (f.default !== undefined) state.opts[f.id] = f.default;
    state.selected = 0;
    const view = $('#view-tool');
    view.style.setProperty('--c', tool.color);
    $('#tool-icon').replaceChildren(icon(tool.icon));
    $('#tool-icon').style.setProperty('--c', tool.color);
    $('#tool-name').textContent = tool.name;
    $('#tool-desc').textContent = tool.description;
    // restart the icon pop animation
    const ic = $('#tool-icon'); ic.style.animation = 'none'; void ic.offsetWidth; ic.style.animation = '';
    $('#options-footer').hidden = !!tool.infoOnly;
    // Start each tool with the command hidden: it is for curious users, not the default view.
    $('#cmd-box').open = false;
    if (tool.multi !== 'join' && tool.multi !== 'batch' && state.files.length > 1) state.selected = 0;
    renderFiles();
    renderOptions();
    renderDest();
    showView('tool');
  }

  function goHome() {
    stopMedia();
    renderReadyBar();
    renderHome();
    showView('home');
  }

  /* ---------------- files ---------------- */
  function accepted(f) {
    return f.info && state.tool && state.tool.accepts.includes(f.info.kind);
  }

  async function addFiles(paths) {
    const fresh = paths.filter((p) => p && !state.files.some((f) => f.path === p));
    if (!fresh.length) return;
    const added = fresh.map((p) => ({ id: fileSeq++, path: p, name: baseName(p), info: null, thumb: null, loading: true }));
    state.files.push(...added);
    if (currentView === 'tool') {
      if (state.files.length === added.length) state.selected = 0;
      renderFiles();
    } else renderReadyBar();
    await Promise.all(added.map(async (f) => {
      try {
        f.info = await api.probe(f.path);
      } catch {
        f.error = "Can't read this file";
      }
      f.loading = false;
      if (f.info && f.info.kind === 'unknown') f.error = 'Not a video, audio or image file';
      onFileReady(f);
      if (f.info) {
        f.thumb = await api.thumb(f.path);
        onFileReady(f, true);
      }
    }));
  }

  function onFileReady(f, thumbOnly) {
    if (currentView === 'tool') {
      if (thumbOnly) {
        const row = document.querySelector(`.file-row[data-id="${f.id}"] .thumb`);
        if (row && f.thumb) row.replaceChildren(h('img', { src: fileUrl(f.thumb) }));
        if (state.files[state.selected] === f) { renderPreview(); updateRangeFilm(); }
      } else {
        initDefaultsForFile();
        renderFiles();
        if (state.files[state.selected] === f) renderOptions();
      }
    } else {
      renderReadyBar();
      renderHome();
    }
  }

  function initDefaultsForFile() {
    const f = state.files[state.selected];
    if (!f || !f.info || !state.tool) return;
    const d = f.info.duration || 0;
    for (const fld of state.tool.fields) {
      if (fld.type === 'range' && !state.opts[fld.id]) state.opts[fld.id] = { start: 0, end: state.tool.rangeDefault ? Math.min(d, state.tool.rangeDefault) : d };
      if (fld.type === 'time' && state.opts[fld.id] == null) state.opts[fld.id] = Math.round(d * 0.1 * 10) / 10;
    }
  }

  function removeFile(id) {
    const i = state.files.findIndex((f) => f.id === id);
    if (i < 0) return;
    state.files.splice(i, 1);
    if (state.selected >= state.files.length) state.selected = Math.max(0, state.files.length - 1);
    renderFiles();
    renderOptions();
  }

  async function pickFiles() {
    const t = state.tool;
    const kind = t && t.accepts.length === 1 ? t.accepts[0] : 'media';
    const paths = await api.pickFiles({ kind, multiple: !t || t.multi !== 'none' });
    if (paths.length) {
      if (t && t.multi === 'none') state.files = [];
      addFiles(paths);
    }
  }

  function renderFiles() {
    const t = state.tool;
    $('#cmd-name').textContent = t.input === 'url' ? 'yt-dlp' : 'FFmpeg';
    if (t.input === 'url') return renderLinks();
    const list = $('#file-list');
    const panel = $('#files-panel');
    panel.querySelectorAll('.dropzone, .link-panel').forEach((d) => d.remove());
    list.classList.remove('only');

    if (!state.files.length) {
      stopMedia();
      $('#preview').className = 'preview';
      list.replaceChildren();
      const types = t.accepts.map((k) => h('span', { class: 'tag' }, k));
      const dz = h('div', { class: 'dropzone', onclick: pickFiles },
        h('div', { class: 'dz-inner' },
          h('div', { class: 'dz-orb' }, icon('upload')),
          h('h3', {}, t.multi === 'join' ? 'Drop the files to join' : 'Drop your file here'),
          h('p', {}, t.multi === 'batch' ? 'or click to browse. Add several files to do them all at once.' : 'or click to browse your computer'),
          h('div', { class: 'dz-types' }, types)));
      ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, () => dz.classList.add('over')));
      ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, () => dz.classList.remove('over')));
      panel.append(dz);
      updateStart();
      return;
    }

    const join = t.multi === 'join';
    const rows = state.files.map((f, i) => {
      const ok = !f.info || accepted(f);
      let sub;
      if (f.loading) sub = h('span', { class: 'skeleton', style: { display: 'inline-block', width: '140px', height: '10px' } });
      else if (f.error) sub = h('span', { class: 'warn' }, f.error);
      else if (!ok) sub = h('span', { class: 'warn' }, `This tool doesn't work with ${f.info.kind} files`);
      else sub = describe(f.info);
      const row = h('div', {
        class: 'file-row' + (i === state.selected ? ' selected' : '') + (!ok || f.error ? ' bad' : ''),
        dataset: { id: f.id },
        draggable: join ? 'true' : null,
        onclick: () => { if (state.selected !== i) { state.selected = i; renderFiles(); renderOptions(); } },
      },
      join ? h('span', { class: 'order' }, i + 1) : null,
      h('div', { class: 'thumb' }, f.thumb ? h('img', { src: fileUrl(f.thumb) }) : icon(f.info ? kindIcon(f.info.kind) : 'file')),
      h('div', { class: 'meta' }, h('div', { class: 'nm', title: f.path }, f.name), h('div', { class: 'sub' }, sub)),
      join ? icon('grip', 'grip') : null,
      h('button', { class: 'icon-btn small rm', title: 'Remove', onclick: (e) => { e.stopPropagation(); removeFile(f.id); } }, icon('x')));
      if (join) bindReorder(row, i);
      return row;
    });
    if (t.multi !== 'none') rows.push(h('button', { class: 'add-more', onclick: pickFiles }, icon('plus'), join ? 'Add another clip' : 'Add more files'));
    list.replaceChildren(...rows);
    renderPreview();
    updateStart();
  }

  let dragFrom = null;
  function bindReorder(row, i) {
    row.addEventListener('dragstart', (e) => { dragFrom = i; row.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/x-morph-row', String(i)); });
    row.addEventListener('dragend', () => { row.classList.remove('dragging'); dragFrom = null; });
    row.addEventListener('dragover', (e) => { if (dragFrom == null) return; e.preventDefault(); e.stopPropagation(); row.classList.add('drop-before'); });
    row.addEventListener('dragleave', () => row.classList.remove('drop-before'));
    row.addEventListener('drop', (e) => {
      if (dragFrom == null) return;
      e.preventDefault(); e.stopPropagation();
      const [moved] = state.files.splice(dragFrom, 1);
      state.files.splice(dragFrom < i ? i - 1 : i, 0, moved);
      state.selected = state.files.indexOf(moved);
      dragFrom = null;
      renderFiles();
      schedulePreview();
    });
  }

  const kindIcon = (k) => ({ video: 'video', audio: 'wave', image: 'image' }[k] || 'file');
  function describe(info) {
    const bits = [];
    if (info.kind !== 'image' && info.duration) bits.push(fmtDur(info.duration));
    if (info.width) bits.push(`${info.width}×${info.height}`);
    if (info.kind === 'audio' && info.audio) bits.push(info.audio.codec.toUpperCase());
    bits.push(fmtBytes(info.size));
    return bits.join(' · ');
  }

  /* ---------------- links (Download from Link tool) ---------------- */
  const isUrlTool = () => !!(state.tool && state.tool.input === 'url');
  let linkSeq = 1;
  const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };

  function extractLinks(text) {
    return [...new Set((String(text || '').match(/https?:\/\/[^\s"'<>]+/gi) || []).map((u) => u.replace(/[),.;!]+$/, '')))];
  }

  function addLinks(text, quiet) {
    const urls = extractLinks(text).filter((u) => !state.links.some((l) => l.url === u));
    if (!urls.length) {
      if (!quiet && String(text || '').trim() && !extractLinks(text).length) toast("That doesn't look like a link. It should start with https://", 'alert', 'err');
      return 0;
    }
    const added = urls.map((url) => ({ id: linkSeq++, url, info: null, loading: !!(state.engine.ytdlp && state.engine.ytdlp.ok) }));
    state.links.push(...added);
    if (currentView === 'tool' && isUrlTool()) renderFiles();
    added.filter((l) => l.loading).forEach(loadLinkInfo);
    return urls.length;
  }

  async function loadLinkInfo(l) {
    l.loading = true;
    const r = await api.linkInfo(l.url);
    if (r.ok) { l.info = r; l.warn = null; } else l.warn = "Couldn't preview this link, but Morph will still try to download it.";
    l.loading = false;
    if (currentView === 'tool' && isUrlTool()) renderFiles();
  }

  function renderLinks() {
    const panel = $('#files-panel');
    const list = $('#file-list');
    stopMedia();
    previewFor = null;
    $('#preview').className = 'preview';
    panel.querySelectorAll('.dropzone, .link-panel').forEach((d) => d.remove());
    const y = state.engine.ytdlp || {};
    const input = h('textarea', { class: 'input link-input', rows: 2, spellcheck: 'false', placeholder: 'Paste a link here, for example https://www.tiktok.com/@user/video/…' });
    const add = () => { if (addLinks(input.value)) input.value = ''; };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); add(); } });
    input.addEventListener('paste', () => setTimeout(() => { if (addLinks(input.value, true)) input.value = ''; }, 0));
    const sites = ['TikTok', 'X / Twitter', 'Instagram', 'Facebook', 'YouTube', 'Reddit', 'Vimeo', '+1,000 more'];
    const head = h('div', { class: 'link-panel' },
      h('div', { class: 'link-hero' },
        h('div', { class: 'dz-orb small' }, icon('link')),
        h('div', {}, h('h3', {}, 'Paste a link'), h('p', {}, 'In the app or website, tap Share, then Copy link. Paste the link here. You can add as many links as you like.'))),
      h('div', { class: 'link-row' }, input,
        h('div', { class: 'link-btns' },
          h('button', { class: 'btn', title: 'Paste from clipboard', onclick: async () => {
            try { const t = await navigator.clipboard.readText(); if (!addLinks(t)) input.focus(); } catch { input.focus(); }
          } }, icon('clipboard'), 'Paste'),
          h('button', { class: 'btn accent', onclick: add }, icon('plus'), 'Add'))),
      h('div', { class: 'dz-types sites' }, sites.map((s) => h('span', { class: 'tag' }, s))),
      // Pasting comes first; the one-time setup sits below and can also run from the Download button.
      !y.ok ? installCard('ytdlp', null, true) : null);
    panel.insertBefore(head, list);
    list.classList.add('only');
    list.replaceChildren(...state.links.map(linkRow));
    updateStart();
    schedulePreview();
  }

  function linkRow(l) {
    const i = l.info;
    let sub;
    if (l.loading) sub = h('span', { class: 'skeleton', style: { display: 'inline-block', width: '160px', height: '10px' } });
    else if (i) sub = [i.uploader, i.site, i.duration ? fmtDur(i.duration) : ''].filter(Boolean).join(' · ') || hostOf(l.url);
    else sub = l.warn ? h('span', { class: 'muted-warn' }, l.warn) : hostOf(l.url);
    const thumb = i && i.thumbnail
      ? h('img', { src: i.thumbnail, referrerpolicy: 'no-referrer', onerror: (e) => e.target.replaceWith(icon('globe')) })
      : icon('globe');
    return h('div', { class: 'file-row link', dataset: { id: l.id } },
      h('div', { class: 'thumb' }, thumb),
      h('div', { class: 'meta' }, h('div', { class: 'nm', title: l.url }, (i && i.title) || hostOf(l.url)), h('div', { class: 'sub' }, sub)),
      h('button', { class: 'icon-btn small rm', title: 'Remove', onclick: () => { state.links = state.links.filter((x) => x !== l); renderFiles(); } }, icon('x')));
  }

  /* ---------------- one-click installers (FFmpeg / yt-dlp) ---------------- */
  const INSTALL_TEXT = {
    ytdlp: {
      title: 'One-time setup: get yt-dlp',
      body: 'Morph uses yt-dlp, a free open-source helper, to read links from TikTok, X, Instagram and more. It is about 18 MB, from its official GitHub page, and Morph checks it before use.',
      btn: 'Install yt-dlp',
    },
    ffmpeg: {
      title: 'Install FFmpeg automatically',
      body: 'Downloads FFmpeg (about 70 MB) from the official ffmpeg-static builds, checks it for safety and sets it up just for Morph. No admin rights needed.',
      btn: 'Install FFmpeg',
    },
  };
  const installState = {};

  function installCard(what, onDone, compact) {
    const card = h('div', { class: 'install-card' + (compact ? ' compact' : ''), dataset: { install: what } });
    card.paint = () => {
      // The Download tool needs FFmpeg too, so one click gets both when both are missing.
      const both = what === 'ytdlp' && !state.engine.ok;
      const t = both ? { ...INSTALL_TEXT.ytdlp, title: 'One-time setup: get yt-dlp and FFmpeg', body: 'Morph uses two free, open-source helpers. yt-dlp reads links from TikTok, X, Instagram and more. FFmpeg makes the final file. They are about 90 MB in total, from their official GitHub pages, and Morph checks them before use.', btn: 'Install both' } : { ...INSTALL_TEXT[what] };
      const s = installState[what] || {};
      const pct = s.total ? Math.round((s.received / s.total) * 100) : null;
      // On the Download screen, keep it simple: no program names, same words as the button.
      if (compact) {
        t.title = 'One-time setup: download helper';
        t.body = `${both ? 'Two free helpers (about 90 MB) are' : 'A free helper (about 18 MB) is'} needed to save videos from websites. Morph sets ${both ? 'them' : 'it'} up when you click "Set up & download", or you can do it now.`;
        t.btn = 'Set up now';
      }
      const msg = s.error ? s.error : s.busy ? `${s.stage || 'Starting…'}${pct != null && s.total ? ` ${pct}%` : ''}` : t.body;
      card.classList.toggle('err', !!s.error);
      card.replaceChildren(
        h('div', { class: 'ic-top' }, h('div', { class: 'job-ic' }, icon(s.busy ? 'download' : s.error ? 'alert' : 'zap')), h('div', {}, h('b', {}, t.title), h('small', {}, msg))),
        s.busy
          ? h('div', { class: 'job-bar' }, h('i', { style: { width: `${pct != null ? Math.max(3, pct) : 15}%` } }))
          : h('button', { class: 'btn accent', onclick: () => runInstall(what, onDone) }, icon('download'), s.error ? 'Try again' : t.btn));
    };
    card.paint();
    return card;
  }

  async function runInstall(what, onDone) {
    installState[what] = { busy: true, stage: 'Starting…' };
    repaintInstall(what);
    let r = await api.install(what);
    if (r.ok && what === 'ytdlp' && !r.engine.ok) {
      // Also fetch FFmpeg, showing its progress on the same card.
      const off = api.onInstall((p) => { if (p.what === 'ffmpeg' && !p.error) { Object.assign(installState.ytdlp, p, { busy: true }); repaintInstall('ytdlp'); } });
      const f = await api.install('ffmpeg');
      off();
      r = f.ok ? { ...f, engine: f.engine } : f;
    }
    installState[what] = { busy: false, error: r.ok ? null : r.error };
    state.engine = r.engine;
    renderEngine();
    repaintInstall(what);
    if (r.ok) {
      toast(what === 'ytdlp' ? 'Ready. Paste a link to start.' : `FFmpeg ${r.engine.version} is ready`, 'check', 'ok');
      confetti();
      onDone && onDone();
      // Links pasted before setup can now show their title and thumbnail.
      if (r.engine.ytdlp && r.engine.ytdlp.ok) state.links.filter((l) => !l.info && !l.loading).forEach(loadLinkInfo);
      if (currentView === 'tool') { renderFiles(); updateStart(); }
    }
    return r;
  }
  const repaintInstall = (what) => {
    document.querySelectorAll(`.install-card[data-install="${what}"]`).forEach((c) => c.paint && c.paint());
    if (currentView === 'tool' && isUrlTool()) updateStart();
  };

  function onInstallProgress(p) {
    if (p.error) return;
    const s = installState[p.what] || (installState[p.what] = {});
    Object.assign(s, p, { busy: !p.done });
    repaintInstall(p.what);
  }

  /* ---------------- preview ---------------- */
  function stopMedia() {
    if (state.media) { try { state.media.pause(); } catch { /* ignore */ } state.media.removeAttribute('src'); state.media.load && state.media.load(); }
    state.media = null;
    cancelAnimationFrame(headRaf);
  }

  let previewFor = null;
  function renderPreview() {
    const f = state.files[state.selected];
    const pv = $('#preview');
    if (!f || !f.info || f.error) { stopMedia(); pv.className = 'preview'; pv.replaceChildren(); previewFor = null; return; }
    const key = f.path + '|' + (f.thumb || '');
    if (previewFor === key) return;
    previewFor = key;
    stopMedia();
    pv.className = 'preview show' + (f.info.kind === 'audio' ? ' audio' : '');
    pv.style.setProperty('--c', state.tool.color);
    const badge = h('div', { class: 'pv-badge' }, f.info.kind === 'image' ? `${f.info.width}×${f.info.height}` : `${f.info.kind === 'audio' ? 'Audio' : 'Video'} · ${fmtDur(f.info.duration)}`);

    // The frame takes the picture's own shape, so there are no black bars around it.
    const frame = h('div', { class: 'pv-frame' });
    if (f.info.kind !== 'audio' && f.info.width && f.info.height) frame.style.setProperty('--ar', String(f.info.width / f.info.height));
    pv.replaceChildren(frame);

    if (f.info.kind === 'image') {
      const img = h('img', { class: 'media', src: fileUrl(f.path) });
      img.onerror = () => { if (f.thumb) img.src = fileUrl(f.thumb); };
      frame.replaceChildren(img, badge);
      return;
    }
    let media;
    const nodes = [];
    if (f.info.kind === 'video') {
      // The thumbnail shows straight away, so the box is never an empty black rectangle.
      media = h('video', { src: fileUrl(f.path), preload: 'metadata', playsinline: true, poster: f.thumb ? fileUrl(f.thumb) : '' });
      media.onerror = () => {
        // Chromium can't play every format (e.g. AVI, some MKV). Show a still frame instead.
        const still = h('img', { class: 'media', src: f.thumb ? fileUrl(f.thumb) : '' });
        media.replaceWith(still);
        state.media = null;
        controls.remove();
        badge.textContent += ' · preview not available';
      };
      nodes.push(media);
    } else {
      media = h('audio', { src: fileUrl(f.path), preload: 'metadata' });
      if (f.thumb) nodes.push(h('img', { class: 'wave', src: fileUrl(f.thumb) }));
      nodes.push(media);
    }
    state.media = media;
    const playBtn = h('button', { class: 'pv-play', title: 'Play / pause (Space)', onclick: () => togglePlay() }, icon('play'));
    const fill = h('i');
    const bar = h('div', { class: 'pv-bar', onclick: (e) => { const r = bar.getBoundingClientRect(); media.currentTime = ((e.clientX - r.left) / r.width) * (media.duration || f.info.duration); } }, fill);
    const time = h('span', { class: 'pv-time' }, `0:00 / ${fmtDur(f.info.duration)}`);
    const controls = h('div', { class: 'pv-controls' + (f.info.kind === 'audio' ? ' pinned' : '') }, playBtn, bar, time);
    media.addEventListener('play', () => { playBtn.replaceChildren(icon('pause')); tickHead(); });
    media.addEventListener('pause', () => playBtn.replaceChildren(icon('play')));
    media.addEventListener('timeupdate', () => {
      const d = media.duration || f.info.duration || 1;
      fill.style.width = `${(media.currentTime / d) * 100}%`;
      time.textContent = `${fmtDur(media.currentTime)} / ${fmtDur(d)}`;
      const r = state.opts.range;
      if (r && hasField('range') && media.dataset.loopSel === '1' && media.currentTime >= r.end) { media.currentTime = r.start; }
    });
    frame.replaceChildren(...nodes, badge, controls);
  }

  function togglePlay() {
    const m = state.media;
    if (!m) return;
    if (m.paused) m.play().catch(() => {}); else m.pause();
  }

  let headRaf = 0;
  function tickHead() {
    cancelAnimationFrame(headRaf);
    const step = () => {
      const m = state.media;
      const head = $('.range-head');
      const d = currentDuration();
      if (m && head && d) head.style.left = `${(m.currentTime / d) * 100}%`;
      if (m && !m.paused) headRaf = requestAnimationFrame(step);
    };
    headRaf = requestAnimationFrame(step);
  }

  const currentFile = () => state.files[state.selected];
  const currentDuration = () => (currentFile() && currentFile().info ? currentFile().info.duration : 0);
  const hasField = (type) => state.tool && state.tool.fields.some((f) => f.type === type);

  function seek(t) {
    const m = state.media;
    if (m && isFinite(t)) { try { m.currentTime = t; } catch { /* not ready */ } }
    const head = $('.range-head');
    const d = currentDuration();
    if (head && d) head.style.left = `${(t / d) * 100}%`;
  }

  /* =========================================================
     Options (rendered from the tool's field list)
     ========================================================= */
  function visible(f) {
    if (!f.showIf) return true;
    return Object.entries(f.showIf).every(([k, vals]) => vals.includes(state.opts[k]));
  }

  function renderOptions() {
    const t = state.tool;
    const box = $('#options');
    box.style.setProperty('--c', t.color);
    if (t.infoOnly) { renderInfo(box); return; }
    initDefaultsForFile();
    const basic = [], adv = [];
    t.fields.forEach((f) => (f.advanced ? adv : basic).push(f));
    const nodes = basic.map((f, i) => fieldEl(f, i));
    if (adv.length) {
      const body = h('div', { class: 'adv-body' + (state.advOpen ? ' open' : '') }, h('div', {}, adv.map((f, i) => fieldEl(f, i))));
      const toggle = h('button', { class: 'adv-toggle' + (state.advOpen ? ' open' : ''), onclick: () => {
        state.advOpen = !state.advOpen;
        toggle.classList.toggle('open', state.advOpen);
        body.classList.toggle('open', state.advOpen);
      } }, 'More options', icon('chevron'));
      nodes.push(toggle, body);
    }
    box.replaceChildren(...nodes);
    refreshVisibility();
    updateRangeUI();
    schedulePreview();
  }

  function refreshVisibility() {
    for (const f of state.tool.fields) {
      const el = document.querySelector(`.field[data-field="${f.id}"]`);
      if (el) el.classList.toggle('hide', !visible(f));
    }
  }

  function setOpt(id, value, rerender) {
    state.opts[id] = value;
    refreshVisibility();
    if (rerender) renderOptions();
    schedulePreview();
  }

  function fieldEl(f, i) {
    const wrap = h('div', { class: 'field', dataset: { field: f.id }, style: { '--i': i } });
    const label = h('div', { class: 'field-label' }, f.label);
    const builders = { choice: choiceField, slider: sliderField, toggle: toggleField, number: numberField, text: textField, file: fileField, range: rangeField, time: timeField, recipes: recipesField };
    const body = (builders[f.type] || (() => null))(f, label);
    if (f.type !== 'toggle') wrap.append(label);
    if (body) wrap.append(body);
    if (f.hint && f.type !== 'toggle' && f.type !== 'file') wrap.append(h('div', { class: 'field-hint' }, f.hint));
    return wrap;
  }

  function choiceField(f) {
    if (f.style === 'corners') {
      return h('div', { class: 'corners' }, f.options.map((o) => h('button', {
        class: `${o.value}${state.opts[f.id] === o.value ? ' on' : ''}`, title: o.label,
        onclick: (e) => { e.currentTarget.parentElement.querySelectorAll('button').forEach((b) => b.classList.remove('on')); e.currentTarget.classList.add('on'); setOpt(f.id, o.value); },
      })));
    }
    const box = h('div', { class: 'choices' + (f.style === 'grid' ? ' grid' : '') });
    let group = null;
    for (const o of f.options) {
      if (o.group && o.group !== group) { group = o.group; box.append(h('div', { class: 'group-title' }, group)); }
      box.append(h('button', {
        class: 'choice' + (state.opts[f.id] === o.value ? ' on' : ''),
        onclick: (e) => {
          box.querySelectorAll('.choice').forEach((b) => b.classList.remove('on'));
          e.currentTarget.classList.add('on');
          setOpt(f.id, o.value);
        },
      }, o.icon ? icon(o.icon) : null, h('b', {}, o.label), o.hint ? h('small', {}, o.hint) : null));
    }
    return box;
  }

  function sliderField(f, label) {
    const val = h('span', { class: 'val' });
    label.append(val);
    const input = h('input', { type: 'range', min: f.min, max: f.max, step: f.step || 1, value: state.opts[f.id] });
    const paint = () => {
      const v = Number(input.value);
      input.style.setProperty('--p', `${((v - f.min) / (f.max - f.min)) * 100}%`);
      val.textContent = f.valueLabels ? f.valueLabels[v - f.min] : f.unit === 'dB' ? `${v > 0 ? '+' : ''}${v} dB` : `${v}${f.unit ? (f.unit === '%' ? '%' : ' ' + f.unit) : ''}`;
    };
    input.addEventListener('input', () => { paint(); setOpt(f.id, Number(input.value)); });
    paint();
    return h('div', { class: 'slider' }, input, f.ends ? h('div', { class: 'ends' }, h('span', {}, f.ends[0]), h('span', {}, f.ends[1])) : null);
  }

  function toggleField(f) {
    const row = h('div', {
      class: 'toggle-row' + (state.opts[f.id] ? ' on' : ''), role: 'switch', tabindex: 0,
      onclick: () => { const v = !state.opts[f.id]; row.classList.toggle('on', v); setOpt(f.id, v); },
      onkeydown: (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); row.click(); } },
    }, h('div', { class: 't-text' }, h('b', {}, f.label), f.hint ? h('small', {}, f.hint) : null), h('span', { class: 'switch' }));
    return row;
  }

  function numberField(f) {
    const input = h('input', { class: 'input', type: 'number', min: f.min, max: f.max, step: 'any', value: state.opts[f.id] });
    const chips = f.presets ? h('div', { class: 'mini-chips' }, f.presets.map((p) => h('button', {
      class: 'mini-chip' + (Number(state.opts[f.id]) === p ? ' on' : ''),
      onclick: (e) => { input.value = p; chips.querySelectorAll('.mini-chip').forEach((c) => c.classList.remove('on')); e.currentTarget.classList.add('on'); setOpt(f.id, p); },
    }, `${p} ${f.unit === 'seconds' ? 's' : f.unit || ''}`))) : null;
    input.addEventListener('input', () => {
      const v = parseFloat(input.value);
      if (!isNaN(v)) setOpt(f.id, v);
      chips && chips.querySelectorAll('.mini-chip').forEach((c) => c.classList.remove('on'));
    });
    return h('div', {}, h('div', { class: 'num-row' }, input, h('span', { class: 'unit' }, f.unit || '')), chips);
  }

  function textField(f) {
    const input = f.multiline
      ? h('textarea', { class: 'input' + (f.mono ? ' mono' : ''), spellcheck: 'false', placeholder: f.placeholder || '' })
      : h('input', { class: 'input' + (f.mono ? ' mono' : '') + (f.short ? ' short' : ''), type: 'text', spellcheck: 'false', placeholder: f.placeholder || '' });
    input.value = state.opts[f.id] ?? '';
    input.dataset.textField = f.id;
    input.addEventListener('input', () => setOpt(f.id, input.value));
    return input;
  }

  function recipesField(f) {
    return h('div', { class: 'recipes' }, f.options.map((r) => h('button', {
      class: 'recipe',
      onclick: () => {
        state.opts.args = r.args; state.opts.ext = r.ext;
        const a = document.querySelector('[data-text-field="args"]'); if (a) a.value = r.args;
        const e = document.querySelector('[data-text-field="ext"]'); if (e) e.value = r.ext;
        schedulePreview();
        toast(`Recipe loaded: ${r.label}`, 'code');
      },
    }, r.label)));
  }

  function fileField(f) {
    const v = state.opts[f.id];
    const btn = h('button', {
      class: 'file-pick' + (v ? ' has' : ''),
      onclick: async () => {
        const paths = await api.pickFiles({ kind: f.kind, multiple: false });
        if (paths[0]) { setOpt(f.id, paths[0]); renderOptions(); }
      },
    },
    h('div', { class: 'fp-ic' }, icon(f.kind === 'audio' ? 'music' : f.kind === 'subtitle' ? 'captions' : 'image')),
    h('div', { class: 'fp-t' }, h('b', {}, v ? baseName(v) : `Choose ${f.label.toLowerCase()}…`), h('small', {}, v ? dirName(v) : f.hint || '')),
    v ? h('span', { class: 'link-btn' }, 'Change') : icon('plus'));
    return btn;
  }

  /* ---------- range (trim) ---------- */
  function rangeField(f) {
    const d = currentDuration();
    if (!d) return h('div', { class: 'field-hint' }, 'Add a file to choose the part you want.');
    const film = h('div', { class: 'film' });
    const shadeL = h('div', { class: 'range-shade l' });
    const shadeR = h('div', { class: 'range-shade r' });
    const sel = h('div', { class: 'range-sel' });
    const hs = h('div', { class: 'range-handle', dataset: { h: 'start' }, title: 'Drag to set the start' });
    const he = h('div', { class: 'range-handle', dataset: { h: 'end' }, title: 'Drag to set the end' });
    const head = h('div', { class: 'range-head' });
    const track = h('div', { class: 'range-track' }, film, shadeL, shadeR, sel, hs, he, head);

    const inS = h('input', { class: 'input', type: 'text', spellcheck: 'false' });
    const inE = h('input', { class: 'input', type: 'text', spellcheck: 'false' });
    const len = h('b');
    const commit = (which, input) => {
      const v = parseTime(input.value);
      const r = { ...state.opts[f.id] };
      if (v == null) return updateRangeUI();
      if (which === 'start') r.start = Math.max(0, Math.min(v, r.end - 0.1));
      else r.end = Math.min(d, Math.max(v, r.start + 0.1));
      state.opts[f.id] = r;
      updateRangeUI();
      seek(which === 'start' ? r.start : r.end);
      schedulePreview();
    };
    inS.addEventListener('change', () => commit('start', inS));
    inE.addEventListener('change', () => commit('end', inE));
    [inS, inE].forEach((inp) => inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') inp.blur(); }));

    const playSel = h('button', { class: 'range-play', onclick: () => {
      const m = state.media; const r = state.opts[f.id];
      if (!m) return toast("Preview isn't available for this file, but trimming will still work.", 'info');
      m.dataset.loopSel = '1';
      m.currentTime = r.start;
      m.play().catch(() => {});
    } }, icon('play'), 'Preview selection');

    // dragging
    let drag = null;
    const ratio = (e) => { const r = track.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); };
    track.addEventListener('pointerdown', (e) => {
      const hnd = e.target.closest('.range-handle');
      const r = { ...state.opts[f.id] };
      const t = ratio(e) * d;
      if (hnd) drag = hnd.dataset.h;
      else drag = Math.abs(t - r.start) < Math.abs(t - r.end) ? 'start' : 'end';
      track.setPointerCapture(e.pointerId);
      (drag === 'start' ? hs : he).classList.add('drag');
      if (state.media) { state.media.pause(); state.media.dataset.loopSel = ''; }
      move(e);
    });
    const move = (e) => {
      if (!drag) return;
      const t = Math.round(ratio(e) * d * 10) / 10;
      const r = { ...state.opts[f.id] };
      if (drag === 'start') r.start = Math.max(0, Math.min(t, r.end - 0.1));
      else r.end = Math.min(d, Math.max(t, r.start + 0.1));
      state.opts[f.id] = r;
      updateRangeUI();
      seek(drag === 'start' ? r.start : r.end);
    };
    track.addEventListener('pointermove', move);
    const end = () => { if (!drag) return; hs.classList.remove('drag'); he.classList.remove('drag'); drag = null; schedulePreview(); };
    track.addEventListener('pointerup', end);
    track.addEventListener('pointercancel', end);

    const box = h('div', { class: 'range-box' }, track,
      h('div', { class: 'range-times' },
        h('label', {}, 'Start', inS),
        h('label', {}, 'End', inE),
        h('div', { class: 'len' }, len, h('small', {}, 'selected'))),
      playSel);
    box.dataset.rangeId = f.id;
    rangeRefs = { film, shadeL, shadeR, sel, hs, he, inS, inE, len, id: f.id };
    setTimeout(updateRangeFilm);
    return box;
  }

  let rangeRefs = null;
  function updateRangeUI() {
    if (!rangeRefs || !document.contains(rangeRefs.sel)) return;
    const d = currentDuration();
    const r = state.opts[rangeRefs.id];
    if (!d || !r) return;
    const a = (r.start / d) * 100, b = (r.end / d) * 100;
    rangeRefs.sel.style.left = `${a}%`; rangeRefs.sel.style.width = `${b - a}%`;
    rangeRefs.shadeL.style.width = `${a}%`; rangeRefs.shadeR.style.width = `${100 - b}%`;
    rangeRefs.hs.style.left = `${a}%`; rangeRefs.he.style.left = `${b}%`;
    if (document.activeElement !== rangeRefs.inS) rangeRefs.inS.value = fmtTime(r.start);
    if (document.activeElement !== rangeRefs.inE) rangeRefs.inE.value = fmtTime(r.end);
    rangeRefs.len.textContent = fmtTime(r.end - r.start);
  }
  function updateRangeFilm() {
    if (!rangeRefs || !document.contains(rangeRefs.film)) return;
    const f = currentFile();
    if (!f || !f.thumb) return;
    const n = f.info.kind === 'audio' ? 1 : 8;
    rangeRefs.film.classList.toggle('wave', f.info.kind === 'audio');
    rangeRefs.film.replaceChildren(...Array.from({ length: n }, () => h('img', { src: fileUrl(f.thumb) })));
  }

  /* ---------- single time picker ---------- */
  function timeField(f) {
    const d = currentDuration();
    if (!d) return h('div', { class: 'field-hint' }, 'Add a video to choose the moment.');
    const input = h('input', { type: 'range', min: 0, max: d, step: 0.04, value: state.opts[f.id] || 0 });
    const txt = h('input', { class: 'input short', type: 'text', value: fmtTime(state.opts[f.id] || 0) });
    const paint = () => input.style.setProperty('--p', `${(Number(input.value) / d) * 100}%`);
    input.addEventListener('input', () => {
      const v = Number(input.value);
      txt.value = fmtTime(v); paint(); seek(v);
      if (state.media) state.media.pause();
      setOpt(f.id, v);
    });
    txt.addEventListener('change', () => {
      const v = parseTime(txt.value);
      if (v == null) { txt.value = fmtTime(state.opts[f.id]); return; }
      const c = Math.min(d, Math.max(0, v));
      input.value = c; txt.value = fmtTime(c); paint(); seek(c); setOpt(f.id, c);
    });
    paint();
    setTimeout(() => seek(state.opts[f.id] || 0), 300);
    return h('div', {}, h('div', { class: 'slider' }, input), h('div', { class: 'num-row', style: { marginTop: '10px' } }, txt, h('span', { class: 'unit' }, `of ${fmtTime(d)}`)));
  }

  /* ---------- media info ---------- */
  function renderInfo(box) {
    const f = currentFile();
    if (!f || !f.info) {
      box.replaceChildren(h('div', { class: 'empty' }, h('b', {}, 'Nothing to inspect yet'), 'Add a file and its details appear here.'));
      return;
    }
    const i = f.info;
    const cards = [
      ['Type', i.kind[0].toUpperCase() + i.kind.slice(1), i.formatLong],
      ['Size', fmtBytes(i.size), `${i.size.toLocaleString()} bytes`],
      i.kind !== 'image' && ['Length', fmtDur(i.duration), `${i.duration.toFixed(2)} seconds`],
      i.width && ['Resolution', `${i.width} × ${i.height}`, resLabel(i)],
      i.fps && i.kind === 'video' && ['Frame rate', `${i.fps} fps`, i.fps >= 50 ? 'Very smooth' : i.fps >= 29 ? 'Smooth' : 'Cinematic'],
      i.bitrate && ['Bitrate', `${(i.bitrate / 1000).toFixed(0)} kbps`, 'Data per second'],
      i.video && ['Video codec', i.video.codec.toUpperCase(), i.video.codecLong],
      i.audio && ['Audio', i.audio.codec.toUpperCase(), `${i.audio.channels === 1 ? 'Mono' : i.audio.channels === 2 ? 'Stereo' : i.audio.channels + ' channels'} · ${(i.audio.sampleRate / 1000).toFixed(1)} kHz`],
      i.rotation && ['Rotation', `${i.rotation}°`, 'Players rotate this automatically'],
    ].filter(Boolean);
    const streams = i.streams.map((s) => h('div', { class: 'stream-row' }, h('span', { class: 'tag' }, s.type), h('b', {}, (s.codec || '?').toUpperCase()), h('span', { style: { color: 'var(--text-2)' } }, [s.language, s.title].filter(Boolean).join(' · '))));
    const tags = Object.entries(i.tags || {}).slice(0, 12).map(([k, v]) => h('div', { class: 'stream-row' }, h('span', { class: 'tag' }, k), h('span', {}, String(v))));
    box.replaceChildren(
      h('div', { class: 'info-grid' }, cards.map(([a, b, c], n) => h('div', { class: 'info-card', style: { '--i': n } }, h('small', {}, a), h('b', {}, b), h('span', {}, c || '')))),
      h('div', { class: 'info-section' }, `Tracks inside (${i.streams.length})`), streams,
      tags.length ? h('div', { class: 'info-section' }, 'Tags') : null, tags,
    );
  }
  function resLabel(i) {
    const s = Math.min(i.width, i.height);
    if (i.kind === 'image') return `${((i.width * i.height) / 1e6).toFixed(1)} megapixels`;
    return s >= 2160 ? '4K Ultra HD' : s >= 1440 ? 'QHD' : s >= 1080 ? 'Full HD' : s >= 720 ? 'HD' : 'Standard definition';
  }

  /* ---------------- command preview + start button ---------------- */
  function inputsForRun() {
    const t = state.tool;
    if (isUrlTool()) return state.links.map((l) => l.url);
    const good = state.files.filter((f) => accepted(f) && !f.error);
    if (t.multi === 'join') return good.map((f) => f.path);
    return good.map((f) => f.path);
  }

  const schedulePreview = debounce(async () => {
    updateStart();
    const t = state.tool;
    if (!t || t.infoOnly) return;
    const pre = $('#cmd-text');
    const f = currentFile();
    const inputs = isUrlTool() ? inputsForRun().slice(0, 1) : t.multi === 'join' ? inputsForRun() : f && accepted(f) ? [f.path] : [];
    if (!inputs.length) { pre.textContent = isUrlTool() ? 'Add a link to see the command.' : 'Add a file to see the command.'; return; }
    const r = await api.preview(t.id, inputs, state.opts);
    pre.textContent = r.ok ? r.command : `⚠ ${r.error}`;
  }, 220);

  function missingRequired() {
    return state.tool.fields.find((f) => f.required && visible(f) && !state.opts[f.id]);
  }

  function updateStart() {
    const t = state.tool;
    if (!t || t.infoOnly) return;
    const btn = $('#start-btn');
    const n = inputsForRun().length;
    if (isUrlTool()) {
      const ready = state.engine.ok && state.engine.ytdlp && state.engine.ytdlp.ok;
      const busy = Object.values(installState).some((s) => s && s.busy);
      const ok = !!n && !busy;
      const what = `${n} ${state.opts.what === 'audio' ? 'sound' : 'video'}${n > 1 ? 's' : ''}`;
      const label = !n ? 'Paste a link to start' : busy ? 'Setting up…' : ready ? `Download ${what}` : `Set up & download ${what}`;
      btn.disabled = !ok;
      $('#start-label').replaceChildren(ok ? icon('download') : '', ok ? ' ' : '', label);
      return;
    }
    const loading = state.files.some((f) => f.loading);
    const req = missingRequired();
    let label;
    let ok = false;
    if (!state.files.length) label = 'Add a file to start';
    else if (loading) label = 'Reading files…';
    else if (!n) label = "These files don't work with this tool";
    else if (t.multi === 'join' && n < 2) label = 'Add at least 2 files to join';
    else if (req) label = `Choose a ${req.label.toLowerCase()} first`;
    else { ok = true; label = t.multi === 'join' ? `Join ${n} files` : `${t.verb} ${n} file${n > 1 ? 's' : ''}`; }
    btn.disabled = !ok || !state.engine.ok;
    $('#start-label').replaceChildren(ok ? icon('zap') : '', ok ? ' ' : '', state.engine.ok ? label : 'Set up FFmpeg first');
  }

  async function start() {
    const t = state.tool;
    const btn = $('#start-btn');
    if (btn.disabled) return;
    btn.classList.remove('launch'); void btn.offsetWidth; btn.classList.add('launch');
    const inputs = inputsForRun();
    if (isUrlTool() && !(state.engine.ok && state.engine.ytdlp && state.engine.ytdlp.ok)) {
      // First download: install the helpers, then carry straight on.
      updateStart();
      const r = await runInstall(state.engine.ytdlp && state.engine.ytdlp.ok ? 'ffmpeg' : 'ytdlp');
      if (!r.ok) { toast(r.error || "Setup didn't finish", 'alert', 'err'); updateStart(); return; }
    }
    try {
      const ids = await api.start(t.id, inputs, JSON.parse(JSON.stringify(state.opts)));
      state.batch = new Set(ids);
      toast(ids.length > 1 ? `${ids.length} jobs started` : 'Working on it…', 'zap');
      openDrawer();
    } catch (e) {
      toast(e.message || 'Could not start', 'alert', 'err');
    }
  }

  /* ---------------- output destination ---------------- */
  function renderDest() {
    const s = state.settings;
    const custom = s.outputMode === 'custom' && s.outputDir;
    $('#dest-text').textContent = custom ? `Saving to ${s.outputDir}` : isUrlTool() ? 'Saving to your Downloads folder' : 'Saving next to the original file';
    $('#dest-text').title = custom ? s.outputDir : '';
    $('#dest-change').textContent = custom ? (isUrlTool() ? 'Use Downloads' : 'Use original folder') : 'Choose folder';
  }
  async function changeDest() {
    if (state.settings.outputMode === 'custom' && state.settings.outputDir) {
      await setSetting({ outputMode: 'same' });
    } else {
      const dir = await api.pickFolder();
      if (dir) await setSetting({ outputMode: 'custom', outputDir: dir });
    }
    schedulePreview();
  }

  /* =========================================================
     Activity drawer & jobs
     ========================================================= */
  function openDrawer() {
    $('#activity').classList.add('open');
    $('#activity').setAttribute('aria-hidden', 'false');
    $('#scrim').classList.add('show');
    renderJobs();
  }
  function closeDrawer() {
    $('#activity').classList.remove('open');
    $('#activity').setAttribute('aria-hidden', 'true');
    $('#scrim').classList.remove('show');
  }

  function onJobUpdate(job) {
    const prev = state.jobs.get(job.id);
    state.jobs.set(job.id, job);
    renderJob(job);
    updateActivityButton();
    if (prev && prev.status !== job.status) {
      if (job.status === 'done') {
        if (!state.settings.returning) setSetting({ returning: true });
        if (!$('#activity').classList.contains('open')) {
          toast(`${baseName(job.output)} is ready`, 'check', 'ok', { label: 'Show', fn: () => api.reveal(job.output) });
        }
        maybeCelebrate();
      } else if (job.status === 'error') {
        toast(`${job.name}: ${job.error}`, 'alert', 'err', { label: 'Details', fn: openDrawer });
      }
    }
  }

  function maybeCelebrate() {
    if (!state.batch.size) return;
    const all = [...state.batch].map((id) => state.jobs.get(id)).filter(Boolean);
    if (all.every((j) => ['done', 'error', 'cancelled'].includes(j.status))) {
      if (all.some((j) => j.status === 'done')) confetti();
      state.batch = new Set();
    }
  }

  function updateActivityButton() {
    const jobs = [...state.jobs.values()];
    const active = jobs.filter((j) => j.status === 'running' || j.status === 'queued');
    const btn = $('#activity-btn');
    btn.classList.toggle('busy', active.length > 0);
    const badge = $('#activity-badge');
    badge.hidden = !active.length;
    badge.textContent = active.length;
    const p = active.length ? active.reduce((s, j) => s + (j.progress || 0), 0) / active.length : 0;
    $('.ring-fg').style.strokeDashoffset = String(94.25 * (1 - p));
  }

  function renderJobs() {
    const list = $('#job-list');
    const jobs = [...state.jobs.values()];
    if (!jobs.length) {
      list.replaceChildren(h('div', { class: 'jobs-empty' }, icon('activity'), h('div', {}, h('b', {}, 'Nothing here yet')), 'Finished files and progress will show up here.'));
      return;
    }
    list.querySelector('.jobs-empty')?.remove();
    jobs.sort((a, b) => b.id - a.id).forEach(renderJob);
  }

  function renderJob(job) {
    const list = $('#job-list');
    let el = list.querySelector(`.job[data-id="${job.id}"]`);
    if (!el) {
      list.querySelector('.jobs-empty')?.remove();
      el = h('div', { class: 'job', dataset: { id: job.id }, style: { '--c': job.color } });
      // newest first
      const after = [...list.children].find((c) => Number(c.dataset.id) < job.id);
      after ? list.insertBefore(el, after) : list.append(el);
    }
    const indeterminate = job.status === 'running' && (job.indeterminate || ((!job.progress || job.progress < 0.001) && !job.speed && !job.rate));
    el.className = `job ${job.status}${indeterminate ? ' indeterminate' : ''}`;
    const pct = Math.round((job.progress || 0) * 100);
    let status;
    if (job.status === 'queued') status = 'Waiting in line…';
    else if (job.status === 'running' && job.toolId === 'download') status = [job.stageLabel || 'Connecting…', job.indeterminate ? '' : `${pct}%`, job.rate ? `${fmtBytes(job.rate)}/s` : '', fmtEta(job.eta)].filter(Boolean).join(' · ');
    else if (job.status === 'running') status = [`${pct}%`, fmtEta(job.eta), job.speed ? `${job.speed.toFixed(1)}× speed` : ''].filter(Boolean).join(' · ');
    else if (job.status === 'done') status = `Done · ${fmtBytes(job.outputSize)} · took ${fmtDur((job.finishedAt - job.startedAt) / 1000) || '0:01'}`;
    else if (job.status === 'error') status = "Didn't work";
    else status = 'Cancelled';

    const icName = job.status === 'done' ? null : job.status === 'error' ? 'alert' : job.icon;
    const ic = h('div', { class: 'job-ic' });
    if (job.status === 'done') ic.innerHTML = '<svg class="check" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';
    else ic.append(icon(icName));

    const title = job.output && job.status !== 'error' ? baseName(job.output) : job.name;
    const top = h('div', { class: 'job-top' }, ic,
      h('div', { class: 'job-t' }, h('b', { title: job.output || job.name }, title), h('small', {}, `${job.toolName} · ${status}`)),
      job.status === 'running' || job.status === 'queued' ? h('button', { class: 'icon-btn small', title: 'Cancel', onclick: () => api.cancel(job.id) }, icon('x')) : null);
    const parts = [top];
    if (job.status === 'running' || job.status === 'queued') parts.push(h('div', { class: 'job-bar' }, h('i', { style: { width: `${Math.max(2, pct)}%` } })));
    if (job.status === 'done') {
      parts.push(h('div', { class: 'job-actions' },
        h('button', { class: 'btn sm', onclick: () => api.open(job.output) }, icon('play'), job.folder ? 'Open folder' : 'Open'),
        job.folder ? null : h('button', { class: 'btn sm', onclick: () => api.reveal(job.output) }, icon('folder'), 'Show in folder')));
    }
    if (job.status === 'error') {
      const det = h('div', { class: 'job-detail', hidden: true }, job.detail || '');
      parts.push(h('div', { class: 'job-err' }, job.error),
        h('div', { class: 'job-actions' }, h('button', { class: 'btn sm', onclick: () => { det.hidden = !det.hidden; } }, icon('code'), 'Technical details'),
          h('button', { class: 'btn sm', onclick: () => { navigator.clipboard.writeText(job.detail || ''); toast('Copied', 'copy'); } }, icon('copy'), 'Copy')),
        det);
    }
    // Only rebuild when something visible changed (keeps animations smooth).
    const sig = `${job.status}|${pct}|${Math.round(job.eta || 0)}|${(job.speed || 0).toFixed(1)}|${job.stageLabel || ''}|${Math.round((job.rate || 0) / 50000)}|${indeterminate}`;
    if (el.dataset.sig === sig) return;
    const barBefore = el.querySelector('.job-bar i');
    el.dataset.sig = sig;
    if (barBefore && job.status === 'running' && !indeterminate && !el.classList.contains('was-indet')) {
      barBefore.style.width = `${Math.max(2, pct)}%`;
      el.querySelector('.job-t small').textContent = `${job.toolName} · ${status}`;
      return;
    }
    el.classList.toggle('was-indet', indeterminate);
    el.replaceChildren(...parts);
  }

  /* =========================================================
     Modals
     ========================================================= */
  function modal(content, { onClose } = {}) {
    const wrap = h('div', { class: 'modal-wrap', onclick: (e) => { if (e.target === wrap) close(); } }, h('div', { class: 'modal', role: 'dialog' }, content));
    function close() {
      wrap.classList.add('closing');
      setTimeout(() => wrap.remove(), 240);
      onClose && onClose();
    }
    wrap.close = close;
    $('#modal-root').append(wrap);
    return wrap;
  }
  const topModal = () => [...document.querySelectorAll('.modal-wrap:not(.closing)')].pop();

  async function openSettings() {
    const s = { ...(await api.settings()) };
    state.settings = { ...state.settings, ...s };
    const eng = state.engine;
    const seg = (key, opts) => {
      const box = h('div', { class: 'seg' });
      opts.forEach(([v, label]) => box.append(h('button', {
        class: state.settings[key] === v ? 'on' : '',
        onclick: async (e) => { box.querySelectorAll('button').forEach((b) => b.classList.remove('on')); e.currentTarget.classList.add('on'); await setSetting({ [key]: v }); },
      }, label)));
      return box;
    };
    const sw = (key) => {
      const el = h('div', { class: 'mini-switch' + (state.settings[key] ? ' on' : ''), onclick: async () => { el.classList.toggle('on'); await setSetting({ [key]: el.classList.contains('on') }); } }, h('span', { class: 'switch' }));
      return el;
    };
    const SRC = { bundled: 'Built into Morph', custom: 'Your chosen copy', system: 'Installed on this computer', downloaded: 'Installed by Morph' };
    const engineInfo = h('small', {}, eng.ok ? `${SRC[eng.source] || ''} · version ${eng.version}` : 'Needed for every tool', h('br'), eng.ffmpeg || '');
    const ytdlpRow = () => {
      const y = eng.ytdlp || {};
      if (!y.ok) return installCard('ytdlp', () => { topModal().close(); setTimeout(openSettings, 260); });
      const btn = h('button', { class: 'btn sm', onclick: async () => {
        btn.disabled = true; btn.textContent = 'Updating…';
        const r = await runInstall('ytdlp');
        if (!r.ok) toast(r.error, 'alert', 'err');
        topModal().close(); setTimeout(openSettings, 260);
      } }, y.source === 'downloaded' ? 'Update' : "Use Morph's copy");
      return h('div', { class: 'set-row' }, h('div', { class: 't' }, h('b', {}, 'yt-dlp is ready'),
        h('small', {}, `${SRC[y.source] || ''} · version ${y.version}${y.source === 'downloaded' ? ' · updates itself' : ''}`, h('br'), y.path || '')), btn);
    };
    const content = h('div', {},
      h('div', { class: 'modal-head' }, h('div', {}, h('h2', {}, 'Settings'), h('p', { class: 'lead' }, 'Change how Morph looks and where it saves files.')),
        h('button', { class: 'icon-btn', onclick: () => topModal().close() }, icon('x'))),
      h('div', { class: 'set-section' }, h('h4', {}, 'Appearance'),
        h('div', { class: 'set-row' }, h('div', { class: 't' }, h('b', {}, 'Theme')), seg('theme', [['system', 'Auto'], ['dark', 'Dark'], ['light', 'Light']])),
        h('div', { class: 'set-row' }, h('div', { class: 't' }, h('b', {}, 'Animations'), h('small', {}, 'Choose Reduced for less movement on the screen')), seg('motion', [['full', 'Full'], ['reduced', 'Reduced']]))),
      h('div', { class: 'set-section' }, h('h4', {}, 'Saving'),
        h('div', { class: 'set-row' }, h('div', { class: 't' }, h('b', {}, 'Where to save new files'), h('small', { id: 'set-dest' }, state.settings.outputMode === 'custom' && state.settings.outputDir ? state.settings.outputDir : 'Next to the original file')),
          h('button', { class: 'btn sm', onclick: async () => { await changeDest(); $('#set-dest').textContent = state.settings.outputMode === 'custom' ? state.settings.outputDir : 'Next to the original file'; } }, 'Change')),
        h('div', { class: 'set-row' }, h('div', { class: 't' }, h('b', {}, "Show the file when it's done"), h('small', {}, 'Opens the folder automatically')), sw('openWhenDone')),
        h('div', { class: 'set-row' }, h('div', { class: 't' }, h('b', {}, 'Notify me when done'), h('small', {}, 'A system notification if Morph is in the background')), sw('notify')),
        h('div', { class: 'set-row' }, h('div', { class: 't' }, h('b', {}, 'Jobs at the same time'), h('small', {}, 'Higher is faster on computers with many processor cores')), seg('concurrency', [[1, '1'], [2, '2'], [3, '3']]))),
      h('div', { class: 'set-section' }, h('h4', {}, 'Engines'),
        !eng.ok ? installCard('ffmpeg', () => { topModal().close(); setTimeout(openSettings, 260); }) : null,
        h('div', { class: 'set-row' }, h('div', { class: 't' }, h('b', {}, eng.ok ? 'FFmpeg is ready' : 'FFmpeg was not found'), engineInfo),
          h('div', { style: { display: 'flex', gap: '6px' } },
            h('button', { class: 'btn sm', onclick: async () => { state.engine = await api.chooseFfmpeg(); renderEngine(); topModal().close(); setTimeout(openSettings, 260); } }, 'Choose…'),
            state.settings.ffmpegPath ? h('button', { class: 'btn sm', onclick: async () => { state.engine = await api.resetFfmpeg(); renderEngine(); topModal().close(); setTimeout(openSettings, 260); } }, 'Automatic') : null)),
        ytdlpRow()),
      h('div', { class: 'set-section' }, h('h4', {}, 'About'),
        h('div', { class: 'set-row' }, h('div', { class: 't' }, h('b', {}, `Morph ${state.settings.appVersion || ''}`), h('small', {}, 'Free & open source. Made with FFmpeg, Electron and ', icon('heart')))),
        h('div', { class: 'set-row' }, h('div', { class: 't' }, h('small', {}, 'Tip: press / to search tools, Esc to go back, Space to play the preview.')))));
    modal(content);
  }

  function openSetupModal() {
    const isMac = api.platform === 'darwin';
    const cmd = isMac ? 'brew install ffmpeg' : api.platform === 'win32' ? 'winget install Gyan.FFmpeg' : 'sudo apt install ffmpeg';
    const content = h('div', {},
      h('div', { class: 'modal-head' }, h('div', {}, h('h2', {}, "Let's set up FFmpeg"), h('p', { class: 'lead' }, 'Morph uses FFmpeg, free software that does the video work. FFmpeg is not on this computer yet. Click the button below to install it.')),
        h('button', { class: 'icon-btn', onclick: () => topModal().close() }, icon('x'))),
      installCard('ffmpeg', () => { const m = topModal(); if (m) m.close(); updateStart(); }),
      h('p', { class: 'lead', style: { margin: '18px 0 8px' } }, 'Or install it yourself:'),
      h('ol', { class: 'steps' },
        h('li', {}, h('b', {}, 'Easiest: '), `open ${isMac ? 'Terminal' : 'PowerShell'} and paste this:`,
          h('div', { class: 'code-line' }, h('span', {}, cmd), h('button', { class: 'icon-btn small', onclick: () => { navigator.clipboard.writeText(cmd); toast('Copied', 'copy'); } }, icon('copy')))),
        h('li', {}, 'Or download it from ', h('a', { href: '#', onclick: (e) => { e.preventDefault(); api.external('https://ffmpeg.org/download.html'); } }, 'ffmpeg.org'), ' and point Morph to the ffmpeg file.'),
        h('li', {}, 'Then click ', h('b', {}, 'Check again'), '.')),
      h('div', { style: { display: 'flex', gap: '8px', marginTop: '18px' } },
        h('button', { class: 'btn accent', onclick: async () => { state.engine = await api.redetect(); renderEngine(); if (state.engine.ok) { topModal().close(); toast(`Found FFmpeg ${state.engine.version}`, 'check', 'ok'); confetti(); updateStart(); } else toast('Still not found', 'alert', 'err'); } }, icon('zap'), 'Check again'),
        h('button', { class: 'btn', onclick: async () => { state.engine = await api.chooseFfmpeg(); renderEngine(); if (state.engine.ok) { topModal().close(); toast('FFmpeg connected', 'check', 'ok'); updateStart(); } } }, icon('folder'), 'Locate ffmpeg…')));
    modal(content);
  }

  /* =========================================================
     Toasts & confetti
     ========================================================= */
  function toast(msg, ic = 'info', kind = '', action) {
    const el = h('div', { class: `toast ${kind}` }, icon(ic), h('span', {}, msg),
      action ? h('button', { class: 'btn sm', onclick: () => { action.fn(); dismiss(); } }, action.label) : null);
    $('#toasts').append(el);
    const dismiss = () => { el.classList.add('out'); setTimeout(() => el.remove(), 300); };
    setTimeout(dismiss, action ? 5200 : 2800);
    while ($('#toasts').children.length > 4) $('#toasts').firstChild.remove();
  }

  function confetti() {
    if (reducedMotion()) return;
    const c = $('#confetti');
    const ctx = c.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    c.width = innerWidth * dpr; c.height = innerHeight * dpr;
    ctx.scale(dpr, dpr);
    const colors = ['#8b6cff', '#c056ff', '#ff6a9a', '#ffd166', '#34d399', '#60a5fa'];
    const parts = Array.from({ length: 140 }, () => ({
      x: innerWidth / 2 + (Math.random() - 0.5) * 200, y: innerHeight * 0.62,
      vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 16 - 7,
      r: Math.random() * 6 + 4, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.35,
      c: colors[(Math.random() * colors.length) | 0], shape: Math.random() > 0.5 ? 1 : 0, life: 0,
    }));
    let frame = 0;
    const step = () => {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      parts.forEach((p) => {
        p.vy += 0.38; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life++;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, 1 - p.life / 130);
        ctx.fillStyle = p.c;
        if (p.shape) ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
        else { ctx.beginPath(); ctx.arc(0, 0, p.r / 2.4, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      });
      if (++frame < 140) requestAnimationFrame(step); else ctx.clearRect(0, 0, innerWidth, innerHeight);
    };
    requestAnimationFrame(step);
  }

  /* =========================================================
     Global events: drag & drop, keyboard, buttons
     ========================================================= */
  function bindGlobal() {
    $('#search').addEventListener('input', (e) => { state.search = e.target.value; renderHome(); });
    $('#search').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { const first = $('#tool-grid .tool-card'); if (first) first.click(); }
      if (e.key === 'Escape') { e.target.value = ''; state.search = ''; renderHome(); e.target.blur(); }
    });
    $('#back-btn').addEventListener('click', goHome);
    $('#start-btn').addEventListener('click', start);
    $('#dest-change').addEventListener('click', changeDest);
    $('#cmd-copy').addEventListener('click', () => { navigator.clipboard.writeText($('#cmd-text').textContent); toast('Command copied', 'copy'); });
    $('#activity-btn').addEventListener('click', () => ($('#activity').classList.contains('open') ? closeDrawer() : openDrawer()));
    $('#close-activity').addEventListener('click', closeDrawer);
    $('#scrim').addEventListener('click', closeDrawer);
    $('#clear-jobs').addEventListener('click', async () => {
      const left = await api.clearJobs();
      state.jobs = new Map(left.map((j) => [j.id, j]));
      $('#job-list').replaceChildren();
      renderJobs();
      updateActivityButton();
    });
    $('#settings-btn').addEventListener('click', openSettings);
    $('#engine-pill').addEventListener('click', () => (state.engine.ok ? openSettings() : openSetupModal()));
    $('#theme-btn').addEventListener('click', async () => {
      const next = resolvedTheme() === 'dark' ? 'light' : 'dark';
      document.documentElement.classList.add('theme-anim');
      await setSetting({ theme: next });
    });

    // Drag & drop anywhere
    let depth = 0;
    const overlay = $('#drop-overlay');
    const isFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
    window.addEventListener('dragenter', (e) => {
      if (!isFiles(e)) return;
      e.preventDefault();
      depth++;
      $('#drop-hint').textContent = currentView === 'tool' ? `Add to ${state.tool.name}` : 'You can drop videos, audio and images';
      overlay.classList.add('show');
    });
    window.addEventListener('dragover', (e) => { if (isFiles(e) || (currentView === 'tool' && isUrlTool())) e.preventDefault(); });
    window.addEventListener('dragleave', (e) => { if (!isFiles(e)) return; depth = Math.max(0, depth - 1); if (!depth) overlay.classList.remove('show'); });
    window.addEventListener('drop', (e) => {
      if (!isFiles(e)) {
        // A link dragged from a browser onto the Download tool.
        if (currentView === 'tool' && isUrlTool()) {
          e.preventDefault();
          addLinks(e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain'));
        }
        return;
      }
      e.preventDefault();
      depth = 0;
      overlay.classList.remove('show');
      const paths = [...e.dataTransfer.files].map((f) => { try { return api.pathForFile(f); } catch { return null; } }).filter(Boolean);
      if (!paths.length) return;
      if (currentView === 'tool' && state.tool.multi === 'none') state.files = [];
      addFiles(paths);
      if (currentView === 'home') toast(`${paths.length} file${paths.length > 1 ? 's' : ''} added. Pick a tool.`, 'sparkles');
    });

    // Paste a link anywhere: on the home screen it opens the Download tool.
    window.addEventListener('paste', (e) => {
      if (/INPUT|TEXTAREA/.test(document.activeElement.tagName) || topModal()) return;
      const text = e.clipboardData && e.clipboardData.getData('text');
      if (!extractLinks(text).length) return;
      e.preventDefault();
      if (!(currentView === 'tool' && isUrlTool())) openTool('download');
      addLinks(text);
    });

    // Keyboard
    window.addEventListener('keydown', (e) => {
      const typing = /INPUT|TEXTAREA/.test(document.activeElement.tagName);
      if (e.key === 'Escape') {
        if (topModal()) return topModal().close();
        if ($('#activity').classList.contains('open')) return closeDrawer();
        if (currentView === 'tool' && !typing) return goHome();
      }
      if (typing) return;
      if (e.key === '/' && currentView === 'home') { e.preventDefault(); $('#search').focus(); }
      if (e.key === ' ' && currentView === 'tool' && state.media) { e.preventDefault(); togglePlay(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o' && currentView === 'tool') { e.preventDefault(); pickFiles(); }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && currentView === 'tool') { e.preventDefault(); start(); }
      if ((e.ctrlKey || e.metaKey) && e.key === ',') { e.preventDefault(); openSettings(); }
    });
  }

  // Exposed for the automated screenshot check (npm run smoke).
  window.__morph = { openTool, goHome, addFiles, addLinks, openDrawer, openSettings, openSetupModal, state };

  init().catch((e) => {
    console.error(e);
    document.body.append(h('pre', { style: { position: 'fixed', inset: '80px 20px auto', color: '#f88', zIndex: 999 } }, String(e && e.stack || e)));
  });
})();
