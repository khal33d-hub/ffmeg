'use strict';
/**
 * Tests the one-click installers and the "Download from Link" tool.
 *   node scripts/test-download.js [link ...]
 * Pretends this is a fresh computer (MORPH_SIMULATE_FRESH) so FFmpeg and yt-dlp
 * are installed into ./test-output/bin from their official releases.
 */
process.env.MORPH_SIMULATE_FRESH = '1';
const fs = require('fs');
const path = require('path');
const engine = require('../src/main/engine');
const installer = require('../src/main/installer');
const { buildJob } = require('../src/main/jobs');

const OUT = path.join(__dirname, '..', 'test-output');
const BIN = path.join(OUT, 'bin');
const DL = path.join(OUT, 'downloads');

const links = process.argv.slice(2).length ? process.argv.slice(2) : [
  'https://vimeo.com/76979871', // yt-dlp's own test video
  'https://download.samplelib.com/mp4/sample-5s.mp4', // a direct file link
];

function bar(p) { process.stdout.write(`\r    ${p.stage || ''} ${p.total ? Math.round((p.received / p.total) * 100) + '%' : ''}          `); }

(async () => {
  engine.setManagedDir(BIN);
  let e = await engine.resolve('');
  let y = await engine.resolveYtdlp();
  console.log(`Before: ffmpeg=${e.source || 'missing'}  yt-dlp=${y.source || 'missing'}`);

  if (!e.ok) { console.log('  Installing FFmpeg…'); await installer.installFfmpeg(BIN, bar); console.log(''); e = await engine.resolve(''); }
  if (!y.path) { console.log('  Installing yt-dlp…'); await installer.installYtdlp(BIN, bar); console.log(''); y = await engine.resolveYtdlp(); }
  console.log(`After:  ffmpeg=${e.source} ${e.version}  yt-dlp=${y.source} ${y.version}\n`);

  fs.mkdirSync(DL, { recursive: true });
  let fail = 0;
  for (const url of links) {
    for (const opts of [{ what: 'video', quality: '720' }, { what: 'audio', audioFormat: 'mp3' }]) {
      const t0 = Date.now();
      try {
        const info = await engine.linkInfo(url).catch((err) => ({ title: '(info failed: ' + err.message.split('\n')[0] + ')' }));
        const ctx = await buildJob({ toolId: 'download', inputs: [url], opts, downloadsDir: DL });
        let last = 0;
        const file = await engine.runYtdlp(ctx.args, { onProgress: ({ progress }) => { if (progress != null) last = progress; } }).promise;
        const probe = await engine.probe(file);
        console.log(`  ✔ ${opts.what.padEnd(5)} ${url}\n      "${info.title}" → ${path.basename(file)} (${probe.kind} ${probe.width ? probe.width + 'x' + probe.height : ''} ${probe.duration.toFixed(1)}s, ${(probe.size / 1024).toFixed(0)} KB, video=${probe.video && probe.video.codec} audio=${probe.audio && probe.audio.codec}, last progress ${Math.round(last * 100)}%, ${Date.now() - t0}ms)`);
      } catch (err) {
        fail++;
        console.log(`  ✘ ${opts.what} ${url}\n      ${err.message}\n      ${(err.detail || '').split('\n').slice(-3).join('\n      ')}`);
      }
    }
  }
  process.exit(fail ? 1 : 0);
})();
