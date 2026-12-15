'use strict';
// The only bridge between the UI and the computer. The UI can do exactly
// what is listed here and nothing else.
const { contextBridge, ipcRenderer, webUtils } = require('electron');

const invoke = (ch, ...a) => ipcRenderer.invoke(ch, ...a);

contextBridge.exposeInMainWorld('morph', {
  platform: process.platform,
  tools: () => invoke('tools:list'),
  engine: () => invoke('engine:info'),
  redetect: () => invoke('engine:redetect'),
  probe: (file) => invoke('media:probe', file),
  linkInfo: (url) => invoke('link:info', url),
  install: (what) => invoke('install:run', what),
  onInstall: (cb) => {
    const h = (_e, p) => cb(p);
    ipcRenderer.on('install:progress', h);
    return () => ipcRenderer.removeListener('install:progress', h);
  },
  onEngine: (cb) => {
    const h = (_e, p) => cb(p);
    ipcRenderer.on('engine:changed', h);
    return () => ipcRenderer.removeListener('engine:changed', h);
  },
  thumb: (file) => invoke('media:thumb', file),
  labCatalog: () => invoke('lab:catalog'),
  labHelp: (name) => invoke('lab:help', name),
  labPreview: (inputs, opts) => invoke('lab:preview', { inputs, opts }),
  pickFiles: (opts) => invoke('dialog:openFiles', opts),
  pickFolder: () => invoke('dialog:openFolder'),
  pathForFile: (file) => webUtils.getPathForFile(file),
  preview: (toolId, inputs, opts) => invoke('job:preview', { toolId, inputs, opts }),
  start: (toolId, inputs, opts) => invoke('job:start', { toolId, inputs, opts }),
  cancel: (id) => invoke('job:cancel', id),
  cancelAll: () => invoke('job:cancelAll'),
  clearJobs: () => invoke('job:clear'),
  jobs: () => invoke('job:list'),
  onJob: (cb) => {
    const h = (_e, job) => cb(job);
    ipcRenderer.on('job:update', h);
    return () => ipcRenderer.removeListener('job:update', h);
  },
  reveal: (p) => invoke('shell:reveal', p),
  open: (p) => invoke('shell:open', p),
  external: (url) => invoke('shell:external', url),
  settings: () => invoke('settings:get'),
  setSettings: (patch) => invoke('settings:set', patch),
  chooseFfmpeg: () => invoke('ffmpeg:choose'),
  resetFfmpeg: () => invoke('ffmpeg:reset'),
});
