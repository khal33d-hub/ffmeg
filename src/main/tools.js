'use strict';
/**
 * tools.js — every tool Morph offers.
 *
 * Each tool describes:
 *   - fields:  the options shown to the user (rendered automatically by the UI)
 *   - plan():  what the output file will be called and its extension
 *   - args():  the FFmpeg arguments that do the work
 *   - duration(): how long the output will be (used for the progress bar)
 *
 * To add a new tool, add an object to TOOLS. That's it.
 */
const path = require('path');
const fs = require('fs');
const os = require('os');
const engine = require('./engine');
const filters = require('./filters');

const VIDEO_OUT = ['mp4', 'mov', 'mkv', 'webm', 'avi'];
const AUDIO_OUT = ['mp3', 'm4a', 'wav', 'flac', 'ogg', 'opus', 'aac'];
const IMAGE_OUT = ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'tif', 'tiff'];

const extOf = (p) => path.extname(p).slice(1).toLowerCase();
const even = (n) => Math.max(2, Math.round(n / 2) * 2);
const t = (n) => String(Math.max(0, Math.round(n * 1000) / 1000));

function keepVideoExt(file) { const e = extOf(file); return ['mp4', 'mov', 'mkv', 'webm', 'm4v'].includes(e) ? e : 'mp4'; }
function keepAudioExt(file) { const e = extOf(file); return AUDIO_OUT.includes(e) ? e : 'mp3'; }
function keepImageExt(file) { const e = extOf(file); return IMAGE_OUT.includes(e) ? e : 'png'; }
function keepExt(file, info) {
  if (info.kind === 'image') return keepImageExt(file);
  if (info.kind === 'audio') return keepAudioExt(file);
  return keepVideoExt(file);
}

/* ---------- encoder helpers ---------- */
const CRF = {
  h264: { high: 18, balanced: 23, small: 28 },
  h265: { high: 22, balanced: 27, small: 31 },
  vp9: { high: 24, balanced: 31, small: 38 },
};

function vcodec(ext, { quality = 'balanced', codec = 'h264', crf } = {}) {
  if (ext === 'webm') {
    return ['-c:v', 'libvpx-vp9', '-crf', String(crf != null ? crf + 8 : CRF.vp9[quality]), '-b:v', '0', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '4'];
  }
  if (ext === 'avi') return ['-c:v', 'mpeg4', '-q:v', quality === 'high' ? '2' : quality === 'small' ? '6' : '4'];
  if (ext === 'gif') return [];
  if (codec === 'h265') {
    const a = ['-c:v', 'libx265', '-crf', String(crf != null ? crf + 4 : CRF.h265[quality]), '-preset', 'medium', '-pix_fmt', 'yuv420p', '-x265-params', 'log-level=error'];
    if (['mp4', 'mov', 'm4v'].includes(ext)) a.push('-tag:v', 'hvc1');
    return a;
  }
  return ['-c:v', 'libx264', '-crf', String(crf != null ? crf : CRF.h264[quality]), '-preset', 'medium', '-pix_fmt', 'yuv420p'];
}

function acodec(ext, kbps) {
  switch (ext) {
    case 'mp3': return kbps ? ['-c:a', 'libmp3lame', '-b:a', kbps + 'k'] : ['-c:a', 'libmp3lame', '-q:a', '2'];
    case 'wav': return ['-c:a', 'pcm_s16le'];
    case 'flac': return ['-c:a', 'flac'];
    case 'ogg': return kbps ? ['-c:a', 'libvorbis', '-b:a', kbps + 'k'] : ['-c:a', 'libvorbis', '-q:a', '5'];
    case 'opus': case 'webm': return ['-c:a', 'libopus', '-b:a', (kbps || 128) + 'k'];
    case 'avi': return ['-c:a', 'libmp3lame', '-b:a', (kbps || 192) + 'k'];
    default: return ['-c:a', 'aac', '-b:a', (kbps || 192) + 'k'];
  }
}

const mux = (ext) => (['mp4', 'mov', 'm4v', 'm4a'].includes(ext) ? ['-movflags', '+faststart'] : []);

function imageArgs(ext, quality = 'balanced') {
  const a = ['-frames:v', '1', '-update', '1'];
  if (ext === 'jpg' || ext === 'jpeg') a.push('-q:v', { high: '2', balanced: '4', small: '8' }[quality] || '3');
  if (ext === 'webp') a.push('-quality', { high: '92', balanced: '80', small: '60' }[quality] || '80');
  return a;
}

/** Full set of encoder args for an output extension. */
function encode(ext, info, o = {}) {
  if (IMAGE_OUT.includes(ext)) return imageArgs(ext, o.quality);
  if (ext === 'gif') return [];
  if (AUDIO_OUT.includes(ext)) return [...acodec(ext, o.kbps), ...mux(ext)];
  const audio = info.hasAudio && !o.noAudio ? acodec(ext, o.kbps) : ['-an'];
  return [...vcodec(ext, o), ...audio, ...mux(ext)];
}

function range(opts, info) {
  const dur = info.duration || 0;
  const r = opts.range || {};
  let s = Math.max(0, Number(r.start) || 0);
  let e = r.end == null || r.end === '' ? dur : Number(r.end);
  if (dur) { s = Math.min(s, dur); e = Math.min(e, dur); }
  if (!(e > s)) e = dur || s + 1;
  return { start: s, end: e, length: e - s };
}

/** Scale so the shorter side becomes `target` px (only shrinks unless allowUp). */
function scaleShortSide(info, target, allowUp = false) {
  if (!target || !info.width || !info.height) return null;
  const short = Math.min(info.width, info.height);
  if (!allowUp && short <= target) return null;
  return info.width >= info.height ? `scale=-2:${even(target)}` : `scale=${even(target)}:-2`;
}

function atempoChain(f) {
  const parts = [];
  while (f > 2) { parts.push(2); f /= 2; }
  while (f < 0.5) { parts.push(0.5); f /= 0.5; }
  parts.push(f);
  return parts.map((x) => `atempo=${+x.toFixed(5)}`).join(',');
}

/* ---------- reusable fields ---------- */
const QUALITY = {
  id: 'quality', type: 'choice', label: 'Quality', default: 'balanced',
  options: [
    { value: 'high', label: 'Best', hint: 'Bigger file' },
    { value: 'balanced', label: 'Balanced', hint: 'Recommended' },
    { value: 'small', label: 'Smallest', hint: 'Lower quality' },
  ],
};
const CODEC = {
  id: 'codec', type: 'choice', label: 'Video codec', default: 'h264', advanced: true,
  options: [
    { value: 'h264', label: 'H.264', hint: 'Plays everywhere' },
    { value: 'h265', label: 'H.265 / HEVC', hint: 'About 40% smaller, needs newer devices' },
  ],
};
const RANGE = { id: 'range', type: 'range', label: 'Part of the file to use' };

/* ---------- the tools ---------- */
const TOOLS = [
  /* ===== Essentials ===== */
  {
    id: 'convert', name: 'Convert', category: 'Essentials', icon: 'convert', color: '#7c5cff',
    tagline: 'Change a file into another format',
    description: 'Turn any video, audio or image into the format you need, for example MP4, MP3, WAV or GIF.',
    keywords: ['format', 'mp4', 'mp3', 'mov', 'mkv', 'webm', 'wav', 'flac', 'jpg', 'png', 'change', 'transcode'],
    accepts: ['video', 'audio', 'image'], multi: 'batch', verb: 'Convert',
    fields: [
      {
        id: 'format', type: 'choice', label: 'Convert to', default: 'mp4', style: 'grid',
        options: [
          { value: 'mp4', label: 'MP4', group: 'Video', hint: 'Works everywhere' },
          { value: 'mov', label: 'MOV', group: 'Video', hint: 'Apple / editing' },
          { value: 'mkv', label: 'MKV', group: 'Video', hint: 'Flexible' },
          { value: 'webm', label: 'WebM', group: 'Video', hint: 'For websites' },
          { value: 'avi', label: 'AVI', group: 'Video', hint: 'Older players' },
          { value: 'mp3', label: 'MP3', group: 'Audio', hint: 'Music, podcasts' },
          { value: 'm4a', label: 'M4A', group: 'Audio', hint: 'Apple devices' },
          { value: 'wav', label: 'WAV', group: 'Audio', hint: 'Uncompressed' },
          { value: 'flac', label: 'FLAC', group: 'Audio', hint: 'Lossless' },
          { value: 'ogg', label: 'OGG', group: 'Audio', hint: 'Open format' },
          { value: 'opus', label: 'Opus', group: 'Audio', hint: 'Tiny & great' },
          { value: 'gif', label: 'GIF', group: 'Image', hint: 'Animated' },
          { value: 'jpg', label: 'JPG', group: 'Image', hint: 'Photos' },
          { value: 'png', label: 'PNG', group: 'Image', hint: 'Sharp, lossless' },
          { value: 'webp', label: 'WebP', group: 'Image', hint: 'Small, modern' },
        ],
      },
      { ...QUALITY, showIf: { format: ['mp4', 'mov', 'mkv', 'webm', 'avi', 'jpg', 'webp'] } },
      { ...CODEC, showIf: { format: ['mp4', 'mov', 'mkv'] } },
    ],
    plan: ({ opts }) => ({ ext: opts.format, suffix: 'converted' }),
    args({ input, output, info, opts }) {
      const f = opts.format;
      if (f === 'gif') {
        const w = Math.min(info.width || 480, 480);
        return ['-i', input, '-vf', `fps=12,scale=${w}:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5`, '-loop', '0', output];
      }
      if (AUDIO_OUT.includes(f)) return ['-i', input, '-vn', ...encode(f, info), output];
      if (IMAGE_OUT.includes(f)) return ['-i', input, ...encode(f, info, opts), output];
      return ['-i', input, '-map', '0:v:0?', '-map', '0:a:0?', ...encode(f, info, opts), output];
    },
  },
  {
    id: 'compress', name: 'Compress', category: 'Essentials', icon: 'compress', color: '#22c3a6',
    tagline: 'Make files smaller to share or send',
    description: 'Make big videos smaller so they fit in emails, chats and uploads.',
    keywords: ['shrink', 'smaller', 'size', 'reduce', 'email', 'whatsapp', 'discord', 'optimize'],
    accepts: ['video', 'audio'], multi: 'batch', verb: 'Compress',
    fields: [
      {
        id: 'mode', type: 'choice', label: 'How should we compress?', default: 'quality',
        options: [
          { value: 'quality', label: 'Pick a quality', hint: 'Simple and reliable' },
          { value: 'size', label: 'Hit a file size', hint: 'e.g. under 25 MB' },
        ],
      },
      {
        id: 'level', type: 'slider', label: 'Balance', min: 1, max: 5, step: 1, default: 3,
        ends: ['Smallest file', 'Best quality'], valueLabels: ['Tiny', 'Small', 'Balanced', 'Good', 'Excellent'],
        showIf: { mode: ['quality'] },
      },
      {
        id: 'targetMB', type: 'number', label: 'Target size', unit: 'MB', min: 1, max: 100000, default: 25,
        hint: 'Discord: 10 MB · WhatsApp: 16 MB · Email: 20 to 25 MB', presets: [8, 10, 16, 25, 50, 100],
        showIf: { mode: ['size'] },
      },
      {
        id: 'maxHeight', type: 'choice', label: 'Also limit resolution', default: '0',
        options: [
          { value: '0', label: 'Keep original' },
          { value: '1080', label: '1080p' },
          { value: '720', label: '720p' },
          { value: '480', label: '480p' },
        ],
      },
      CODEC,
    ],
    plan: ({ info }) => ({ ext: info.hasVideo ? 'mp4' : 'mp3', suffix: 'compressed' }),
    args({ input, output, info, opts }) {
      const level = Math.min(5, Math.max(1, Number(opts.level) || 3));
      if (!info.hasVideo) {
        let kbps = [64, 96, 128, 160, 192][level - 1];
        if (opts.mode === 'size' && info.duration) kbps = Math.max(32, Math.min(320, Math.floor((opts.targetMB * 8192) / info.duration)));
        return ['-i', input, '-vn', '-c:a', 'libmp3lame', '-b:a', kbps + 'k', output];
      }
      const vf = scaleShortSide(info, Number(opts.maxHeight));
      const a = ['-i', input, '-map', '0:v:0', '-map', '0:a:0?'];
      if (vf) a.push('-vf', vf);
      if (opts.mode === 'size' && info.duration) {
        const totalK = (opts.targetMB * 8192) / info.duration * 0.96; // leave room for container overhead
        const audioK = info.hasAudio ? Math.min(128, Math.max(48, Math.floor(totalK * 0.12))) : 0;
        const videoK = Math.max(80, Math.floor(totalK - audioK));
        const enc = opts.codec === 'h265' ? ['-c:v', 'libx265', '-tag:v', 'hvc1', '-x265-params', 'log-level=error'] : ['-c:v', 'libx264'];
        a.push(...enc, '-preset', 'medium', '-b:v', videoK + 'k', '-maxrate', Math.floor(videoK * 1.3) + 'k', '-bufsize', videoK * 2 + 'k', '-pix_fmt', 'yuv420p');
        a.push(...(info.hasAudio ? ['-c:a', 'aac', '-b:a', audioK + 'k'] : ['-an']));
      } else {
        const crf = [32, 28, 25, 22, 19][level - 1];
        a.push(...vcodec('mp4', { codec: opts.codec, crf }), ...(info.hasAudio ? acodec('mp4', level <= 2 ? 96 : 128) : ['-an']));
      }
      return [...a, '-movflags', '+faststart', output];
    },
  },
  {
    id: 'trim', name: 'Trim & Cut', category: 'Essentials', icon: 'trim', color: '#ff8a3d',
    tagline: 'Keep only the part you want',
    description: 'Drag the handles to choose the start and end. Everything outside is cut away.',
    keywords: ['cut', 'clip', 'shorten', 'split', 'start', 'end', 'segment'],
    accepts: ['video', 'audio'], multi: 'batch', verb: 'Trim', needsPreview: true,
    fields: [
      { ...RANGE, label: 'Keep this part' },
      {
        id: 'mode', type: 'choice', label: 'Cutting method', default: 'precise',
        options: [
          { value: 'precise', label: 'Precise', hint: 'Exact to the frame' },
          { value: 'fast', label: 'Instant', hint: 'No quality loss, cuts may shift slightly' },
        ],
      },
    ],
    plan: ({ input, info, opts }) => ({ ext: opts.mode === 'fast' || info.kind === 'audio' ? keepExt(input, info) : keepVideoExt(input), suffix: 'trimmed' }),
    duration: ({ info, opts }) => range(opts, info).length,
    args({ input, output, info, opts }) {
      const r = range(opts, info);
      const head = ['-ss', t(r.start), '-i', input, '-t', t(r.length)];
      if (opts.mode === 'fast') return [...head, '-map', '0:v:0?', '-map', '0:a?', '-c', 'copy', '-avoid_negative_ts', 'make_zero', output];
      if (info.kind === 'audio') return [...head, '-vn', ...encode(extOf(output), info), output];
      return [...head, '-map', '0:v:0?', '-map', '0:a:0?', ...encode(extOf(output), info, { crf: 18 }), output];
    },
  },
  {
    id: 'extract-audio', name: 'Extract Audio', category: 'Audio', icon: 'music', color: '#ff5ca8',
    tagline: 'Pull the sound out of a video',
    description: 'Save the sound of a video as an audio file, for example music, a podcast or a voice note.',
    keywords: ['mp3', 'sound', 'music', 'rip', 'audio only', 'podcast', 'song'],
    accepts: ['video', 'audio'], multi: 'batch', verb: 'Extract audio from',
    fields: [
      {
        id: 'format', type: 'choice', label: 'Audio format', default: 'mp3',
        options: [
          { value: 'mp3', label: 'MP3', hint: 'Plays anywhere' },
          { value: 'm4a', label: 'M4A', hint: 'Apple friendly' },
          { value: 'wav', label: 'WAV', hint: 'Uncompressed' },
          { value: 'flac', label: 'FLAC', hint: 'Lossless' },
          { value: 'ogg', label: 'OGG', hint: 'Open format' },
        ],
      },
      {
        id: 'kbps', type: 'choice', label: 'Sound quality', default: '192', showIf: { format: ['mp3', 'm4a', 'ogg'] },
        options: [
          { value: '128', label: 'Good', hint: '128 kbps' },
          { value: '192', label: 'Great', hint: '192 kbps' },
          { value: '320', label: 'Best', hint: '320 kbps' },
        ],
      },
    ],
    plan: ({ opts }) => ({ ext: opts.format, suffix: 'audio' }),
    args: ({ input, output, info, opts }) => ['-i', input, '-vn', '-map', '0:a:0', ...encode(opts.format, info, { kbps: Number(opts.kbps) }), output],
  },

  {
    id: 'download', name: 'Download from Link', category: 'Essentials', icon: 'download', color: '#06b6d4',
    tagline: 'Save videos from TikTok, X & more',
    description: 'Paste a link from TikTok, X (Twitter), Instagram, Facebook, Reddit, YouTube or 1,000+ other sites. A direct link to a video file also works.',
    keywords: ['download', 'link', 'url', 'tiktok', 'twitter', 'x', 'instagram', 'youtube', 'facebook', 'reddit', 'save', 'grab', 'stream', 'm3u8'],
    input: 'url', engine: 'ytdlp', accepts: ['link'], multi: 'batch', verb: 'Download',
    fields: [
      {
        id: 'what', type: 'choice', label: 'What do you want?', default: 'video',
        options: [
          { value: 'video', label: 'Video', hint: 'MP4 with sound', icon: 'video' },
          { value: 'audio', label: 'Sound only', hint: 'Just the audio', icon: 'music' },
        ],
      },
      {
        id: 'quality', type: 'choice', label: 'Video quality', default: 'best', showIf: { what: ['video'] },
        options: [
          { value: 'best', label: 'Best', hint: 'Highest available' },
          { value: '1080', label: '1080p', hint: 'Full HD' },
          { value: '720', label: '720p', hint: 'Smaller file' },
          { value: '480', label: '480p', hint: 'Smallest' },
        ],
      },
      {
        id: 'audioFormat', type: 'choice', label: 'Audio format', default: 'mp3', showIf: { what: ['audio'] },
        options: [
          { value: 'mp3', label: 'MP3', hint: 'Plays anywhere' },
          { value: 'm4a', label: 'M4A', hint: 'Best quality, no re-encoding' },
        ],
      },
    ],
    /** Arguments for yt-dlp. MORPHP/MORPHF lines are parsed by engine.runYtdlp for progress and the final file. */
    ytArgs({ url, outDir, opts, ffmpeg }) {
      const a = [
        '--no-playlist', '--newline', '--no-colors', '--progress', '--no-mtime', '--no-simulate', '--encoding', 'utf-8',
        '--progress-template', 'download:MORPHP %(progress.downloaded_bytes)s %(progress.total_bytes)s %(progress.total_bytes_estimate)s %(progress.speed)s %(progress.eta)s',
        '--print', 'after_move:MORPHF %(filepath)s',
        // A % in the folder name would be read as a template field, so escape it.
        '-o', path.join(outDir.replace(/%/g, '%%'), '%(title).80B [%(id)s].%(ext)s'),
      ];
      if (process.platform === 'win32') a.push('--windows-filenames');
      if (ffmpeg) a.push('--ffmpeg-location', ffmpeg);
      if (opts.what === 'audio') {
        a.push('-f', 'ba/b', '-x', '--audio-format', opts.audioFormat === 'm4a' ? 'm4a' : 'mp3', '--audio-quality', '0');
      } else {
        // Prefer H.264 + AAC so the file plays everywhere (phones, Windows, QuickTime).
        const res = opts.quality === 'best' ? 'res' : `res:${Number(opts.quality) || 1080}`;
        a.push('-f', 'bv*+ba/b', '-S', `${res},vcodec:h264,acodec:aac`, '--merge-output-format', 'mp4');
      }
      a.push('--', url);
      return a;
    },
  },

  /* ===== Edit ===== */
  {
    id: 'resize', name: 'Resize & Crop', category: 'Video', icon: 'crop', color: '#3db5ff',
    tagline: 'Change size or shape for any screen',
    description: 'Make videos and pictures smaller, or reshape them for Instagram, TikTok, YouTube and more.',
    keywords: ['scale', 'resolution', '1080p', '720p', '4k', 'square', 'vertical', 'tiktok', 'instagram', 'reels', 'shorts', 'aspect'],
    accepts: ['video', 'image'], multi: 'batch', verb: 'Resize',
    fields: [
      {
        id: 'shape', type: 'choice', label: 'Shape', default: 'original', style: 'grid',
        options: [
          { value: 'original', label: 'Original', hint: 'Keep shape', icon: 'shape-original' },
          { value: '1:1', label: 'Square', hint: '1:1 · Instagram', icon: 'shape-square' },
          { value: '9:16', label: 'Vertical', hint: '9:16 · TikTok, Reels', icon: 'shape-vertical' },
          { value: '16:9', label: 'Wide', hint: '16:9 · YouTube', icon: 'shape-wide' },
          { value: '4:5', label: 'Portrait', hint: '4:5 · Instagram feed', icon: 'shape-portrait' },
        ],
      },
      {
        id: 'fit', type: 'choice', label: 'How to fit', default: 'blur', showIf: { shape: ['1:1', '9:16', '16:9', '4:5'] },
        options: [
          { value: 'crop', label: 'Crop to fill', hint: 'Cuts off the edges' },
          { value: 'blur', label: 'Blurred background', hint: 'Shows everything' },
          { value: 'bars', label: 'Black bars', hint: 'Classic letterbox' },
        ],
      },
      {
        id: 'size', type: 'choice', label: 'Size', default: '720',
        options: [
          { value: 'keep', label: 'Keep size' },
          { value: '2160', label: '4K', hint: '2160p' },
          { value: '1080', label: 'Full HD', hint: '1080p' },
          { value: '720', label: 'HD', hint: '720p' },
          { value: '480', label: 'SD', hint: '480p' },
          { value: '360', label: 'Small', hint: '360p' },
        ],
      },
      { ...QUALITY, advanced: true },
    ],
    plan: ({ input, info }) => ({ ext: keepExt(input, info), suffix: 'resized' }),
    args({ input, output, info, opts }) {
      const ext = extOf(output);
      const srcShort = Math.min(info.width, info.height) || 720;
      const S = opts.size === 'keep' ? srcShort : Number(opts.size);
      let vf;
      if (opts.shape === 'original') {
        vf = opts.size === 'keep' ? null : scaleShortSide(info, S, true);
      } else {
        const [aw, ah] = opts.shape.split(':').map(Number);
        const A = aw / ah;
        const W = A >= 1 ? even(S * A) : even(S);
        const H = A >= 1 ? even(S) : even(S / A);
        if (opts.fit === 'crop') vf = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1`;
        else if (opts.fit === 'bars') vf = `scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1`;
        else vf = `split[a][b];[a]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=24:4[bg];[b]scale=${W}:${H}:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1`;
      }
      return ['-i', input, ...(vf ? ['-vf', vf] : []), ...encode(ext, info, opts), output];
    },
  },
  {
    id: 'rotate', name: 'Rotate & Flip', category: 'Edit', icon: 'rotate', color: '#a78bfa',
    tagline: 'Fix sideways or mirrored videos',
    description: 'Turn videos and photos the right way up, or mirror them.',
    keywords: ['turn', 'sideways', 'upside down', 'mirror', 'flip', 'orientation', '90'],
    accepts: ['video', 'image'], multi: 'batch', verb: 'Rotate',
    fields: [
      {
        id: 'turn', type: 'choice', label: 'What should we do?', default: 'cw', style: 'grid',
        options: [
          { value: 'cw', label: 'Rotate right', hint: '90° clockwise', icon: 'rotate-cw' },
          { value: 'ccw', label: 'Rotate left', hint: '90° counter-clockwise', icon: 'rotate-ccw' },
          { value: '180', label: 'Upside down', hint: 'Turn 180°', icon: 'rotate-180' },
          { value: 'hflip', label: 'Mirror', hint: 'Flip left and right', icon: 'flip-h' },
          { value: 'vflip', label: 'Flip vertical', hint: 'Flip top and bottom', icon: 'flip-v' },
        ],
      },
    ],
    plan: ({ input, info }) => ({ ext: keepExt(input, info), suffix: 'rotated' }),
    args({ input, output, info, opts }) {
      const vf = { cw: 'transpose=1', ccw: 'transpose=2', 180: 'hflip,vflip', hflip: 'hflip', vflip: 'vflip' }[opts.turn] || 'transpose=1';
      return ['-i', input, '-vf', vf, ...encode(extOf(output), info, { crf: 18 }), output];
    },
  },
  {
    id: 'speed', name: 'Change Speed', category: 'Edit', icon: 'gauge', color: '#facc15',
    tagline: 'Slow motion or fast forward',
    description: 'Speed up long videos or slow down the best moments. Voices keep a natural pitch.',
    keywords: ['slow motion', 'fast', 'timelapse', 'faster', 'slower', 'playback', 'rate'],
    accepts: ['video', 'audio'], multi: 'batch', verb: 'Change speed of',
    fields: [
      {
        id: 'factor', type: 'choice', label: 'Speed', default: '2',
        options: [
          { value: '0.25', label: '0.25×', hint: 'Super slow' },
          { value: '0.5', label: '0.5×', hint: 'Slow-mo' },
          { value: '0.75', label: '0.75×' },
          { value: '1.25', label: '1.25×' },
          { value: '1.5', label: '1.5×' },
          { value: '2', label: '2×', hint: 'Double' },
          { value: '4', label: '4×', hint: 'Fast' },
          { value: '8', label: '8×', hint: 'Timelapse' },
        ],
      },
      { id: 'keepAudio', type: 'toggle', label: 'Keep the sound', hint: 'Turn off for silent timelapses', default: true },
      { id: 'smooth', type: 'toggle', label: 'Extra-smooth slow motion', hint: 'Creates in-between frames. Much slower to process.', default: false, advanced: true },
    ],
    plan: ({ input, info }) => ({ ext: keepExt(input, info), suffix: 'speed' }),
    duration: ({ info, opts }) => info.duration / Number(opts.factor || 1),
    args({ input, output, info, opts }) {
      const f = Number(opts.factor) || 1;
      const ext = extOf(output);
      if (!info.hasVideo) return ['-i', input, '-af', atempoChain(f), ...encode(ext, info), output];
      let vf = `setpts=PTS/${f}`;
      if (opts.smooth && f < 1) vf += `,minterpolate=fps=${Math.max(30, Math.round(info.fps || 30))}:mi_mode=mci:mc_mode=aobmc:vsbmc=1`;
      const keepAudio = opts.keepAudio && info.hasAudio;
      return ['-i', input, '-vf', vf, ...(keepAudio ? ['-af', atempoChain(f)] : []), ...encode(ext, info, { noAudio: !keepAudio, crf: 20 }), output];
    },
  },
  {
    id: 'merge', name: 'Join Files', category: 'Edit', icon: 'layers', color: '#38bdf8',
    tagline: 'Combine clips into one',
    description: 'Put several videos (or audio files) back-to-back in one file. Drag to reorder.',
    keywords: ['combine', 'concat', 'join', 'append', 'stitch', 'merge', 'together'],
    accepts: ['video', 'audio'], multi: 'join', verb: 'Join',
    fields: [
      {
        id: 'resolution', type: 'choice', label: 'Final size', default: 'first',
        options: [
          { value: 'first', label: 'Same as first clip' },
          { value: '1080', label: '1080p' },
          { value: '720', label: '720p' },
        ],
      },
      { ...QUALITY, advanced: true },
    ],
    plan: ({ infos }) => ({ ext: infos.every((i) => !i.hasVideo) ? 'mp3' : 'mp4', suffix: 'joined' }),
    duration: ({ infos }) => infos.reduce((s, i) => s + (i.duration || 0), 0),
    args({ inputs, infos, output, opts }) {
      if (inputs.length < 2) throw new Error('Add at least two files to join.');
      const allAudio = infos.every((i) => !i.hasVideo);
      if (!allAudio && infos.some((i) => !i.hasVideo)) throw new Error('You can\'t mix audio-only files with videos here. Use "Add Music" instead.');
      const args = [];
      inputs.forEach((p) => args.push('-i', p));
      const parts = [];
      let pairs = '';
      let extra = inputs.length;
      const afmt = 'aresample=48000,aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo';
      if (allAudio) {
        infos.forEach((_, i) => { parts.push(`[${i}:a:0]${afmt}[a${i}]`); pairs += `[a${i}]`; });
        const fc = `${parts.join(';')};${pairs}concat=n=${inputs.length}:v=0:a=1[a]`;
        return [...args, '-filter_complex', fc, '-map', '[a]', ...acodec('mp3'), output];
      }
      const first = infos[0];
      const target = opts.resolution === 'first' ? Math.min(first.width, first.height) : Number(opts.resolution);
      const land = first.width >= first.height;
      const scale = target / Math.min(first.width, first.height);
      const W = even(land ? first.width * scale : target);
      const H = even(land ? target : first.height * scale);
      const fps = Math.min(60, Math.round(first.fps || 30)) || 30;
      infos.forEach((info, i) => {
        parts.push(`[${i}:v:0]scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,fps=${fps},format=yuv420p[v${i}]`);
        if (info.hasAudio) parts.push(`[${i}:a:0]${afmt}[a${i}]`);
        else {
          args.push('-f', 'lavfi', '-t', t(info.duration || 1), '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000');
          parts.push(`[${extra}:a]${afmt}[a${i}]`);
          extra++;
        }
        pairs += `[v${i}][a${i}]`;
      });
      const fc = `${parts.join(';')};${pairs}concat=n=${inputs.length}:v=1:a=1[v][a]`;
      return [...args, '-filter_complex', fc, '-map', '[v]', '-map', '[a]', ...vcodec('mp4', { quality: opts.quality }), ...acodec('mp4'), ...mux('mp4'), output];
    },
  },
  {
    id: 'effects', name: 'Video Effects', category: 'Video', icon: 'sparkles', color: '#f472b6', more: 'video',
    tagline: 'Colors, fades, stabilizing and more',
    description: 'Give your video a look, fix shaky footage, clean up grain, or add smooth fades.',
    keywords: ['filter', 'black and white', 'grayscale', 'sepia', 'vintage', 'fade', 'reverse', 'stabilize', 'shaky', 'blur', 'sharpen', 'color', 'denoise', 'grain'],
    accepts: ['video', 'image'], multi: 'batch', verb: 'Apply effect to',
    fields: [
      {
        id: 'effect', type: 'choice', label: 'Effect', default: 'none', style: 'grid',
        options: [
          { value: 'none', label: 'None', hint: 'Just fades' },
          { value: 'bw', label: 'Black & white', hint: 'Timeless' },
          { value: 'sepia', label: 'Sepia', hint: 'Old photo' },
          { value: 'vintage', label: 'Vintage', hint: 'Film look' },
          { value: 'vivid', label: 'Vivid', hint: 'Punchy colors' },
          { value: 'bright', label: 'Brighten', hint: 'Lift dark footage' },
          { value: 'sharpen', label: 'Sharpen', hint: 'Crisper details' },
          { value: 'blur', label: 'Blur', hint: 'Soft focus' },
          { value: 'stabilize', label: 'Stabilize', hint: 'Fix shaky video' },
          { value: 'denoise', label: 'Clean grain', hint: 'Reduce noise' },
          { value: 'reverse', label: 'Reverse', hint: 'Play backwards · short clips' },
        ],
      },
      { id: 'fadeIn', type: 'toggle', label: 'Fade in from black', default: false },
      { id: 'fadeOut', type: 'toggle', label: 'Fade out to black', default: false },
    ],
    plan: ({ input, info, opts }) => ({ ext: keepExt(input, info), suffix: opts.effect === 'none' ? 'faded' : opts.effect }),
    args({ input, output, info, opts }) {
      const map = {
        bw: 'hue=s=0',
        sepia: 'colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131',
        vintage: 'curves=preset=vintage,vignette=PI/5',
        vivid: 'eq=saturation=1.45:contrast=1.06',
        bright: 'eq=brightness=0.06:gamma=1.15:saturation=1.08',
        sharpen: 'unsharp=5:5:1.0:5:5:0.0',
        blur: 'gblur=sigma=6',
        stabilize: 'deshake',
        denoise: 'hqdn3d=4:3:6:4.5',
        reverse: 'reverse',
      };
      const vf = [];
      const af = [];
      if (map[opts.effect]) vf.push(map[opts.effect]);
      if (opts.effect === 'reverse') af.push('areverse');
      const d = info.duration || 0;
      if (info.kind !== 'image') {
        if (opts.fadeIn) { vf.push('fade=t=in:st=0:d=1'); af.push('afade=t=in:st=0:d=1'); }
        if (opts.fadeOut && d > 1.2) { vf.push(`fade=t=out:st=${t(d - 1)}:d=1`); af.push(`afade=t=out:st=${t(d - 1)}:d=1`); }
      }
      const a = ['-i', input];
      if (vf.length) a.push('-vf', vf.join(','));
      if (af.length && info.hasAudio) a.push('-af', af.join(','));
      return [...a, ...encode(extOf(output), info, { crf: 19 }), output];
    },
  },

  /* ===== Audio ===== */
  {
    id: 'audio-effects', name: 'Audio Effects', category: 'Audio', icon: 'wave', color: '#2dd4bf',
    tagline: 'Fades, bass, echo, pitch and more',
    description: 'Fade in and out, warm up the bass, add echo or change the pitch. Works on songs and on a video’s sound.',
    keywords: ['fade', 'fade in', 'fade out', 'bass', 'boost', 'treble', 'echo', 'reverb', 'pitch', 'deeper', 'higher', 'chipmunk', 'silence', 'pause', 'podcast', 'effect', 'sound'],
    accepts: ['audio', 'video'], multi: 'batch', verb: 'Apply effects to', more: 'audio',
    fields: [
      { id: 'h-fades', type: 'heading', label: 'Fades' },
      { id: 'fadeIn', type: 'toggle', label: 'Fade in', hint: 'Start silent and rise to full volume', default: false },
      { id: 'fadeInLen', type: 'slider', label: 'Fade-in length', min: 1, max: 15, step: 1, default: 3, unit: 's', showIf: { fadeIn: [true] } },
      { id: 'fadeOut', type: 'toggle', label: 'Fade out', hint: 'Gently drop to silence at the end', default: false },
      { id: 'fadeOutLen', type: 'slider', label: 'Fade-out length', min: 1, max: 15, step: 1, default: 5, unit: 's', showIf: { fadeOut: [true] } },
      { id: 'h-tone', type: 'heading', label: 'Tone' },
      { id: 'bass', type: 'slider', label: 'Bass', min: -12, max: 12, step: 1, default: 0, unit: 'dB', ends: ['Less', 'More'], hint: 'Warmer, punchier low end' },
      { id: 'treble', type: 'slider', label: 'Treble', min: -12, max: 12, step: 1, default: 0, unit: 'dB', ends: ['Softer', 'Brighter'] },
      { id: 'h-space', type: 'heading', label: 'Space & pitch' },
      {
        id: 'echo', type: 'choice', label: 'Echo', default: 'none',
        options: [
          { value: 'none', label: 'None' },
          { value: 'room', label: 'Small room', hint: 'Subtle' },
          { value: 'hall', label: 'Hall', hint: 'Spacious' },
          { value: 'canyon', label: 'Canyon', hint: 'Big repeats' },
        ],
      },
      { id: 'pitch', type: 'slider', label: 'Pitch', min: -12, max: 12, step: 1, default: 0, unit: 'semitones', ends: ['Deeper', 'Higher'], hint: 'Same speed, higher or deeper sound. 12 = one octave.' },
      { id: 'h-clean', type: 'heading', label: 'Clean up' },
      { id: 'silence', type: 'toggle', label: 'Remove long silences', hint: 'Cuts pauses longer than a second. Great for voice notes and podcasts', default: false },
    ],
    plan: ({ input, info }) => ({ ext: keepExt(input, info), suffix: 'fx' }),
    args({ input, output, info, opts }) {
      if (!info.hasAudio) throw new Error('This file has no sound to add effects to.');
      const af = [];
      const sr = (info.audio && info.audio.sampleRate) || 44100;
      if (opts.pitch) {
        // Shift pitch without changing speed: play faster/slower, then stretch back to the original length.
        const r = Math.pow(2, opts.pitch / 12);
        af.push(`asetrate=${Math.round(sr * r)}`, `aresample=${sr}`, atempoChain(1 / r));
      }
      if (opts.bass) af.push(`bass=g=${opts.bass}`);
      if (opts.treble) af.push(`treble=g=${opts.treble}`);
      const ECHO = { room: 'aecho=0.8:0.6:40|70:0.3|0.2', hall: 'aecho=0.8:0.7:120|240:0.35|0.25', canyon: 'aecho=0.8:0.8:700|1400:0.45|0.3' };
      if (ECHO[opts.echo]) af.push(ECHO[opts.echo]);
      const d = info.duration || 0;
      if (opts.fadeIn) af.push(`afade=t=in:st=0:d=${t(Math.min(opts.fadeInLen, d || opts.fadeInLen))}`);
      if (opts.fadeOut && d > 0) { const len = Math.min(opts.fadeOutLen, d); af.push(`afade=t=out:st=${t(d - len)}:d=${t(len)}`); }
      if (opts.silence) af.push('silenceremove=start_periods=1:start_threshold=-50dB:stop_periods=-1:stop_duration=1:stop_threshold=-50dB');
      if (!af.length) throw new Error('Turn on at least one effect first.');
      const ext = extOf(output);
      const a = ['-i', input, '-af', af.join(',')];
      // A video keeps its picture untouched; only the sound is re-done.
      if (info.kind === 'video') return [...a, '-map', '0:v:0?', '-map', '0:a:0', '-c:v', 'copy', ...acodec(ext), ...mux(ext), output];
      return [...a, '-map', '0:a:0', ...encode(ext, info), output];
    },
  },
  {
    id: 'audio-fix', name: 'Fix Audio', category: 'Audio', icon: 'volume', color: '#34d399', more: 'audio',
    tagline: 'Louder, quieter, cleaner or muted',
    description: "Too quiet? Too loud? Background hiss? Fix the sound of a video or audio file in one go.",
    keywords: ['volume', 'loud', 'quiet', 'mute', 'silence', 'noise', 'normalize', 'boost', 'hiss', 'remove audio'],
    accepts: ['video', 'audio'], multi: 'batch', verb: 'Fix audio of',
    fields: [
      { id: 'mute', type: 'toggle', label: 'Remove all sound', hint: 'Makes the video silent', default: false },
      { id: 'normalize', type: 'toggle', label: 'Even out the loudness', hint: 'Makes quiet and loud parts consistent', default: true, showIf: { mute: [false] } },
      { id: 'denoise', type: 'toggle', label: 'Reduce background noise', hint: 'Removes hiss and hum', default: false, showIf: { mute: [false] } },
      {
        id: 'volume', type: 'slider', label: 'Volume', min: -20, max: 20, step: 1, default: 0, unit: 'dB',
        ends: ['Quieter', 'Louder'], showIf: { mute: [false] },
      },
    ],
    plan: ({ input, info }) => ({ ext: keepExt(input, info), suffix: 'audio-fixed' }),
    args({ input, output, info, opts }) {
      const ext = extOf(output);
      if (opts.mute) {
        if (!info.hasVideo) throw new Error('Muting an audio file leaves an empty file. Turn off "Remove all sound".');
        return ['-i', input, '-map', '0:v', '-c:v', 'copy', '-an', output];
      }
      const af = [];
      if (opts.denoise) af.push('highpass=f=70', 'afftdn=nf=-25');
      if (Number(opts.volume)) af.push(`volume=${Number(opts.volume)}dB`);
      if (opts.normalize) af.push('loudnorm=I=-16:TP=-1.5:LRA=11');
      if (!af.length) af.push('anull');
      const a = ['-i', input];
      if (info.hasVideo) a.push('-map', '0:v:0', '-map', '0:a:0', '-c:v', 'copy');
      a.push('-af', af.join(','), '-ar', '48000');
      return [...a, ...acodec(ext === 'mp4' || ext === 'mov' || ext === 'm4v' || ext === 'mkv' ? 'm4a' : ext), ...mux(ext), output];
    },
  },
  {
    id: 'add-music', name: 'Add Music', category: 'Audio', icon: 'headphones', color: '#fb7185',
    tagline: 'Put a soundtrack on your video',
    description: 'Add a song or voice-over to a video. Replace the original sound or mix them together.',
    keywords: ['soundtrack', 'background music', 'song', 'voiceover', 'replace audio', 'mix'],
    accepts: ['video'], multi: 'batch', verb: 'Add music to',
    fields: [
      { id: 'music', type: 'file', label: 'Music or audio file', kind: 'audio', required: true, hint: 'MP3, WAV, M4A…' },
      {
        id: 'mode', type: 'choice', label: 'Original sound', default: 'mix',
        options: [
          { value: 'mix', label: 'Mix together', hint: 'Keep voices + music' },
          { value: 'replace', label: 'Replace it', hint: 'Music only' },
        ],
      },
      { id: 'musicVol', type: 'slider', label: 'Music volume', min: 0, max: 150, step: 5, default: 60, unit: '%' },
      { id: 'origVol', type: 'slider', label: 'Original volume', min: 0, max: 150, step: 5, default: 100, unit: '%', showIf: { mode: ['mix'] } },
      { id: 'loop', type: 'toggle', label: "Repeat music if it's shorter than the video", default: true },
      { id: 'fadeOut', type: 'toggle', label: 'Fade the music out at the end', default: true },
    ],
    plan: ({ input }) => ({ ext: keepVideoExt(input), suffix: 'with-music' }),
    args({ input, output, info, opts }) {
      if (!opts.music) throw new Error('Choose a music file first.');
      const d = info.duration || 0;
      const mv = (Number(opts.musicVol) || 0) / 100;
      const ov = (Number(opts.origVol) || 0) / 100;
      const fade = opts.fadeOut && d > 3 ? `,afade=t=out:st=${t(d - 2.5)}:d=2.5` : '';
      const a = ['-i', input, ...(opts.loop ? ['-stream_loop', '-1'] : []), '-i', opts.music];
      let fc;
      if (opts.mode === 'mix' && info.hasAudio) {
        fc = `[0:a:0]volume=${ov}[a0];[1:a:0]volume=${mv}${fade}[a1];[a0][a1]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[a]`;
      } else {
        fc = `[1:a:0]volume=${mv}${fade}[a]`;
      }
      const ext = extOf(output);
      return [...a, '-filter_complex', fc, '-map', '0:v:0', '-map', '[a]', '-c:v', 'copy', ...acodec(ext), '-t', t(d), ...mux(ext), output];
    },
  },

  /* ===== Create ===== */
  {
    id: 'gif', name: 'Make a GIF', category: 'Create', icon: 'film', color: '#f59e0b',
    tagline: 'Turn a moment into a looping GIF',
    description: 'Pick a few seconds of video and turn it into a high-quality animated GIF.',
    keywords: ['gif', 'animated', 'meme', 'loop', 'reaction'],
    accepts: ['video'], multi: 'batch', verb: 'Make GIF from', needsPreview: true, rangeDefault: 5,
    fields: [
      { ...RANGE, label: 'Which part?', hint: 'Shorter GIFs are smaller. 2 to 6 seconds is a good length.' },
      {
        id: 'width', type: 'choice', label: 'Size', default: '480',
        options: [
          { value: '320', label: 'Small', hint: '320 px' },
          { value: '480', label: 'Medium', hint: '480 px' },
          { value: '640', label: 'Large', hint: '640 px' },
          { value: '800', label: 'XL', hint: '800 px' },
        ],
      },
      {
        id: 'fps', type: 'choice', label: 'Smoothness', default: '15',
        options: [
          { value: '10', label: 'Light', hint: '10 fps' },
          { value: '15', label: 'Smooth', hint: '15 fps' },
          { value: '24', label: 'Silky', hint: '24 fps' },
        ],
      },
      { id: 'loop', type: 'toggle', label: 'Loop forever', default: true },
    ],
    plan: () => ({ ext: 'gif', suffix: 'gif' }),
    duration: ({ info, opts }) => range(opts, info).length,
    args({ input, output, info, opts }) {
      const r = range(opts, info);
      const w = Number(opts.width) || 480;
      return ['-ss', t(r.start), '-t', t(r.length), '-i', input,
        '-vf', `fps=${Number(opts.fps) || 15},scale=w=${w}:h=${w}:force_original_aspect_ratio=decrease:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`,
        '-loop', opts.loop ? '0' : '-1', output];
    },
  },
  {
    id: 'frames', name: 'Screenshots', category: 'Create', icon: 'camera', color: '#60a5fa',
    tagline: 'Save pictures from a video',
    description: 'Grab a single still image, or a picture every few seconds, as JPG or PNG.',
    keywords: ['frame', 'still', 'thumbnail', 'snapshot', 'picture', 'export frames', 'image'],
    accepts: ['video'], multi: 'batch', verb: 'Capture from', needsPreview: true,
    fields: [
      {
        id: 'mode', type: 'choice', label: 'What do you need?', default: 'one',
        options: [
          { value: 'one', label: 'One picture', hint: 'At a moment you pick' },
          { value: 'many', label: 'Many pictures', hint: 'One every few seconds' },
        ],
      },
      { id: 'time', type: 'time', label: 'Moment', showIf: { mode: ['one'] } },
      { id: 'every', type: 'number', label: 'One picture every', unit: 'seconds', min: 0.1, max: 3600, default: 5, showIf: { mode: ['many'] }, presets: [1, 5, 10, 30, 60] },
      {
        id: 'format', type: 'choice', label: 'Picture format', default: 'jpg',
        options: [
          { value: 'jpg', label: 'JPG', hint: 'Small files' },
          { value: 'png', label: 'PNG', hint: 'No quality loss' },
        ],
      },
    ],
    plan: ({ opts }) => (opts.mode === 'many' ? { ext: '', suffix: 'frames', folder: true } : { ext: opts.format, suffix: 'frame' }),
    duration: ({ info, opts }) => (opts.mode === 'many' ? info.duration : 0),
    args({ input, output, info, opts }) {
      const q = opts.format === 'jpg' ? ['-q:v', '2'] : [];
      if (opts.mode === 'many') {
        const every = Math.max(0.1, Number(opts.every) || 5);
        return ['-i', input, '-vf', `fps=1/${every}`, ...q, path.join(output, `frame-%04d.${opts.format}`)];
      }
      const time = Math.min(Number(opts.time) || 0, Math.max(0, (info.duration || 0) - 0.05));
      return ['-ss', t(time), '-i', input, '-frames:v', '1', '-update', '1', ...q, output];
    },
  },
  {
    id: 'subtitles', name: 'Subtitles', category: 'Video', icon: 'captions', color: '#c084fc',
    tagline: 'Add captions to a video',
    description: 'Add an .srt or .ass subtitle file to your video. Burn it into the picture, or add it as a track that viewers can turn on.',
    keywords: ['captions', 'srt', 'ass', 'vtt', 'burn', 'hardsub', 'softsub', 'cc', 'translate'],
    accepts: ['video'], multi: 'batch', verb: 'Add subtitles to',
    fields: [
      { id: 'subs', type: 'file', label: 'Subtitle file', kind: 'subtitle', required: true, hint: '.srt, .ass, .ssa or .vtt' },
      {
        id: 'mode', type: 'choice', label: 'Style', default: 'burn',
        options: [
          { value: 'burn', label: 'Always visible', hint: 'Burned into the picture' },
          { value: 'track', label: 'Can be turned off', hint: 'Adds a subtitle track' },
        ],
      },
      {
        id: 'fontSize', type: 'choice', label: 'Text size', default: '22', showIf: { mode: ['burn'] },
        options: [
          { value: '16', label: 'Small' },
          { value: '22', label: 'Medium' },
          { value: '30', label: 'Large' },
        ],
      },
    ],
    plan: ({ input, opts }) => ({ ext: opts.mode === 'track' ? (['mp4', 'mov', 'm4v'].includes(extOf(input)) ? 'mp4' : 'mkv') : 'mp4', suffix: 'subtitled' }),
    args(ctx) {
      const { input, output, info, opts } = ctx;
      if (!opts.subs) throw new Error('Choose a subtitle file first.');
      const sext = extOf(opts.subs);
      if (opts.mode === 'track') {
        const ext = extOf(output);
        const sc = ext === 'mp4' ? 'mov_text' : sext === 'ass' || sext === 'ssa' ? 'ass' : 'srt';
        return ['-i', input, '-i', opts.subs, '-map', '0:v', '-map', '0:a?', '-map', '1:0', '-c:v', 'copy', '-c:a', 'copy', '-c:s', sc, '-disposition:s:0', 'default', output];
      }
      // Burning in: copy the subtitle file to a temp folder under a simple name,
      // so we never have to escape tricky paths inside the filter.
      const tmp = path.join(os.tmpdir(), 'morph-subs');
      const name = `subs-${Date.now().toString(36)}.${sext}`;
      ctx.cwd = tmp;
      ctx.prepare = () => { fs.mkdirSync(tmp, { recursive: true }); fs.copyFileSync(opts.subs, path.join(tmp, name)); };
      const style = sext === 'ass' || sext === 'ssa' ? '' : `:force_style='FontSize=${Number(opts.fontSize) || 22},Outline=1.4,Shadow=0.6,MarginV=24'`;
      return ['-i', input, '-vf', `subtitles=${name}${style}`, ...encode('mp4', info, { crf: 19 }), output];
    },
  },
  {
    id: 'watermark', name: 'Watermark', category: 'Video', icon: 'stamp', color: '#2dd4bf',
    tagline: 'Put your logo on a video or photo',
    description: 'Place a logo or image in any corner, at the size and transparency you like.',
    keywords: ['logo', 'overlay', 'brand', 'stamp', 'copyright', 'image on video'],
    accepts: ['video', 'image'], multi: 'batch', verb: 'Watermark',
    fields: [
      { id: 'logo', type: 'file', label: 'Logo image', kind: 'image', required: true, hint: 'PNG with transparency looks best' },
      {
        id: 'position', type: 'choice', label: 'Position', default: 'br', style: 'corners',
        options: [
          { value: 'tl', label: 'Top left' }, { value: 'tr', label: 'Top right' },
          { value: 'center', label: 'Center' },
          { value: 'bl', label: 'Bottom left' }, { value: 'br', label: 'Bottom right' },
        ],
      },
      { id: 'size', type: 'slider', label: 'Logo size', min: 5, max: 50, step: 1, default: 15, unit: '%' },
      { id: 'opacity', type: 'slider', label: 'Opacity', min: 10, max: 100, step: 5, default: 85, unit: '%' },
    ],
    plan: ({ input, info }) => ({ ext: keepExt(input, info), suffix: 'watermarked' }),
    args({ input, output, info, opts }) {
      if (!opts.logo) throw new Error('Choose a logo image first.');
      const vw = info.width || 1280;
      const lw = even((vw * (Number(opts.size) || 15)) / 100);
      const m = Math.round(Math.min(info.width || 1280, info.height || 720) * 0.04);
      const pos = {
        tl: `${m}:${m}`, tr: `main_w-overlay_w-${m}:${m}`, bl: `${m}:main_h-overlay_h-${m}`,
        br: `main_w-overlay_w-${m}:main_h-overlay_h-${m}`, center: '(main_w-overlay_w)/2:(main_h-overlay_h)/2',
      }[opts.position] || 'main_w-overlay_w-20:main_h-overlay_h-20';
      const op = (Number(opts.opacity) || 100) / 100;
      const fc = `[1:v]format=rgba,scale=${lw}:-1,colorchannelmixer=aa=${op}[wm];[0:v][wm]overlay=${pos}:format=auto,format=yuv420p[v]`;
      const ext = extOf(output);
      return ['-i', input, '-i', opts.logo, '-filter_complex', fc, '-map', '[v]', ...(info.hasAudio ? ['-map', '0:a:0'] : []), ...encode(ext, info, { crf: 19 }), output];
    },
  },

  /* ===== Effects Lab ===== */
  {
    id: 'lab', name: 'Effects Lab', category: 'Pro', also: ['Audio', 'Video'], icon: 'flask', color: '#a78bfa', badge: 'All effects',
    tagline: 'Every FFmpeg effect, grouped and searchable',
    description: 'Every effect FFmpeg has: pick any, stack them in order, tune every setting.',
    keywords: ['effects', 'filters', 'lab', 'all', 'advanced', 'filter', 'chain', 'audio', 'video', 'generate', 'combine'],
    accepts: ['video', 'audio', 'image'], multi: 'batch', verb: 'Apply effects to', lab: true,
    fields: [{ id: 'chain', type: 'lab', default: [] }, { id: 'length', type: 'hidden', default: 10 }],
    joinIf: (o) => !!o.join,
    noInput: (o) => !!o.generate,
    async plan(ctx) {
      const g = await filters.buildGraph(engine.bins.ffmpeg, ctx.opts.chain, ctx.inputs, ctx.infos, { length: ctx.opts.length });
      ctx.graph = g;
      const kind = ctx.info.kind;
      const steps = (ctx.opts.chain || []).filter((x) => x && x.on !== false);
      const last = steps.length ? String(steps[steps.length - 1].name) : '';
      let ext;
      if (/pic$/.test(last) || (kind === 'image' && g.out.video && !g.out.audio)) ext = kind === 'image' ? keepImageExt(ctx.input) : 'png';
      else if (g.out.video) ext = kind === 'video' ? keepVideoExt(ctx.input) : 'mp4';
      else ext = kind === 'audio' ? keepAudioExt(ctx.input) : kind === 'video' ? 'm4a' : 'mp3';
      return { ext, suffix: g.generate ? 'new' : 'fx' };
    },
    args(ctx) {
      const g = ctx.graph;
      const ext = extOf(ctx.output);
      const a = [...g.pre];
      if (g.graph) a.push('-filter_complex', g.graph);
      a.push(...g.maps);
      if (IMAGE_OUT.includes(ext)) return [...g.pre, ...(g.graph ? ['-filter_complex', g.graph] : []), ...g.videoMap, ...imageArgs(ext), ctx.output];
      if (g.out.video) a.push(...(!g.touched.video && !g.generate && ctx.info.kind === 'video' ? ['-c:v', 'copy'] : vcodec(ext, { crf: 19 })));
      if (g.out.audio) a.push(...(!g.touched.audio && !g.generate && ext === extOf(ctx.input || '') ? ['-c:a', 'copy'] : acodec(ext)));
      // Measuring effects print their results; keep them for the job card.
      ctx.report = (ctx.opts.chain || []).some((x) => x && x.on !== false && filters.LOOKUP[x.name] && filters.LOOKUP[x.name].group === 'measure');
      if (g.generate) a.push('-t', t(Math.max(0.1, Number(ctx.opts.length) || 10)));
      return [...a, ...mux(ext), ctx.output];
    },
    duration: (ctx) => (ctx.graph.generate ? Number(ctx.opts.length) || 10 : ctx.info.duration),
  },

  /* ===== Pro ===== */
  {
    id: 'info', name: 'Media Info', category: 'Pro', icon: 'info', color: '#94a3b8',
    tagline: "See what's inside any file",
    description: 'Resolution, length, codecs, bitrate and every track, in plain words.',
    keywords: ['details', 'metadata', 'codec', 'probe', 'properties', 'resolution', 'bitrate'],
    accepts: ['video', 'audio', 'image'], multi: 'none', verb: 'Inspect', fields: [], infoOnly: true,
  },
  {
    id: 'custom', name: 'Custom Command', category: 'Pro', icon: 'terminal', color: '#a1a1aa',
    tagline: 'Write your own FFmpeg options',
    description: 'Write your own FFmpeg options. Use {input} and {output} as placeholders, or start from a recipe.',
    keywords: ['advanced', 'command', 'cli', 'arguments', 'expert', 'filter', 'terminal'],
    accepts: ['video', 'audio', 'image'], multi: 'batch', verb: 'Run on',
    fields: [
      {
        id: 'recipe', type: 'recipes', label: 'Start from a recipe',
        options: [
          { label: 'Remove audio', args: '-i {input} -c:v copy -an {output}', ext: 'mp4' },
          { label: 'Grayscale', args: '-i {input} -vf hue=s=0 -c:a copy {output}', ext: 'mp4' },
          { label: '60 fps', args: '-i {input} -vf fps=60 -c:a copy {output}', ext: 'mp4' },
          { label: 'Cut first 10s', args: '-ss 10 -i {input} -c copy {output}', ext: 'mp4' },
          { label: 'Audio to video with waveform', args: '-i {input} -filter_complex "[0:a]showwaves=s=1280x720:mode=cline:colors=0xB69CFF[v]" -map [v] -map 0:a -c:v libx264 -pix_fmt yuv420p -c:a aac {output}', ext: 'mp4' },
          { label: 'Picture-in-picture test', args: '-i {input} -vf "split[a][b];[b]scale=iw/3:-2[s];[a][s]overlay=W-w-20:20" -c:a copy {output}', ext: 'mp4' },
          { label: 'Lossless copy to MKV', args: '-i {input} -map 0 -c copy {output}', ext: 'mkv' },
        ],
      },
      { id: 'args', type: 'text', label: 'FFmpeg options', multiline: true, default: '-i {input} -c:v libx264 -crf 23 -c:a aac {output}', mono: true, hint: 'Don\'t include the word "ffmpeg". Quotes work like in a terminal.' },
      { id: 'ext', type: 'text', label: 'Output extension', default: 'mp4', placeholder: 'mp4', short: true },
    ],
    plan: ({ opts }) => ({ ext: String(opts.ext || 'mp4').replace(/^\./, '').replace(/[^a-z0-9]/gi, '') || 'mp4', suffix: 'custom' }),
    args({ input, output, opts }) {
      const tokens = tokenize(String(opts.args || ''));
      if (tokens[0] && /^ffmpeg(\.exe)?$/i.test(tokens[0])) tokens.shift();
      let out = tokens.map((x) => (x === '{input}' ? input : x === '{output}' ? output : x));
      if (!tokens.includes('{input}')) out = ['-i', input, ...out];
      if (!tokens.includes('{output}')) out.push(output);
      return out;
    },
  },
];

/** Split a command line into arguments, respecting "double" and 'single' quotes. */
function tokenize(str) {
  const out = [];
  let cur = '', quote = null, has = false;
  for (const ch of str) {
    if (quote) {
      if (ch === quote) quote = null; else cur += ch;
    } else if (ch === '"' || ch === "'") { quote = ch; has = true; }
    else if (/\s/.test(ch)) { if (cur || has) out.push(cur); cur = ''; has = false; }
    else cur += ch;
  }
  if (cur || has) out.push(cur);
  return out;
}

const byId = new Map(TOOLS.map((tool) => [tool.id, tool]));
const getTool = (id) => byId.get(id);

/** Strip functions so the list can be sent to the UI. */
function publicTools() {
  return TOOLS.map(({ plan, args, duration, ytArgs, joinIf, noInput, ...rest }) => rest);
}

/** Fill in defaults for anything the user didn't set. */
function resolveOpts(tool, opts = {}) {
  const o = {};
  for (const f of tool.fields || []) if (f.default !== undefined) o[f.id] = f.default;
  return { ...o, ...opts };
}

module.exports = { TOOLS, getTool, publicTools, resolveOpts, tokenize, extOf };
