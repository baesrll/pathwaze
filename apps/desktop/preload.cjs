// The only thing the map can ask the app for: opening the live stream window.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('pathwazeApp', { live: () => ipcRenderer.send('live-open') });
