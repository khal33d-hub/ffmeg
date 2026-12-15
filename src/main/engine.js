'use strict';
/**
 * engine.js — finds the FFmpeg/FFprobe binaries, reads media info,
 * and runs FFmpeg jobs with live progress. Pure Node: no Electron imports,
 * so it can be tested with plain `node`.
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const IS_WIN = process.platform === 'win32';
const EXE = IS_WIN ? '.exe' : '';

const bins = { ffmpeg: null, ffprobe: null, source: null, version: null };

function exists(p) {
  try { return !!p && fs.statSync(p).isFile(); } catch { return false; }
}

/** Path of a binary shipped through npm (ffmpeg-static / ffprobe-static). */
function bundledPath(moduleName) {
  try {
    let p = require(moduleName);
    if (p && typeof p === 'object') p = p.path;
    if (!p) return null;
    // Inside a packaged app the binaries live next to the asar archive.
    p = p.replace(`app.asar${path.sep}`, `app.asar.unpacked${path.sep}`);
    return exists(p) ? p : null;
  } catch { return null; }
}

/** Search PATH plus the usual install locations (GUI apps on macOS don't inherit the shell PATH). */
function findOnSystem(name) {
  const dirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  if (process.platform === 'darwin') dirs.push('/opt/homebrew/bin', '/usr/local/bin', '/opt/local/bin');
  else if (IS_WIN) {
    const local = process.env.LOCALAPPDATA || '';
    dirs.push(
      path.join(local, 'Microsoft', 'WinGet', 'Links'),
      'C:\\ffmpeg\\bin',
      path.join(process.env.ProgramFiles || 'C:\\Program Files', 'ffmpeg', 'bin'),
      path.join(process.env.USERPROFILE || '', 'scoop', 'shims'),
      'C:\\ProgramData\\chocolatey\\bin'
    );
  } else dirs.push('/usr/bin', '/usr/local/bin', '/snap/bin');
  for (const d of dirs) {
    const p = path.join(d, name + EXE);
    if (exists(p)) return p;
  }
  return null;
}

function readVersion(ffmpegPath) {
  return new Promise((resolve) => {
    try {
      const c = spawn(ffmpegPath, ['-version'], { windowsHide: true });
      let out = '';
      c.stdout.on('data', (d) => (out += d));
      c.on('error', () => resolve(null));
      c.on('close', () => {
        const m = out.match(/ffmpeg version (\S+)/);
        resolve(m ? m[1].replace(/-.*$/, '') : null);
      });
    } catch { resolve(null); }
  });
}

/* Test switches (used by the automated checks, never needed by users):
 *   MORPH_FORCE_BUNDLED=1  ignore FFmpeg installed on the system
 *   MORPH_SIMULATE_FRESH=1 behave like a computer with no FFmpeg / yt-dlp at all,
 *                          except copies Morph installed itself                     */
const FORCE_BUNDLED = !!process.env.MORPH_FORCE_BUNDLED;
const FRESH = !!process.env.MORPH_SIMULATE_FRESH;

/** Folder where Morph keeps tools it downloaded itself (set by main.js). */
let managedDir = null;
function setManagedDir(dir) { managedDir = dir; }
const managed = (name) => (managedDir && exists(path.join(managedDir, name + EXE)) ? path.join(managedDir, name + EXE) : null);

/**
 * Decide which binaries to use.
 * Order: your custom choice -> installed on the system -> bundled with Morph -> downloaded by Morph.
 */
async function resolve(customFfmpeg) {
  const candidates = [];
  if (customFfmpeg && exists(customFfmpeg)) {
    const dir = path.dirname(customFfmpeg);
    const probe = path.join(dir, 'ffprobe' + EXE);
    candidates.push({ ffmpeg: customFfmpeg, ffprobe: exists(probe) ? probe : null, source: 'custom' });
  }
  const sysF = FORCE_BUNDLED || FRESH ? null : findOnSystem('ffmpeg');
  if (sysF) candidates.push({ ffmpeg: sysF, ffprobe: findOnSystem('ffprobe'), source: 'system' });
  const bunF = FRESH ? null : bundledPath('ffmpeg-static');
  if (bunF) candidates.push({ ffmpeg: bunF, ffprobe: bundledPath('ffprobe-static'), source: 'bundled' });
  if (managed('ffmpeg')) candidates.push({ ffmpeg: managed('ffmpeg'), ffprobe: managed('ffprobe'), source: 'downloaded' });

  for (const c of candidates) {
    if (!c.ffprobe) c.ffprobe = (FRESH ? null : bundledPath('ffprobe-static')) || (FORCE_BUNDLED || FRESH ? null : findOnSystem('ffprobe')) || managed('ffprobe');
    const version = await readVersion(c.ffmpeg);
    if (version && c.ffprobe) {
      Object.assign(bins, c, { version });
      return info();
    }
  }
  Object.assign(bins, { ffmpeg: null, ffprobe: null, source: null, version: null });
  return info();
}

/* ---------------- yt-dlp (downloads from websites) ---------------- */
const ytdlp = { path: null, version: null, source: null };

function readYtdlpVersion(p) {
  return new Promise((resolve) => {
    try {
      const c = spawn(p, ['--version'], { windowsHide: true });
      let out = '';
      c.stdout.on('data', (d) => (out += d));
      c.on('error', () => resolve(null));
      c.on('close', (code) => resolve(code === 0 && /^\d{4}\.\d/.test(out.trim()) ? out.trim() : null));
    } catch { resolve(null); }
  });
}

/** Order: Morph's own copy (kept up to date automatically) -> installed on the system. */
async function resolveYtdlp() {
  const candidates = [];
  if (managed('yt-dlp')) candidates.push({ path: managed('yt-dlp'), source: 'downloaded' });
  const sys = FRESH ? null : findOnSystem('yt-dlp');
  if (sys) candidates.push({ path: sys, source: 'system' });
  for (const c of candidates) {
    const version = await readYtdlpVersion(c.path);
    if (version) { Object.assign(ytdlp, c, { version }); return { ...ytdlp }; }
  }
  Object.assign(ytdlp, { path: null, version: null, source: null });
  return { ...ytdlp };
}

function info() {
  return { ok: !!bins.ffmpeg, ...bins, ytdlp: { ok: !!ytdlp.path, ...ytdlp } };
}

/** Kill a process and everything it started (yt-dlp launches FFmpeg itself). */
function killTree(child) {
  if (!child || child.exitCode != null) return;
  if (IS_WIN) {
    try { spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true }); } catch { /* gone */ }
  } else {
    try { child.kill('SIGTERM'); } catch { /* gone */ }
    setTimeout(() => { try { child.kill('SIGKILL'); } catch { /* gone */ } }, 1500);
  }
}

/** Ask a website about a link: title, thumbnail, length… (no download). */
async function linkInfo(url) {
  if (!ytdlp.path) throw new Error('yt-dlp is not installed');
  // Accept only web links. "--" stops yt-dlp reading the link as an option (e.g. --exec).
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url.trim())) throw new Error('That doesn’t look like a web link.');
  const out = await collect(ytdlp.path, ['-J', '--no-playlist', '--no-warnings', '--socket-timeout', '20', '--', url.trim()], {
    timeout: 45000, env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' },
  });
  const j = JSON.parse(out);
  return {
    title: j.title || j.fulltitle || '',
    uploader: j.uploader || j.channel || j.uploader_id || '',
    duration: Number(j.duration) || 0,
    thumbnail: j.thumbnail || '',
    site: j.extractor_key || j.extractor || '',
    width: j.width || 0,
    height: j.height || 0,
  };
}

function friendlyYtdlpError(text) {
  const s = text || '';
  const rules = [
    [/Unsupported URL/i, "That website or link isn't supported. Check the link, or try a direct link to the video."],
    [/logged.?in|log ?in|sign ?in|--cookies|account credentials|private|NSFW|age.?restrict/i, "This video is private, age-restricted or needs you to be logged in, so it can't be downloaded."],
    [/HTTP Error 404|not found|does not exist|has been removed|unavailable/i, 'The video was not found. It may have been deleted, or the link is wrong.'],
    [/IP address is blocked|not available in your (country|region)|geo.?restrict/i, 'This website blocks this video in your country or network.'],
    [/HTTP Error 429|rate.?limit|too many requests/i, 'The website is limiting downloads right now. Wait a few minutes and try again.'],
    [/No video could be found|no video formats|Requested format is not available/i, "There's no video in that post (it might be a photo or text only)."],
    [/getaddrinfo|Unable to download webpage|timed out|Connection|network/i, "Couldn't reach the website. Check your internet connection."],
    [/ffmpeg.*not (found|installed)/i, 'FFmpeg is needed to finish this download. Set it up in Settings.'],
  ];
  for (const [re, msg] of rules) if (re.test(s)) return msg;
  return "The download didn't work. Updating yt-dlp in Settings often fixes this, because websites change often.";
}

/**
 * Run yt-dlp. Reports { progress, speed (bytes/s), eta, stage }. Resolves with the saved file path.
 */
function runYtdlp(args, { onProgress } = {}) {
  if (!ytdlp.path) throw new Error('yt-dlp is not installed');
  const child = spawn(ytdlp.path, args, { windowsHide: true, env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' } });
  let log = '';
  let cancelled = false;
  let file = null;
  let stage = 0;
  let lastP = 0;
  const bufs = { out: '', err: '' };
  const handle = (which) => (d) => {
    const text = String(d);
    log += text;
    if (log.length > 20000) log = log.slice(-20000);
    const lines = (bufs[which] + text).split(/\r?\n/);
    bufs[which] = lines.pop();
    for (const line of lines) {
      if (line.startsWith('MORPHF ')) file = line.slice(7).trim();
      else if (line.startsWith('MORPHP ')) {
        const [down, total, est, speed, eta] = line.slice(7).trim().split(/\s+/).map((x) => Number(x));
        const t = (Number.isFinite(total) && total) || (Number.isFinite(est) && est);
        if (!t) continue;
        const p = Math.min(1, down / t);
        if (!Number.isFinite(p)) continue;
        if (p + 0.2 < lastP) stage++; // a new file started (video, then audio)
        lastP = p;
        onProgress && onProgress({ progress: p, speed: Number.isFinite(speed) ? speed : 0, eta: Number.isFinite(eta) ? eta : null, stage });
      } else if (/\[(Merger|ExtractAudio|VideoConvertor|FixupM3u8|Fixup\w*)\]/.test(line)) {
        onProgress && onProgress({ progress: 0.995, finishing: true });
      }
    }
  };
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stdout.on('data', handle('out'));
  child.stderr.on('data', handle('err'));
  const promise = new Promise((resolve, reject) => {
    child.on('error', (e) => reject(Object.assign(new Error('Could not start yt-dlp: ' + e.message), { detail: e.message })));
    child.on('close', (code) => {
      for (const k of ['out', 'err']) if (bufs[k].startsWith('MORPHF ')) file = bufs[k].slice(7).trim();
      if (cancelled) return reject(Object.assign(new Error('Cancelled'), { cancelled: true }));
      if (code === 0 && file) return resolve(file);
      const errLines = log.split('\n').filter((l) => /ERROR|error/i.test(l)).join('\n');
      const err = new Error(friendlyYtdlpError(errLines || log));
      err.detail = (errLines || log).trim().slice(-4000) || `yt-dlp exited with code ${code}`;
      reject(err);
    });
  });
  return { promise, cancel: () => { cancelled = true; killTree(child); }, child };
}

function collect(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const c = spawn(cmd, args, { windowsHide: true, ...opts });
    let out = '', err = '';
    c.stdout.setEncoding('utf8');
    c.stdout.on('data', (d) => (out += d));
    c.stderr.on('data', (d) => (err += d));
    c.on('error', reject);
    c.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error(err.trim() || `exit code ${code}`))));
  });
}

function parseRate(r) {
  if (!r || r === '0/0') return 0;
  const [a, b] = String(r).split('/').map(Number);
  return b ? a / b : a;
}

const probeCache = new Map();

/** Read everything useful about a media file. */
async function probe(file) {
  if (!bins.ffprobe) throw new Error('FFprobe is not available');
  const st = fs.statSync(file);
  const key = `${file}|${st.size}|${st.mtimeMs}`;
  if (probeCache.has(key)) return probeCache.get(key);

  const out = await collect(bins.ffprobe, ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file]);
  const j = JSON.parse(out);
  const streams = j.streams || [];
  const fmt = j.format || {};
  const v = streams.find((s) => s.codec_type === 'video' && !(s.disposition && s.disposition.attached_pic));
  const a = streams.find((s) => s.codec_type === 'audio');

  let rotation = 0;
  if (v) {
    if (v.tags && v.tags.rotate) rotation = Number(v.tags.rotate) || 0;
    const sd = (v.side_data_list || []).find((d) => d.rotation != null);
    if (sd) rotation = Number(sd.rotation) || 0;
  }
  let width = v ? v.width : 0, height = v ? v.height : 0;
  if (Math.abs(rotation) % 180 === 90) [width, height] = [height, width];

  const formatName = fmt.format_name || '';
  const isImage = !!v && !a && /(^|,)(image2|[a-z0-9]+_pipe)(,|$)/.test(formatName);
  const duration = parseFloat(fmt.duration) || parseFloat(v && v.duration) || parseFloat(a && a.duration) || 0;

  const result = {
    path: file,
    name: path.basename(file),
    size: Number(fmt.size) || st.size,
    duration: isImage ? 0 : duration,
    kind: isImage ? 'image' : v ? 'video' : a ? 'audio' : 'unknown',
    format: formatName,
    formatLong: fmt.format_long_name || formatName,
    bitrate: Number(fmt.bit_rate) || 0,
    width, height, rotation,
    fps: v ? Math.round(parseRate(v.avg_frame_rate || v.r_frame_rate) * 100) / 100 : 0,
    hasVideo: !!v,
    hasAudio: !!a,
    video: v ? {
      codec: v.codec_name, codecLong: v.codec_long_name, pixFmt: v.pix_fmt,
      bitrate: Number(v.bit_rate) || 0, profile: v.profile || '',
    } : null,
    audio: a ? {
      codec: a.codec_name, codecLong: a.codec_long_name, channels: a.channels,
      layout: a.channel_layout || '', sampleRate: Number(a.sample_rate) || 0, bitrate: Number(a.bit_rate) || 0,
    } : null,
    streams: streams.map((s) => ({
      index: s.index, type: s.codec_type, codec: s.codec_name,
      language: (s.tags && s.tags.language) || '', title: (s.tags && s.tags.title) || '',
    })),
    tags: fmt.tags || {},
  };
  probeCache.set(key, result);
  return result;
}

/** Make a small preview picture (or a waveform for audio files). Returns the image path. */
async function thumbnail(file, info) {
  const dir = path.join(os.tmpdir(), 'morph-thumbs');
  fs.mkdirSync(dir, { recursive: true });
  const st = fs.statSync(file);
  const hash = crypto.createHash('md5').update(`${file}|${st.size}|${st.mtimeMs}`).digest('hex');
  const out = path.join(dir, hash + '.png');
  if (exists(out)) return out;
  let args;
  if (info.hasVideo) {
    const t = info.duration > 2 ? Math.min(info.duration * 0.1, 30) : 0;
    args = ['-ss', String(t), '-i', file, '-frames:v', '1', '-vf', 'scale=640:-2', '-update', '1', out];
  } else if (info.hasAudio) {
    args = ['-i', file, '-filter_complex', 'aformat=channel_layouts=mono,showwavespic=s=1200x240:colors=0xB69CFF', '-frames:v', '1', '-update', '1', out];
  } else return null;
  await collect(bins.ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
  return exists(out) ? out : null;
}

/** Turn FFmpeg's error output into something a normal person can understand. */
function friendlyError(stderr) {
  const s = stderr || '';
  const rules = [
    [/No such file or directory/i, "One of the files couldn't be found. It may have been moved or renamed."],
    [/Invalid data found when processing input/i, "This file doesn't look like a media file that can be read. It may be damaged."],
    [/matches no streams|does not contain any stream|Output file .* does not contain any stream/i, "The file doesn't have the kind of content this tool needs (for example, no audio track)."],
    [/Permission denied/i, "Morph isn't allowed to write to that folder. Try choosing a different save location in Settings."],
    [/No space left on device/i, 'Your disk is full. Free up some space and try again.'],
    [/Unknown encoder|Encoder .* not found/i, "Your copy of FFmpeg doesn't include the encoder needed. Try the bundled FFmpeg in Settings."],
    [/Unable to open|Error opening (input|output)/i, "A file couldn't be opened. Check that it isn't open in another program."],
    [/height not divisible by 2|width not divisible by 2/i, 'The video size is an odd number of pixels. Try picking a preset size.'],
    [/Error while filtering|Error initializing filter|Invalid argument/i, "Those settings didn't work for this file. Try a different option."],
  ];
  for (const [re, msg] of rules) if (re.test(s)) return msg;
  return 'Something went wrong while processing this file.';
}

/**
 * Run FFmpeg. Returns { promise, cancel }.
 * onProgress({ progress 0..1, time, speed })
 */
function run(args, { duration = 0, cwd, onProgress, report = false } = {}) {
  if (!bins.ffmpeg) throw new Error('FFmpeg is not available');
  // report: keep the effects' own messages (measurements) instead of errors only.
  const full = ['-hide_banner', '-nostdin', '-loglevel', report ? 'info' : 'error', '-y', '-nostats', '-progress', 'pipe:1', ...args];
  const child = spawn(bins.ffmpeg, full, { cwd, windowsHide: true });
  let stderr = '';
  let buf = '';
  let cancelled = false;
  const state = { time: 0, speed: 0 };

  child.stdout.on('data', (d) => {
    buf += d.toString();
    const lines = buf.split(/\r?\n/);
    buf = lines.pop();
    for (const line of lines) {
      const i = line.indexOf('=');
      if (i < 0) continue;
      const k = line.slice(0, i).trim();
      const v = line.slice(i + 1).trim();
      if (k === 'out_time_us' || k === 'out_time_ms') {
        const n = Number(v);
        if (Number.isFinite(n) && n >= 0) state.time = n / 1e6;
      } else if (k === 'speed') {
        state.speed = parseFloat(v) || 0;
      } else if (k === 'progress') {
        const p = v === 'end' ? 1 : duration > 0 ? Math.min(state.time / duration, 0.999) : null;
        onProgress && onProgress({ progress: p, time: state.time, speed: state.speed });
      }
    }
  });
  child.stderr.on('data', (d) => {
    stderr += d.toString();
    if (stderr.length > 20000 && !report) stderr = stderr.slice(-20000);
    if (stderr.length > 400000) stderr = stderr.slice(-400000);
  });

  const promise = new Promise((resolve, reject) => {
    child.on('error', (e) => reject(Object.assign(new Error('Could not start FFmpeg: ' + e.message), { detail: e.message })));
    child.on('close', (code) => {
      if (cancelled) return reject(Object.assign(new Error('Cancelled'), { cancelled: true }));
      if (code === 0) return resolve(report ? stderr : undefined);
      const err = new Error(friendlyError(stderr));
      err.detail = stderr.trim() || `FFmpeg exited with code ${code}`;
      reject(err);
    });
  });

  function cancel() {
    if (cancelled) return;
    cancelled = true;
    try { child.kill('SIGTERM'); } catch { /* already gone */ }
    setTimeout(() => { try { child.kill('SIGKILL'); } catch { /* gone */ } }, 1500);
  }

  return { promise, cancel, child };
}

/** Render an argument list the way you'd type it in a terminal. */
function commandString(args, bin = 'ffmpeg') {
  const q = (a) => (a === '' ? '""' : /[\s"'&|<>^;()]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a);
  return [bin, ...args.map(q)].join(' ');
}

module.exports = {
  resolve, resolveYtdlp, setManagedDir, info, probe, thumbnail, run, runYtdlp, linkInfo, commandString, friendlyError, bins, ytdlp,
};
