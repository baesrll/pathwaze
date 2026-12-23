const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('live', {
  ask: (what, value) => ipcRenderer.invoke('live-ask', what, value),
  video: bytes => ipcRenderer.send('live-video', bytes),
  lost: why => ipcRenderer.send('live-lost', String(why)),
  onState: f => ipcRenderer.on('live-state', (_, s) => f(s)),
});
