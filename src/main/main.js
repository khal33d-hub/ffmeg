'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, nativeTheme, Notification } = require('electron');
const path = require('path');
const fs = require('fs');
const engine = require('./engine');
const { publicTools } = require('./tools');
const { JobQueue, buildJob } = require('./jobs');
const installer = require('./installer');
const filters = require('./filters');
const os = require('os');

const IS_MAC = process.platform === 'darwin';
const SMOKE = process.argv.includes('--smoke');
// Tests can run with their own data folder so they never touch the user's settings.
if (process.env.MORPH_USER_DATA) app.setPath('userData', path.resolve(process.env.MORPH_USER_DATA));
const DEV = process.argv.includes('--dev');

/* ---------------- settings ---------------- */
const DEFAULTS = {
  theme: 'system', // system | dark | light
  look: 'plain', // plain | panel: the two designs of the app
  motion: 'full', // full | reduced
  outputMode: 'same', // same | custom
  outputDir: '',
  ffmpegPath: '',
  notify: true,
  openWhenDone: false,
  concurrency: 1,
  ytdlpChecked: 0, // last time we looked for a newer yt-dlp
  returning: false, // has finished a job before: the home screen gets a smaller greeting
  labPresets: [], // saved Effects Lab chains: [{ name, chain }]
};
let settings = { ...DEFAULTS };
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');

function loadSettings() {
  try { settings = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) }; } catch { settings = { ...DEFAULTS }; }
}
function saveSettings() {
  try {
    fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
    fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2));
  } catch (e) { console.error('Could not save settings', e); }
}

/* ---------------- window ---------------- */
let win;
// Window colour before the page loads: the same as the page background of each design.
const BACKGROUNDS = { plain: { dark: '#191714', light: '#f6f2ea' }, panel: { dark: '#121212', light: '#e7e7e4' } };
const windowBackground = () => (BACKGROUNDS[settings.look] || BACKGROUNDS.plain)[isDark() ? 'dark' : 'light'];

function isDark() {
  return settings.theme === 'dark' || (settings.theme === 'system' && nativeTheme.shouldUseDarkColors);
}

function overlayColors() {
  return isDark()
    ? { color: '#00000000', symbolColor: '#e6e1d6', height: 46 }
    : { color: '#00000000', symbolColor: '#1b1a17', height: 46 };
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 980,
    minHeight: 660,
    show: false,
    backgroundColor: windowBackground(),
    title: 'Morph',
    titleBarStyle: 'hidden',
    ...(IS_MAC ? { trafficLightPosition: { x: 18, y: 16 } } : { titleBarOverlay: overlayColors() }),
    icon: path.join(__dirname, '..', '..', 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  win.once('ready-to-show', () => {
    if (!SMOKE) return win.show();
    // Smoke test: keep the window invisible but "shown" so animations actually run.
    win.setOpacity(0);
    win.showInactive();
  });

  // Never navigate away from the app or open new windows inside it.
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  if (DEV) win.webContents.openDevTools({ mode: 'detach' });
}

function send(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

/* ---------------- jobs ---------------- */
const queue = new JobQueue({
  getSettings: () => ({ ...settings, downloadsDir: app.getPath('downloads') }),
  concurrency: 1,
  onUpdate: (job) => {
    send('job:update', job);
    if (job.status === 'done' || job.status === 'error') onJobFinished(job);
    updateProgressBar();
  },
});

function updateProgressBar() {
  if (!win || win.isDestroyed()) return;
  const jobs = queue.list().filter((j) => j.status === 'running' || j.status === 'queued');
  if (!jobs.length) return win.setProgressBar(-1);
  const p = jobs.reduce((s, j) => s + (j.progress || 0), 0) / jobs.length;
  win.setProgressBar(Math.max(0.01, p));
}

function onJobFinished(job) {
  const focused = win && !win.isDestroyed() && win.isFocused();
  if (settings.notify && !focused && Notification.isSupported()) {
    const n = new Notification({
      title: job.status === 'done' ? 'Done' : "That didn't work",
      body: job.status === 'done' ? `${path.basename(job.output || '')} is ready.` : `${job.name}: ${job.error}`,
      silent: false,
    });
    n.on('click', () => {
      if (job.status === 'done' && job.output) shell.showItemInFolder(job.output);
      if (win) { win.show(); win.focus(); }
    });
    n.show();
  }
  if (job.status === 'done' && settings.openWhenDone && job.output) shell.showItemInFolder(job.output);
}

/* ---------------- IPC ---------------- */
const FILTERS = {
  media: [{ name: 'Media', extensions: ['mp4', 'mov', 'mkv', 'webm', 'avi', 'm4v', 'wmv', 'flv', 'mpg', 'mpeg', '3gp', 'ts', 'mts', 'm2ts', 'ogv', 'mp3', 'wav', 'm4a', 'aac', 'flac', 'ogg', 'opus', 'wma', 'aiff', 'aif', 'amr', 'jpg', 'jpeg', 'png', 'webp', 'bmp', 'tif', 'tiff', 'gif', 'heic', 'avif'] }],
  video: [{ name: 'Videos', extensions: ['mp4', 'mov', 'mkv', 'webm', 'avi', 'm4v', 'wmv', 'flv', 'mpg', 'mpeg', '3gp', 'ts', 'mts', 'm2ts', 'ogv', 'gif'] }],
  audio: [{ name: 'Audio', extensions: ['mp3', 'wav', 'm4a', 'aac', 'flac', 'ogg', 'opus', 'wma', 'aiff', 'aif', 'amr', 'mp4', 'mov', 'mkv', 'webm'] }],
  image: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'tif', 'tiff'] }],
  subtitle: [{ name: 'Subtitles', extensions: ['srt', 'ass', 'ssa', 'vtt'] }],
  ffmpeg: IS_MAC || process.platform === 'linux' ? [] : [{ name: 'FFmpeg', extensions: ['exe'] }],
};

/**
 * The settings the UI may change, and the values each one accepts. Anything else
 * is dropped. ffmpegPath is not here on purpose: it changes only through the
 * "Locate your ffmpeg program" dialog (ffmpeg:choose) or ffmpeg:reset, so the
 * UI can never choose which program Morph runs.
 */
const SETTING_RULES = {
  theme: (v) => ['system', 'dark', 'light'].includes(v),
  look: (v) => ['plain', 'panel'].includes(v),
  motion: (v) => ['full', 'reduced'].includes(v),
  outputMode: (v) => ['same', 'custom'].includes(v),
  outputDir: (v) => typeof v === 'string' && (v === '' || path.isAbsolute(v)),
  notify: (v) => typeof v === 'boolean',
  openWhenDone: (v) => typeof v === 'boolean',
  returning: (v) => typeof v === 'boolean',
  concurrency: (v) => Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 4,
  labPresets: (v) => Array.isArray(v) && v.length <= 200 && JSON.stringify(v).length < 500000
    && v.every((p) => p && typeof p.name === 'string' && p.name.length <= 80 && Array.isArray(p.chain) && p.chain.length <= 60
      && p.chain.every((x) => x && /^\w+$/.test(x.name) && (!x.params || typeof x.params === 'object'))),
};

function cleanSettingsPatch(patch) {
  const out = {};
  if (!patch || typeof patch !== 'object') return out;
  for (const [key, ok] of Object.entries(SETTING_RULES)) {
    if (Object.prototype.hasOwnProperty.call(patch, key) && ok(patch[key])) out[key] = patch[key];
  }
  if ('concurrency' in out) out.concurrency = Number(out.concurrency);
  return out;
}

function registerIpc() {
  ipcMain.handle('tools:list', () => publicTools());
  ipcMain.handle('engine:info', () => engine.info());
  ipcMain.handle('engine:redetect', async () => { await engine.resolveYtdlp(); return engine.resolve(settings.ffmpegPath); });

  ipcMain.handle('media:probe', async (_e, file) => engine.probe(file));
  ipcMain.handle('link:info', async (_e, url) => {
    try { return { ok: true, ...(await engine.linkInfo(url)) }; } catch (e) { return { ok: false, error: e.message }; }
  });

  // One-click installers for people who don't have FFmpeg / yt-dlp.
  const installing = {};
  ipcMain.handle('install:run', async (_e, what) => {
    if (installing[what]) return installing[what];
    const fn = what === 'ytdlp' ? installer.installYtdlp : what === 'ffmpeg' ? installer.installFfmpeg : null;
    if (!fn) throw new Error('Unknown tool');
    installing[what] = (async () => {
      try {
        await fn(binDir(), (p) => send('install:progress', { what, ...p }));
        if (what === 'ffmpeg') await engine.resolve(settings.ffmpegPath);
        else { await engine.resolveYtdlp(); settings.ytdlpChecked = Date.now(); saveSettings(); }
        return { ok: true, engine: engine.info() };
      } catch (e) {
        send('install:progress', { what, error: e.message });
        return { ok: false, error: e.message, engine: engine.info() };
      } finally { delete installing[what]; }
    })();
    return installing[what];
  });
  ipcMain.handle('media:thumb', async (_e, file) => {
    try { return await engine.thumbnail(file, await engine.probe(file)); } catch { return null; }
  });

  ipcMain.handle('dialog:openFiles', async (_e, { kind = 'media', multiple = true } = {}) => {
    const r = await dialog.showOpenDialog(win, {
      properties: ['openFile', ...(multiple ? ['multiSelections'] : [])],
      filters: [...(FILTERS[kind] || FILTERS.media), { name: 'All files', extensions: ['*'] }],
    });
    return r.canceled ? [] : r.filePaths;
  });
  ipcMain.handle('dialog:openFolder', async () => {
    const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'] });
    return r.canceled ? null : r.filePaths[0];
  });

  ipcMain.handle('job:preview', async (_e, { toolId, inputs, opts }) => {
    try {
      const ctx = await buildJob({ toolId, inputs, opts, outputDir: queue.outputDir(), downloadsDir: app.getPath('downloads') });
      return { ok: true, command: ctx.command || engine.commandString(ctx.args), output: ctx.output || ctx.outDir };
    } catch (e) { return { ok: false, error: e.message }; }
  });
  // Effects Lab: the effect list, one effect's settings, and a 10-second test run.
  ipcMain.handle('lab:catalog', async () => {
    try { return { ok: true, ...(await filters.catalog(engine.bins.ffmpeg)) }; } catch (e) { return { ok: false, error: e.message }; }
  });
  ipcMain.handle('lab:help', async (_e, name) => {
    try { return { ok: true, ...(await filters.help(engine.bins.ffmpeg, String(name))) }; } catch (e) { return { ok: false, error: e.message }; }
  });
  let labPreview = null;
  ipcMain.handle('lab:preview', async (_e, { inputs, opts }) => {
    if (labPreview) labPreview.cancel();
    const dir = path.join(os.tmpdir(), 'morph-preview');
    try {
      fs.mkdirSync(dir, { recursive: true });
      for (const f of fs.readdirSync(dir)) fs.rmSync(path.join(dir, f), { force: true, recursive: true });
      const o = { ...(opts || {}), length: Math.min(10, Number(opts && opts.length) || 10) };
      const ctx = await buildJob({ toolId: 'lab', inputs: (inputs || []).slice(0, 8), opts: o, outputDir: dir, downloadsDir: dir });
      const args = [...ctx.args];
      if (!ctx.graph.generate) args.splice(args.length - 1, 0, '-t', '10');
      const proc = engine.run(args, { report: !!ctx.report });
      labPreview = proc;
      const log = await proc.promise;
      return { ok: true, file: ctx.output, report: log ? require('./jobs').measurements(log) : null };
    } catch (e) {
      return { ok: false, error: e.cancelled ? 'Stopped' : filters.explain(e.detail) || e.message, detail: e.detail || '' };
    } finally { labPreview = null; }
  });
  ipcMain.handle('job:start', (_e, { toolId, inputs, opts }) => queue.add(toolId, inputs, opts));
  ipcMain.handle('job:cancel', (_e, id) => queue.cancel(id));
  ipcMain.handle('job:cancelAll', () => queue.cancelAll());
  ipcMain.handle('job:clear', () => { queue.clearFinished(); return queue.list(); });
  ipcMain.handle('job:list', () => queue.list());

  ipcMain.handle('shell:reveal', (_e, p) => { if (p && fs.existsSync(p)) shell.showItemInFolder(p); });
  ipcMain.handle('shell:open', (_e, p) => (p && fs.existsSync(p) ? shell.openPath(p) : 'missing'));
  ipcMain.handle('shell:external', (_e, url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); });

  ipcMain.handle('settings:get', () => ({ ...settings, appVersion: app.getVersion(), platform: process.platform, downloadsDir: app.getPath('downloads') }));
  ipcMain.handle('settings:set', async (_e, raw) => {
    const patch = cleanSettingsPatch(raw);
    const before = settings.ffmpegPath;
    settings = { ...settings, ...patch };
    saveSettings();
    if (patch.theme) {
      nativeTheme.themeSource = settings.theme;
      if (!IS_MAC && win) try { win.setTitleBarOverlay(overlayColors()); } catch { /* older platforms */ }
    }
    if ((patch.theme || patch.look) && win) win.setBackgroundColor(windowBackground());
    if (patch.concurrency) queue.concurrency = Math.max(1, Math.min(4, Number(settings.concurrency) || 1));
    if (settings.ffmpegPath !== before) await engine.resolve(settings.ffmpegPath);
    return { ...settings, engine: engine.info() };
  });
  ipcMain.handle('ffmpeg:choose', async () => {
    const r = await dialog.showOpenDialog(win, {
      title: 'Locate your ffmpeg program',
      properties: ['openFile'],
      filters: FILTERS.ffmpeg,
    });
    if (r.canceled) return engine.info();
    settings.ffmpegPath = r.filePaths[0];
    saveSettings();
    return engine.resolve(settings.ffmpegPath);
  });
  ipcMain.handle('ffmpeg:reset', async () => {
    settings.ffmpegPath = '';
    saveSettings();
    return engine.resolve('');
  });
}

/* ---------------- downloaded tools ---------------- */
const binDir = () => path.join(app.getPath('userData'), 'bin');

/** Websites change often, so keep Morph's own yt-dlp fresh (checked at most every 3 days). */
async function autoUpdateYtdlp() {
  const y = engine.info().ytdlp;
  if (!y.ok || y.source !== 'downloaded') return;
  if (Date.now() - (settings.ytdlpChecked || 0) < 3 * 24 * 3600 * 1000) return;
  try {
    const latest = await installer.latestYtdlp();
    settings.ytdlpChecked = Date.now();
    saveSettings();
    if (latest && latest !== y.version) {
      await installer.installYtdlp(binDir());
      await engine.resolveYtdlp();
      send('engine:changed', engine.info());
    }
  } catch { /* offline — try again next time */ }
}

/* ---------------- lifecycle ---------------- */
const gotLock = SMOKE || app.requestSingleInstanceLock();
if (!gotLock) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

  app.whenReady().then(async () => {
    if (process.platform === 'win32') app.setAppUserModelId('io.github.morph.app');
    loadSettings();
    nativeTheme.themeSource = settings.theme;
    queue.concurrency = Math.max(1, Math.min(4, Number(settings.concurrency) || 1));
    engine.setManagedDir(binDir());
    await Promise.all([engine.resolve(settings.ffmpegPath), engine.resolveYtdlp()]);
    registerIpc();
    createWindow();

    nativeTheme.on('updated', () => {
      if (!IS_MAC && win) try { win.setTitleBarOverlay(overlayColors()); } catch { /* ignore */ }
    });

    if (SMOKE) runSmoke();
    else setTimeout(autoUpdateYtdlp, 8000);

    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });

  app.on('before-quit', () => queue.cancelAll());
  app.on('window-all-closed', () => { if (!IS_MAC) app.quit(); });
}

/* Screenshots the UI and exits — used to check the app renders (npm run smoke). */
function runSmoke() {
  const outDir = process.env.MORPH_SMOKE_OUT || path.join(__dirname, '..', '..', 'test-output');
  fs.mkdirSync(outDir, { recursive: true });
  const script = process.env.MORPH_SMOKE_SCRIPT || '';
  win.webContents.once('did-finish-load', async () => {
    try {
      await new Promise((r) => setTimeout(r, 1500));
      const shots = script ? script.split(process.env.MORPH_SMOKE_SEP || '|') : ['home'];
      for (const step of shots) {
        if (step !== 'home') await win.webContents.executeJavaScript(step);
        await new Promise((r) => setTimeout(r, 1400));
        const img = await win.webContents.capturePage();
        fs.writeFileSync(path.join(outDir, `smoke-${shots.indexOf(step)}.png`), img.toPNG());
      }
    } catch (e) {
      console.error('SMOKE FAILED', e);
    }
    app.quit();
  });
  const log = path.join(outDir, 'smoke-log.txt');
  fs.writeFileSync(log, '');
  win.webContents.on('console-message', (e) => {
    if (e.level === 'warning' || e.level === 'error') {
      console.error('[renderer]', e.message);
      fs.appendFileSync(log, e.message + '\n');
    }
  });
}
