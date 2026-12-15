'use strict';
/**
 * jobs.js — a small queue that turns "tool + files + options" into FFmpeg runs,
 * one (or a few) at a time, and reports progress to whoever is listening.
 */
const fs = require('fs');
const path = require('path');
const engine = require('./engine');
const { getTool, resolveOpts } = require('./tools');

let nextId = 1;

function uniquePath(dir, base, ext, folder) {
  const make = (n) => path.join(dir, `${base}${n > 1 ? `-${n}` : ''}${folder || !ext ? '' : '.' + ext}`);
  let n = 1;
  while (fs.existsSync(make(n))) n++;
  return make(n);
}

/** Shorten a link for display: "tiktok.com/@user/video/123…" */
function shortLink(url) {
  try {
    const u = new URL(url);
    const s = u.hostname.replace(/^www\./, '') + u.pathname;
    return s.length > 48 ? s.slice(0, 47) + '…' : s;
  } catch { return url.slice(0, 48); }
}

/** A download job: yt-dlp reads the link, FFmpeg finishes the file. */
function buildLinkJob({ tool, inputs, opts, outputDir }) {
  const url = String(inputs[0] || '').trim();
  if (!/^https?:\/\//i.test(url)) throw new Error('That doesn’t look like a web link. It should start with https://');
  if (!outputDir) throw new Error('No folder to save downloads in. Choose one in Settings.');
  const o = resolveOpts(tool, opts);
  const args = tool.ytArgs({ url, outDir: outputDir, opts: o, ffmpeg: engine.bins.ffmpeg });
  return { link: true, tool, url, outDir: outputDir, opts: o, args, command: engine.commandString(args, 'yt-dlp') };
}

/** Work out the full FFmpeg call for one job. Used both to run and to preview. */
async function buildJob({ toolId, inputs, opts, outputDir, downloadsDir }) {
  const tool = getTool(toolId);
  if (!tool || tool.infoOnly) throw new Error('Unknown tool');
  if (tool.engine === 'ytdlp') return buildLinkJob({ tool, inputs, opts, outputDir: outputDir || downloadsDir });
  const infos = await Promise.all(inputs.map((p) => engine.probe(p)));
  const o = resolveOpts(tool, opts);
  const ctx = { input: inputs[0], inputs, info: infos[0] || {}, infos, opts: o };
  const plan = await tool.plan(ctx);
  // A tool can make something from nothing (the Lab's "Generate" effects): it then saves to Downloads.
  const dir = outputDir || (inputs[0] ? path.dirname(inputs[0]) : downloadsDir);
  const base = inputs[0] ? path.parse(inputs[0]).name.replace(/[<>:"/\\|?*]/g, '_') : 'morph';
  ctx.output = uniquePath(dir, `${base}-${plan.suffix}`, plan.ext, plan.folder);
  ctx.folder = !!plan.folder;
  ctx.args = await tool.args(ctx);
  ctx.duration = tool.duration ? tool.duration(ctx) : ctx.info.duration;
  ctx.tool = tool;
  return ctx;
}

/** Pull the effects' own result lines (e.g. "mean_volume: -20 dB") out of FFmpeg's log. */
function measurements(log) {
  const lines = log.split(/\r?\n/)
    .filter((l) => /^\[Parsed_/.test(l))
    .map((l) => l.replace(/^\[Parsed_([a-z0-9_]+?)_\d+ @ [^\]]+\]\s*/i, '$1: ').trimEnd())
    .filter((l) => l.split(': ').slice(1).join(': ').trim() && !/n_samples: 0$/.test(l));
  if (!lines.length) return null;
  return lines.length > 400 ? [...lines.slice(0, 200), `… ${lines.length - 400} more lines …`, ...lines.slice(-200)].join('\n') : lines.join('\n');
}

class JobQueue {
  constructor({ onUpdate, getSettings, concurrency = 1 }) {
    this.jobs = new Map();
    this.queue = [];
    this.running = new Map();
    this.onUpdate = onUpdate;
    this.getSettings = getSettings;
    this.concurrency = concurrency;
  }

  outputDir() {
    const s = this.getSettings();
    return s.outputMode === 'custom' && s.outputDir && fs.existsSync(s.outputDir) ? s.outputDir : null;
  }

  add(toolId, files, opts) {
    const tool = getTool(toolId);
    if (!tool) throw new Error('Unknown tool');
    const join = tool.multi === 'join' || (tool.joinIf && tool.joinIf(opts || {}));
    const groups = !files.length && tool.noInput && tool.noInput(opts || {}) ? [[]] : join ? [files] : files.map((f) => [f]);
    if (!groups.length) throw new Error('Add a file first');
    const ids = [];
    for (const inputs of groups) {
      const job = {
        id: nextId++, toolId, toolName: tool.name, icon: tool.icon, color: tool.color, verb: tool.verb,
        inputs, name: tool.input === 'url' ? shortLink(inputs[0]) : !inputs.length ? 'New file' : path.basename(inputs[0]) + (inputs.length > 1 ? ` + ${inputs.length - 1} more` : ''),
        opts, status: 'queued', progress: 0, eta: null, speed: 0, output: null, error: null, detail: null,
        createdAt: Date.now(), startedAt: null, finishedAt: null, outputSize: 0,
      };
      this.jobs.set(job.id, job);
      this.queue.push(job.id);
      ids.push(job.id);
      this.emit(job);
    }
    this.pump();
    return ids;
  }

  emit(job) {
    const { opts, ...pub } = job;
    this.onUpdate({ ...pub });
  }

  pump() {
    while (this.running.size < this.concurrency && this.queue.length) {
      const id = this.queue.shift();
      const job = this.jobs.get(id);
      if (!job || job.status !== 'queued') continue;
      this.start(job);
    }
  }

  async start(job) {
    job.status = 'running';
    job.startedAt = Date.now();
    this.running.set(job.id, null);
    this.emit(job);
    let ctx;
    try {
      ctx = await buildJob({ toolId: job.toolId, inputs: job.inputs, opts: job.opts, outputDir: this.outputDir(), downloadsDir: this.getSettings().downloadsDir });
      if (ctx.link) return await this.runLink(job, ctx);
      job.output = ctx.output;
      job.folder = ctx.folder;
      job.command = engine.commandString(ctx.args);
      if (job.status === 'cancelled') throw Object.assign(new Error('Cancelled'), { cancelled: true });
      if (ctx.folder) fs.mkdirSync(ctx.output, { recursive: true });
      if (ctx.prepare) await ctx.prepare();
      const proc = engine.run(ctx.args, {
        duration: ctx.duration,
        cwd: ctx.cwd,
        report: !!ctx.report,
        onProgress: ({ progress, speed }) => {
          if (progress != null) job.progress = progress;
          job.speed = speed;
          const elapsed = (Date.now() - job.startedAt) / 1000;
          job.eta = job.progress > 0.02 ? Math.max(0, elapsed * (1 - job.progress) / job.progress) : null;
          this.emit(job);
        },
      });
      this.running.set(job.id, proc);
      const log = await proc.promise;
      if (ctx.report && log) job.report = measurements(log);
      job.status = 'done';
      job.progress = 1;
      job.eta = 0;
      try { job.outputSize = ctx.folder ? dirSize(ctx.output) : fs.statSync(ctx.output).size; } catch { job.outputSize = 0; }
    } catch (e) {
      if (e.cancelled || job.status === 'cancelled') {
        job.status = 'cancelled';
        cleanup(job.output, job.folder);
      } else {
        job.status = 'error';
        job.error = e.message || String(e);
        if (job.toolId === 'lab' && e.detail) job.error = require('./filters').explain(e.detail) || job.error;
        job.detail = e.detail || (e.stack || '').split('\n').slice(0, 3).join('\n');
        if (job.command) job.detail = `${job.detail}\n\nCommand:\n${job.command}`;
        cleanup(job.output, job.folder);
      }
    } finally {
      job.finishedAt = Date.now();
      this.running.delete(job.id);
      this.emit(job);
      this.pump();
    }
  }

  /** Run a yt-dlp download. Called from start(), which handles errors and cleanup. */
  async runLink(job, ctx) {
    job.command = ctx.command;
    fs.mkdirSync(ctx.outDir, { recursive: true });
    const before = new Set(fs.readdirSync(ctx.outDir));
    ctx.partials = () => fs.readdirSync(ctx.outDir).filter((f) => !before.has(f) && /\.(part|ytdl|temp)$|\.part-Frag\d+|\.f\d+\.\w+$/.test(f)).map((f) => path.join(ctx.outDir, f));
    if (job.status === 'cancelled') throw Object.assign(new Error('Cancelled'), { cancelled: true });
    job.indeterminate = true;
    const proc = engine.runYtdlp(ctx.args, {
      onProgress: ({ progress, speed, eta, stage, finishing }) => {
        job.indeterminate = false;
        if (progress != null) job.progress = finishing ? 0.995 : Math.min(0.99, progress);
        job.rate = speed || 0;
        job.eta = eta;
        job.stageLabel = finishing ? 'Finishing up…' : stage > 0 ? 'Getting the sound…' : 'Downloading…';
        this.emit(job);
      },
    });
    this.running.set(job.id, proc);
    this.emit(job);
    try {
      job.output = await proc.promise;
    } catch (e) {
      for (const f of ctx.partials()) fs.rmSync(f, { force: true });
      throw e;
    }
    job.status = 'done';
    job.progress = 1;
    job.eta = 0;
    job.stageLabel = null;
    try { job.outputSize = fs.statSync(job.output).size; } catch { job.outputSize = 0; }
  }

  cancel(id) {
    const job = this.jobs.get(id);
    if (!job) return;
    if (job.status === 'queued') {
      job.status = 'cancelled';
      job.finishedAt = Date.now();
      this.queue = this.queue.filter((q) => q !== id);
      this.emit(job);
    } else if (job.status === 'running') {
      job.status = 'cancelled';
      const proc = this.running.get(id);
      if (proc) proc.cancel();
    }
  }

  cancelAll() {
    for (const id of [...this.queue, ...this.running.keys()]) this.cancel(id);
  }

  clearFinished() {
    for (const [id, j] of this.jobs) if (['done', 'error', 'cancelled'].includes(j.status)) this.jobs.delete(id);
  }

  list() {
    return [...this.jobs.values()].map(({ opts, ...j }) => j);
  }

  get activeCount() {
    return this.running.size + this.queue.length;
  }
}

function dirSize(dir) {
  return fs.readdirSync(dir).reduce((s, f) => s + (fs.statSync(path.join(dir, f)).size || 0), 0);
}

function cleanup(p, folder) {
  if (!p) return;
  try {
    if (folder) {
      // We created this folder for the job, so remove it with whatever was written so far.
      if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
    } else if (fs.existsSync(p)) fs.unlinkSync(p);
  } catch { /* ignore */ }
}

module.exports = { measurements, JobQueue, buildJob };
