'use strict';
/**
 * Runs every tool against small generated sample files.
 *   npm test
 * Outputs land in ./test-output (git-ignored).
 */
const fs = require('fs');
const path = require('path');
const engine = require('../src/main/engine');
const { buildJob } = require('../src/main/jobs');

const OUT = path.join(__dirname, '..', 'test-output');
const S = (n) => path.join(OUT, 'samples', n);

async function ff(args) {
  const p = engine.run(args, {});
  await p.promise;
}

async function makeSamples() {
  fs.mkdirSync(path.join(OUT, 'samples'), { recursive: true });
  if (!fs.existsSync(S('clip.mp4'))) {
    await ff(['-f', 'lavfi', '-i', 'testsrc2=s=1280x720:r=30:d=6', '-f', 'lavfi', '-i', 'sine=f=440:d=6', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', S('clip.mp4')]);
    await ff(['-f', 'lavfi', '-i', 'testsrc=s=720x1280:r=25:d=4', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', S('portrait-silent.mp4')]);
    await ff(['-f', 'lavfi', '-i', 'sine=f=220:d=5', '-c:a', 'libmp3lame', S('tone.mp3')]);
    await ff(['-f', 'lavfi', '-i', 'color=c=0xff3366@0.8:s=200x80,format=rgba', '-frames:v', '1', S('logo.png')]);
    await ff(['-f', 'lavfi', '-i', 'testsrc2=s=800x600', '-frames:v', '1', S('photo.jpg')]);
    fs.writeFileSync(S('subs.srt'), '1\n00:00:00,500 --> 00:00:03,000\nHello from Morph!\n\n2\n00:00:03,200 --> 00:00:05,500\nSubtitles work: 100%, “quotes” & commas.\n');
  }
}

const CASES = [
  ['convert', 'clip.mp4', { format: 'mp4' }],
  ['convert', 'clip.mp4', { format: 'webm', quality: 'small' }],
  ['convert', 'clip.mp4', { format: 'mkv', codec: 'h265' }],
  ['convert', 'clip.mp4', { format: 'avi' }],
  ['convert', 'clip.mp4', { format: 'mp3' }],
  ['convert', 'clip.mp4', { format: 'gif' }],
  ['convert', 'clip.mp4', { format: 'jpg' }],
  ['convert', 'tone.mp3', { format: 'wav' }],
  ['convert', 'tone.mp3', { format: 'opus' }],
  ['convert', 'photo.jpg', { format: 'webp' }],
  ['compress', 'clip.mp4', { mode: 'quality', level: 2 }],
  ['compress', 'clip.mp4', { mode: 'size', targetMB: 1, maxHeight: '480' }],
  ['compress', 'tone.mp3', { mode: 'quality', level: 1 }],
  ['trim', 'clip.mp4', { range: { start: 1, end: 3.5 }, mode: 'precise' }],
  ['trim', 'clip.mp4', { range: { start: 2, end: 4 }, mode: 'fast' }],
  ['trim', 'tone.mp3', { range: { start: 1, end: 2 } }],
  ['extract-audio', 'clip.mp4', { format: 'mp3', kbps: '320' }],
  ['extract-audio', 'clip.mp4', { format: 'flac' }],
  ['resize', 'clip.mp4', { shape: 'original', size: '480' }],
  ['resize', 'clip.mp4', { shape: '9:16', fit: 'blur', size: '720' }],
  ['resize', 'clip.mp4', { shape: '1:1', fit: 'crop', size: '480' }],
  ['resize', 'portrait-silent.mp4', { shape: '16:9', fit: 'bars', size: '360' }],
  ['resize', 'photo.jpg', { shape: '1:1', fit: 'blur', size: '360' }],
  ['rotate', 'clip.mp4', { turn: 'cw' }],
  ['rotate', 'photo.jpg', { turn: 'hflip' }],
  ['speed', 'clip.mp4', { factor: '2' }],
  ['speed', 'clip.mp4', { factor: '0.25' }],
  ['speed', 'tone.mp3', { factor: '1.5' }],
  ['merge', ['clip.mp4', 'portrait-silent.mp4'], {}],
  ['merge', ['tone.mp3', 'tone.mp3'], {}],
  ['effects', 'clip.mp4', { effect: 'vintage', fadeIn: true, fadeOut: true }],
  ['effects', 'clip.mp4', { effect: 'reverse' }],
  ['effects', 'clip.mp4', { effect: 'stabilize' }],
  ['effects', 'photo.jpg', { effect: 'sepia' }],
  ['audio-fix', 'clip.mp4', { normalize: true, denoise: true, volume: 3 }],
  ['audio-fix', 'clip.mp4', { mute: true }],
  ['audio-fix', 'tone.mp3', { volume: -6, normalize: false }],
  ['add-music', 'clip.mp4', { music: S('tone.mp3'), mode: 'mix' }],
  ['add-music', 'portrait-silent.mp4', { music: S('tone.mp3'), mode: 'mix' }],
  ['gif', 'clip.mp4', { range: { start: 1, end: 3 }, width: '320', fps: '10' }],
  ['frames', 'clip.mp4', { mode: 'one', time: 2.5, format: 'png' }],
  ['frames', 'clip.mp4', { mode: 'many', every: 2, format: 'jpg' }],
  ['subtitles', 'clip.mp4', { subs: S('subs.srt'), mode: 'burn' }],
  ['subtitles', 'clip.mp4', { subs: S('subs.srt'), mode: 'track' }],
  ['watermark', 'clip.mp4', { logo: S('logo.png'), position: 'tr', size: 20, opacity: 70 }],
  ['watermark', 'photo.jpg', { logo: S('logo.png'), position: 'center' }],
  ['custom', 'clip.mp4', { args: '-i {input} -vf "hue=s=0" -c:a copy {output}', ext: 'mp4' }],
  ['audio-effects', 'tone.mp3', { fadeIn: true, fadeInLen: 2, fadeOut: true, fadeOutLen: 2, bass: 6 }],
  ['audio-effects', 'tone.mp3', { pitch: -5, echo: 'hall', treble: -3 }],
  ['audio-effects', 'clip.mp4', { pitch: 4, silence: true, fadeOut: true }],
  ['lab', 'tone.mp3', { chain: [{ name: 'afade', params: { type: 'in', duration: 2 } }, { name: 'stereowiden' }, { name: 'aecho', params: { in_gain: 0.7, delays: '500|900', decays: '0.5|0.3' } }] }],
  ['lab', 'clip.mp4', { chain: [{ name: 'eq', params: { saturation: 1.4 } }, { name: 'vignette', from: 1, to: 4 }, { name: 'colortemperature', params: { temperature: 5200 } }] }],
  ['lab', 'clip.mp4', { chain: [{ name: 'volume', params: { volume: '6dB' } }, { name: 'aecho', on: false }] }],
  ['lab', 'photo.jpg', { chain: [{ name: 'drawtext', params: { text: "It's 100%: [done], ok", fontsize: 60, fontcolor: 'white' } }, { name: 'gblur', params: { sigma: 2 } }] }],
  ['lab', 'tone.mp3', { chain: [{ name: 'showwaves', params: { s: '640x240' } }] }],
  ['lab', 'tone.mp3', { chain: [{ name: 'showwavespic', params: { s: '640x240' } }] }],
  ['lab', ['clip.mp4', 'portrait-silent.mp4'], { join: true, chain: [{ name: 'scale', params: { w: 640, h: 360 } }, { name: 'overlay', params: { x: 20, y: 20 } }] }],
  ['lab', ['clip.mp4', 'clip.mp4'], { join: true, chain: [{ name: 'hstack' }] }],
  // The second file is made by the 'convert' test above, so it is in results/.
  ['lab', ['tone.mp3', 'results/clip-converted.mp3'], { join: true, chain: [{ name: 'amix' }] }],
  ['lab', [], { generate: true, length: 3, chain: [{ name: 'sine', params: { frequency: 880 } }, { name: 'afade', params: { type: 'out', start_time: 2, duration: 1 } }] }],
  ['lab', [], { generate: true, length: 2, chain: [{ name: 'testsrc2', params: { size: '640x360' } }, { name: 'hue', params: { s: 0 } }] }],
  ['lab', 'tone.mp3', { chain: [{ name: 'volumedetect' }] }],
];

(async () => {
  const eng = await engine.resolve(process.env.FFMPEG_PATH || '');
  console.log(`Engine: ${eng.source} ffmpeg ${eng.version}\n  ${eng.ffmpeg}\n`);
  if (!eng.ok) process.exit(1);
  await makeSamples();
  const outDir = path.join(OUT, 'results');
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  let pass = 0, fail = 0;
  for (const [toolId, files, opts] of CASES) {
    const inputs = (Array.isArray(files) ? files : [files]).map((f) => (f.startsWith('results/') ? path.join(OUT, f) : S(f)));
    const label = `${toolId.padEnd(14)} ${JSON.stringify(opts).replace(/"[^"]*samples[^"]*"/g, '"…"').slice(0, 70)}`;
    const t0 = Date.now();
    try {
      const ctx = await buildJob({ toolId, inputs, opts, outputDir: outDir });
      if (ctx.folder) fs.mkdirSync(ctx.output, { recursive: true });
      if (ctx.prepare) await ctx.prepare();
      let last = 0;
      await engine.run(ctx.args, { duration: ctx.duration, cwd: ctx.cwd, onProgress: ({ progress }) => { if (progress != null) last = progress; } }).promise;
      const size = ctx.folder ? fs.readdirSync(ctx.output).length + ' files' : (fs.statSync(ctx.output).size / 1024).toFixed(0) + ' KB';
      const info = ctx.folder ? null : await engine.probe(ctx.output).catch(() => null);
      const desc = info ? `${info.kind} ${info.width ? info.width + 'x' + info.height : ''} ${info.duration ? info.duration.toFixed(1) + 's' : ''}` : '';
      console.log(`  ✔ ${label}  → ${path.basename(ctx.output)} (${size}, ${desc.trim()}, progress ${Math.round(last * 100)}%, ${Date.now() - t0}ms)`);
      pass++;
    } catch (e) {
      console.log(`  ✘ ${label}\n      ${e.message}\n      ${(e.detail || '').split('\n').slice(-4).join('\n      ')}`);
      fail++;
    }
  }
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
