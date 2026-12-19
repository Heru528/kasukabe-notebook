const {_electron}=require('./playwright-runtime');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {dateKey}=require('../src/store');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'kasukabe-workflow-'));
let app,win;
const read=()=>win.evaluate(()=>window.notebook.read());
const stamp=value=>{const d=new Date(value);return `${dateKey(d)}T${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;};
async function launch(){app=await _electron.launch({executablePath:process.env.KASUKABE_TEST_EXE||require('electron'),args:process.env.KASUKABE_TEST_EXE?[]:[path.resolve('.')],env:{...process.env,KASUKABE_DATA_ROOT:root}});win=await app.firstWindow();await win.waitForSelector('.home-cards');}
async function close(){const exited=new Promise(resolve=>app.process().once('exit',resolve));await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].close());await exited;app=null;}
(async()=>{try{
 await launch();const errors=[];win.on('pageerror',e=>errors.push(e.message));
 await win.locator('nav [data-nav=timer]').click();await win.locator('#timer-start').click();assert.equal((await read()).active,null);
 await win.locator('#timer-label').fill('专注任务草稿');await win.locator('nav [data-nav=home]').click();await close();await launch();
 await win.locator('nav [data-nav=timer]').click();assert.equal(await win.locator('#timer-label').inputValue(),'专注任务草稿');
 await win.locator('#timer-start').click();await win.waitForSelector('#timer-pause');await win.waitForTimeout(100);
 await win.locator('[data-session-edit=active]').first().click();await win.locator('#session-form [name=label]').fill('整理研究思路');await win.locator('#session-form [name=notes]').fill('形成三点关键结论');await win.locator('#session-form button[type=submit]').click();await win.waitForSelector('#session-dialog', {state:'hidden'});
 await win.locator('#timer-pause').click();await win.waitForSelector('#timer-resume');const first=(await read()).sessions[0];assert.equal(first.label,'整理研究思路');
 await close();await launch();await win.locator('nav [data-nav=timer]').click();await win.waitForSelector('#timer-resume');
 await win.locator('#timer-resume').click();await win.waitForSelector('#timer-stop');await win.waitForTimeout(100);await win.locator('#timer-stop').click();await win.waitForSelector('#timer-start');
 assert.equal((await read()).sessions.length,2);assert.match(await win.locator('#daily-timeline').innerText(),/整理研究思路/);
 const yesterday=new Date();yesterday.setDate(yesterday.getDate()-1);yesterday.setHours(9,0,0,0);const start=yesterday.getTime(),end=start+3600000;
 await win.locator('#session-add').click();await win.locator('#session-form [name=label]').fill('补记昨日方案设计');await win.locator('#session-form [name=start]').fill(stamp(start));await win.locator('#session-form [name=end]').fill(stamp(end));await win.locator('#session-form [name=notes]').fill('已经完成初稿');await win.locator('#session-form button[type=submit]').click();await win.waitForSelector('#session-dialog', {state:'hidden'});
 await win.locator('#timeline-date').fill(dateKey(start));await win.locator('#timeline-date').dispatchEvent('change');assert.match(await win.locator('#daily-timeline').innerText(),/09:00[\s\S]*10:00[\s\S]*补记昨日方案设计/);
 await win.locator('#daily-timeline [data-session-edit]').click();await win.locator('#session-form [name=label]').fill('修改后的方案设计');await win.locator('#session-form [name=end]').fill(stamp(end+1800000));await win.locator('#session-form button[type=submit]').click();await win.waitForSelector('#session-dialog', {state:'hidden'});
 assert.match(await win.locator('#daily-timeline').innerText(),/1小时 30分钟/);
 await win.locator('#session-add').click();await win.locator('#session-form [name=label]').fill('重叠的记录');await win.locator('#session-form [name=start]').fill(stamp(start));await win.locator('#session-form [name=end]').fill(stamp(end));await win.locator('#session-form button[type=submit]').click();assert.match(await win.locator('#session-form-error').innerText(),/重叠/);await win.locator('[data-close-dialog=session-dialog]').last().click();
 await win.locator('nav [data-nav=history]').click();await win.locator('#history-search').fill('修改后的方案');assert.equal(await win.locator('.archive-item').count(),1);await win.locator('.archive-item').click();assert.match(await win.locator('#history-detail').innerText(),/修改后的方案设计/);
 await win.locator('nav [data-nav=todos]').click();await win.locator('#todo-form [name=title]').fill('尚未添加的计划');await win.locator('#todo-form [name=notes]').fill('重开后仍保留');await close();await launch();await win.locator('nav [data-nav=todos]').click();assert.equal(await win.locator('#todo-form [name=title]').inputValue(),'尚未添加的计划');
 await win.locator('#todo-form button[type=submit]').click();await win.waitForSelector('.todo-check');await win.locator('.todo-check').click();await win.locator('nav [data-nav=diary]').click();await win.locator('[data-completion]').fill('撤销后也不能丢失的细化成果');await win.locator('nav [data-nav=todos]').click();await win.locator('[data-filter=done]').click();
 await app.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:1});});
 await win.locator('.todo-check').click();await win.locator('[data-filter=pending]').click();await win.locator('.todo-check').click();await win.locator('nav [data-nav=diary]').click();assert.equal(await win.locator('[data-completion]').inputValue(),'撤销后也不能丢失的细化成果');
 assert.deepEqual(errors,[]);
 const data=await read();assert.equal(data.sessions.length,3);assert.ok(fs.existsSync(path.join(root,'工作时长','每日',dateKey(start)+'.json')));
 // Exercise a real close with a running timer; choose finish-and-quit.
 await win.locator('nav [data-nav=timer]').click();await win.locator('#timer-label').fill('退出时结束的工作');await win.locator('#timer-start').click();await win.waitForSelector('#timer-stop');await win.waitForTimeout(100);
 await app.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:0});});
 const exited=new Promise(resolve=>app.process().once('exit',resolve));await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].close());await exited;app=null;
 const saved=JSON.parse(fs.readFileSync(path.join(root,'数据库','notebook.json'),'utf8'));assert.equal(saved.active,null);assert.equal(saved.sessions.length,4);
 console.log('V2 workflow passed: required labels, draft persistence, active edits, pause/restart/resume, manual daily records, edits, overlap prevention, global search, completion detail recovery, finish-on-exit.');
}catch(e){console.error(e);throw e;}finally{if(app){app.process().kill();app=null;}fs.rmSync(root,{recursive:true,force:true});}})().catch(e=>{console.error(e);process.exitCode=1;});
