const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('pet',{
 grab:phase=>ipcRenderer.send('grab',phase),
 menu:()=>ipcRenderer.send('pet-menu'),
 active:value=>ipcRenderer.send('pose',value),
 alien:fn=>ipcRenderer.on('alien',fn)
});
