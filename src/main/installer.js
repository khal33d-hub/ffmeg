'use strict';
/**
 * installer.js — downloads FFmpeg / FFprobe / yt-dlp for people who don't have them.
 *
 * Everything comes from the projects' official GitHub releases and is checked
 * against a published SHA-256 checksum before it is used. Files go into Morph's
 * own data folder (no admin rights, nothing system-wide is touched).
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');

const IS_WIN = process.platform === 'win32';
const EXE = IS_WIN ? '.exe' : '';
const UA = { 'User-Agent': 'Morph-desktop-app', Accept: 'application/vnd.github+json' };

// FFmpeg builds used by the ffmpeg-static project (the same ones Morph bundles).
const FFMPEG_REPO = 'eugeneware/ffmpeg-static';
const FFMPEG_TAG = 'b6.1.1';
const YTDLP_REPO = 'yt-dlp/yt-dlp';

async function getJson(url) {
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`GitHub answered ${r.status} for ${url}`);
  return r.json();
}

/** Stream a URL to a file, reporting progress. */
async function download(url, dest, onProgress) {
  const r = await fetch(url, { headers: { 'User-Agent': UA['User-Agent'] }, redirect: 'follow' });
  if (!r.ok || !r.body) throw new Error(`Download failed (${r.status})`);
  const total = Number(r.headers.get('content-length')) || 0;
  let received = 0;
  let last = 0;
  const body = Readable.fromWeb(r.body);
  body.on('data', (chunk) => {
    received += chunk.length;
    const now = Date.now();
    if (onProgress && (now - last > 120 || received === total)) { last = now; onProgress({ received, total }); }
  });
  await pipeline(body, fs.createWriteStream(dest));
  onProgress && onProgress({ received, total: total || received });
}

function sha256(file) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha256');
    fs.createReadStream(file).on('data', (d) => h.update(d)).on('error', reject).on('end', () => resolve(h.digest('hex')));
  });
}

async function verify(file, expected, label) {
  if (!expected) throw new Error(`Couldn't get the official checksum for ${label}, so it wasn't installed. Please try again.`);
  const got = await sha256(file);
  if (got.toLowerCase() !== expected.toLowerCase()) {
    fs.rmSync(file, { force: true });
    throw new Error(`${label} didn't match its official checksum, so it was deleted for safety. Please try again.`);
  }
}

function finalize(tmp, dest) {
  fs.rmSync(dest, { force: true });
  fs.renameSync(tmp, dest);
  if (!IS_WIN) fs.chmodSync(dest, 0o755);
}

/* ---------------- yt-dlp ---------------- */
function ytdlpAssetName() {
  if (IS_WIN) return 'yt-dlp.exe';
  if (process.platform === 'darwin') return 'yt-dlp_macos';
  return process.arch === 'arm64' ? 'yt-dlp_linux_aarch64' : 'yt-dlp_linux';
}

async function latestYtdlp() {
  const rel = await getJson(`https://api.github.com/repos/${YTDLP_REPO}/releases/latest`);
  return rel.tag_name;
}

async function installYtdlp(dir, onProgress = () => {}) {
  fs.mkdirSync(dir, { recursive: true });
  onProgress({ stage: 'Finding the latest yt-dlp…' });
  const rel = await getJson(`https://api.github.com/repos/${YTDLP_REPO}/releases/latest`);
  const name = ytdlpAssetName();
  const asset = rel.assets.find((a) => a.name === name);
  const sums = rel.assets.find((a) => a.name === 'SHA2-256SUMS');
  if (!asset || !sums) throw new Error('yt-dlp has no download for this kind of computer.');

  const sumText = await (await fetch(sums.browser_download_url, { headers: { 'User-Agent': UA['User-Agent'] } })).text();
  const line = sumText.split('\n').find((l) => l.trim().endsWith(' ' + name) || l.trim().endsWith('*' + name));
  const expected = line && line.trim().split(/\s+/)[0];

  const tmp = path.join(dir, name + '.download');
  await download(asset.browser_download_url, tmp, (p) => onProgress({ stage: `Downloading yt-dlp ${rel.tag_name}…`, ...p }));
  onProgress({ stage: 'Checking the download is genuine…' });
  await verify(tmp, expected, 'yt-dlp');
  finalize(tmp, path.join(dir, 'yt-dlp' + EXE));
  onProgress({ stage: 'Done', done: true });
  return { version: rel.tag_name };
}

/* ---------------- FFmpeg + FFprobe ---------------- */
function ffmpegPlatform() {
  if (IS_WIN) return 'win32-x64'; // also runs on Windows on Arm through emulation
  if (process.platform === 'darwin') return `darwin-${process.arch === 'arm64' ? 'arm64' : 'x64'}`;
  return `linux-${{ x64: 'x64', arm64: 'arm64', arm: 'arm', ia32: 'ia32' }[process.arch] || 'x64'}`;
}

async function installFfmpeg(dir, onProgress = () => {}) {
  fs.mkdirSync(dir, { recursive: true });
  onProgress({ stage: 'Finding FFmpeg…' });
  const rel = await getJson(`https://api.github.com/repos/${FFMPEG_REPO}/releases/tags/${FFMPEG_TAG}`);
  const plat = ffmpegPlatform();
  const parts = ['ffmpeg', 'ffprobe'];
  for (let i = 0; i < parts.length; i++) {
    const tool = parts[i];
    const assetName = `${tool}-${plat}.gz`;
    const asset = rel.assets.find((a) => a.name === assetName);
    if (!asset) throw new Error(`No FFmpeg download for this kind of computer (${plat}).`);
    const expected = (asset.digest || '').replace(/^sha256:/, '');
    const gz = path.join(dir, assetName + '.download');
    await download(asset.browser_download_url, gz, (p) => onProgress({ stage: `Downloading ${tool} (${i + 1} of 2)…`, ...p }));
    onProgress({ stage: 'Checking the download is genuine…' });
    await verify(gz, expected, tool);
    onProgress({ stage: `Unpacking ${tool}…` });
    const tmp = path.join(dir, tool + EXE + '.tmp');
    await pipeline(fs.createReadStream(gz), zlib.createGunzip(), fs.createWriteStream(tmp));
    fs.rmSync(gz, { force: true });
    finalize(tmp, path.join(dir, tool + EXE));
  }
  onProgress({ stage: 'Done', done: true });
  return { version: FFMPEG_TAG.replace(/^b/, '') };
}

module.exports = { installYtdlp, installFfmpeg, latestYtdlp };
