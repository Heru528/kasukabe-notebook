const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('notebook', {
  pet: () => ipcRenderer.send("open-pet"),
  read: () => ipcRenderer.invoke('state'),
  act: (type, payload) => ipcRenderer.invoke('action', type, payload),
  openData: () => ipcRenderer.invoke('open-data'),
  export: () => ipcRenderer.invoke('export'),
  confirm: message => ipcRenderer.invoke('confirm', message),
  onClose: callback => ipcRenderer.on('prepare-close', callback),
  closeReady: () => ipcRenderer.send('close-ready')
});
