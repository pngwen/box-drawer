const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('drawingApp', {
  exportPng: (dataUrl) => ipcRenderer.invoke('export-png', dataUrl),
});
