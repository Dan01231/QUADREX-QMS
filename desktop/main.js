/* Необязательная настольная оболочка. Рендерер открывает только локальный дистрибутив.
   Файл app/control_panel.html создаётся командой npm run prepare:app. */
const {app, BrowserWindow, screen}=require('electron');
const path=require('node:path');

function createWindow(){
  const area=screen.getPrimaryDisplay().workAreaSize;
  const win=new BrowserWindow({
    width:Math.min(1600,area.width),height:Math.min(950,area.height),
    minWidth:Math.min(800,area.width),minHeight:Math.min(560,area.height),
    autoHideMenuBar:true,backgroundColor:'#11181f',
    webPreferences:{contextIsolation:true,sandbox:true,nodeIntegration:false,webviewTag:false}
  });
  // В оболочке нет внешней навигации. Экспорт по-прежнему сохраняет локальные файлы.
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',ev=>ev.preventDefault());
  win.webContents.session.setPermissionRequestHandler((_contents,_permission,done)=>done(false));
  win.loadFile(path.join(__dirname,'app','control_panel.html'));
}
app.whenReady().then(()=>{
  createWindow();
  app.on('activate',()=>{if(!BrowserWindow.getAllWindows().length)createWindow()});
});
app.on('window-all-closed',()=>app.quit());
