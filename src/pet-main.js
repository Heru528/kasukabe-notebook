const {app,BrowserWindow,Menu,screen,ipcMain}=require('electron');
const fs=require('node:fs'),path=require('node:path');
const {spawn}=require('node:child_process');
function launch(pet){
 const args=app.isPackaged?[]:[app.getAppPath()];
 if(pet)args.push('--pet');
 spawn(process.execPath,args,{detached:true,stdio:'ignore',windowsHide:false}).unref();
}
function startPet(root){
 const file=path.join(root,'设置','桌面小新.json');
 fs.mkdirSync(path.dirname(file),{recursive:true});
 let prefs={};
 try{prefs=JSON.parse(fs.readFileSync(file,'utf8'))||{};}catch{}
 let width=[180,240,320].includes(prefs.width)?prefs.width:240;
 let pinned=prefs.pinned!==false;
 const pet=new BrowserWindow({width,height:Math.round(width*.82),frame:false,transparent:true,
   show:false,skipTaskbar:true,resizable:false,maximizable:false,minimizable:false,
   alwaysOnTop:pinned,hasShadow:false,focusable:false,backgroundColor:'#00000000',
   webPreferences:{preload:path.join(__dirname,'pet-preload.js'),sandbox:true,contextIsolation:true,nodeIntegration:false}});
 const valid=e=>!pet.isDestroyed()&&e.sender===pet.webContents;
 let grabbing=null,active=false;
 function shape(){
   if(process.platform!=='win32')return;
   // Restrict input to the drawn areas so the empty upper half passes clicks through.
   const regions=active?[[0,36,500,350]]:[[0,190,120,172],[110,170,224,192],[316,229,88,133],[397,282,80,80],[373,196,88,105]];
   pet.setShape(regions.map(([x,y,w,h])=>({x:Math.floor(x*width/500),y:Math.floor(y*width/500),width:Math.ceil(w*width/500),height:Math.ceil(h*width/500)})));
 }
 function place(x,y){
   const height=Math.round(width*.82);
   const a=Number.isInteger(x)&&Number.isInteger(y)?screen.getDisplayNearestPoint({x:x+width/2,y:y+Math.round(height/2)}).workArea:screen.getPrimaryDisplay().workArea;
   const right=a.x+a.width-width,bottom=a.y+a.height-height;
   pet.setBounds({x:Math.min(right,Math.max(a.x,Number.isInteger(x)?x:right-25)),y:Math.min(bottom,Math.max(a.y-30,Number.isInteger(y)?y:bottom-6)),width,height});
 }
 function save(){
   const [x,y]=pet.getPosition();
   try{fs.writeFileSync(file,JSON.stringify({x,y,width,pinned}));}catch(err){console.warn(err.message);}
 }
 function restore(){place(...pet.getPosition());shape();pet.showInactive();pet.moveTop();}
 place(prefs.x,prefs.y);
 screen.on('display-metrics-changed',restore);
 screen.on('display-removed',restore);
 app.on('second-instance',restore);
 pet.once('ready-to-show',restore);
 pet.on('close',save);
 pet.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 pet.webContents.on('will-navigate',e=>e.preventDefault());
 ipcMain.on('pose',(e,value)=>{if(valid(e)){active=!!value;shape();}});
 ipcMain.on('grab',(e,phase)=>{
   if(!valid(e))return;
   const pt=screen.getCursorScreenPoint();
   if(phase==='start'){
     const [x,y]=pet.getPosition();
     grabbing={x:pt.x-x,y:pt.y-y};
   }else if(grabbing&&phase==='move')place(pt.x-grabbing.x,pt.y-grabbing.y);
   else if(phase==='end'){grabbing=null;save();}
 });
 ipcMain.on('pet-menu',e=>{
   if(!valid(e))return;
   Menu.buildFromTemplate([
     {label:'打开春日部记事本',click:()=>launch(false)},
     {label:'屁屁外星人',click:()=>pet.webContents.send('alien')},
     {type:'separator'},
     {label:'始终置顶',type:'checkbox',checked:pinned,click:item=>{pinned=item.checked;pet.setAlwaysOnTop(pinned);save();}},
     {label:'大小',submenu:[180,240,320].map((size,i)=>({label:['小','中','大'][i],type:'radio',checked:size===width,click:()=>{
       const [x,y]=pet.getPosition(),diff=width-size;
       width=size;place(x+diff/2,y+Math.round(diff*.82));shape();save();
     }}))},
     {label:'回到右下角',click:()=>{place();save();}},
     {type:'separator'},{label:'退出桌面小新',click:()=>pet.close()}
   ]).popup({window:pet});
 });
 pet.loadFile(path.join(__dirname,'pet.html'));
}
module.exports={startPet,launch};
