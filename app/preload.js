const { contextBridge, ipcRenderer } = require('electron');

let MEDIA_ROOT = '';
ipcRenderer.invoke('media:root').then((r) => {
  MEDIA_ROOT = r || '';
  try { window.__MEDIA_ROOT = MEDIA_ROOT; } catch (e) {}
}).catch(() => {});

contextBridge.exposeInMainWorld('desktop', {
  get mediaRoot() { return MEDIA_ROOT; },
  booksKeys: () => ipcRenderer.invoke('books:keys'),
  getBookText: (key) => ipcRenderer.invoke('books:get', key),
  mediaInfo: () => ipcRenderer.invoke('media:info'),
  rescanMedia: () => ipcRenderer.invoke('media:scan'),
  chooseMediaRoot: () => ipcRenderer.invoke('media:chooseRoot'),
  revealMediaRoot: () => ipcRenderer.invoke('media:revealRoot'),
  info: () => ipcRenderer.invoke('app:info'),
  setWindowTheme: (theme) => ipcRenderer.invoke('window:theme', theme),
  load: (name) => ipcRenderer.invoke('data:load', name),
  save: (name, value) => ipcRenderer.invoke('data:save', name, value),
  importBackground: () => ipcRenderer.invoke('background:import'),
  checkUpdate: () => ipcRenderer.invoke('app:checkUpdate'),
  importData: () => ipcRenderer.invoke('data:import'),
  dataStatus: () => ipcRenderer.invoke('data:status'),
  backupData: () => ipcRenderer.invoke('data:backup'),
  revealData: () => ipcRenderer.invoke('data:reveal'),
  restorePick: () => ipcRenderer.invoke('data:restorePick'),
  restoreApply: (file) => ipcRenderer.invoke('data:restoreApply', file),
  lanInfo: () => ipcRenderer.invoke('lan:info'),
  lanRegenPair: () => ipcRenderer.invoke('lan:regenPair'),
  lanPushCases: (list) => ipcRenderer.invoke('lan:pushCases', list),
  mobileList: () => ipcRenderer.invoke('mobile:list'),
  mobileAck: (id) => ipcRenderer.invoke('mobile:ack', id),
  lanAudit: () => ipcRenderer.invoke('lan:audit'),
  openPdf: (href) => ipcRenderer.invoke('pdf:open', href),
  openPdfInApp: (href) => ipcRenderer.invoke('pdf:openInApp', href),
  openSource: (href) => ipcRenderer.invoke('source:open', href)
});
