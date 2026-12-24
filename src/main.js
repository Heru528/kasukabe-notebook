const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { Store, dateKey } = require('./store');
let window, store;
const root = process.env.KASUKABE_DATA_ROOT || 'D:\\野原新之助';
if (process.env.KASUKABE_DATA_ROOT) app.setPath('userData', path.join(root, '.runtime'));
const petMode=process.argv.includes('--pet');
const companion=require('./pet-main');
if(petMode)app.setPath('userData',path.join(root,'设置','桌宠运行'));
const locked = app.requestSingleInstanceLock();
if (!locked) app.quit();
else if(petMode){
  app.whenReady().then(()=>companion.startPet(root));
  app.on('window-all-closed',()=>app.quit());
}
else {
  app.on('second-instance', () => { if (window) { if (window.isMinimized()) window.restore(); window.show(); window.focus(); } });
  app.whenReady().then(() => {
    try { store = new Store(root); }
    catch (e) { dialog.showErrorBox('春日部记事本 · 无法读取数据', e.message); app.quit(); return; }
    Menu.setApplicationMenu(null);
    ipcMain.on('open-pet',()=>companion.launch(true));
    ipcMain.handle('state', () => store.read());
    ipcMain.handle('action', (_event, type, payload) => {
      try { return { ok: true, state: store.act(type, payload) }; }
      catch (e) { return { ok: false, error: e.message }; }
    });
    ipcMain.handle('open-data', () => shell.openPath(root));
    ipcMain.handle('export', async () => {
      const { canceled, filePath } = await dialog.showSaveDialog(window, { title: '导出全部记录', defaultPath: path.join(root, '导出', `春日部记事本-${dateKey()}.json`), filters: [{ name: '记事本数据', extensions: ['json'] }] });
      if (canceled) return null;
      try { fs.writeFileSync(filePath, JSON.stringify(store.state, null, 2), 'utf8'); return filePath; }
      catch (e) { return { error: e.message }; }
    });
    ipcMain.handle('confirm', async (_event, message) => {
      const { response } = await dialog.showMessageBox(window, { type: 'question', title: '春日部记事本', message, buttons: ['取消', '确定'], defaultId: 0, cancelId: 0 });
      return response === 1;
    });
    window = new BrowserWindow({ width: 1380, height: 920, minWidth: 1000, minHeight: 720, title: '春日部记事本', backgroundColor: '#fff5e6', icon: path.join(__dirname, '../assets/app.ico'), show: false,
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
    });
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    window.webContents.on('will-navigate', event => event.preventDefault());
    window.loadFile(path.join(__dirname, 'window.html'));
    window.once('ready-to-show', () => window.show());
    window.on('close', event => {
      if (!window.allowClose) { event.preventDefault(); window.webContents.send('prepare-close'); }
    });
    let closing = false;
    ipcMain.on('close-ready', async () => {
      if (closing) return;
      closing = true;
      try {
        if (store.state.active) {
          const { response } = await dialog.showMessageBox(window, { type: 'question', title: '工作计时还在继续', message: '退出后，这段工作要继续计时吗？', detail: '「结束并退出」会保存当前时段。「继续计时并退出」会保留开始时间，下次打开可继续。', buttons: ['结束并退出', '继续计时并退出', '取消'], defaultId: 2, cancelId: 2 });
          if (response === 2) return;
          if (response === 0) store.act('timerStop');
        }
        window.allowClose = true; window.close();
      } catch (e) { dialog.showErrorBox('暂时无法退出', e.message); }
      finally { closing = false; }
    });
  });
  app.on('window-all-closed', () => app.quit());
}
