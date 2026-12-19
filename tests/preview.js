const {_electron}=require('./playwright-runtime');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {Store,dateKey}=require('../src/store');
(async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'kasukabe-preview-'));const s=new Store(root),now=Date.now(),today=dateKey(),dayStart=new Date(today+'T00:00:00').getTime();
 const end=now-120000,start=Math.max(dayStart,end-110*60000);
 if(end-start>50*60000){s.act('sessionAdd',{start,end:start+40*60000,label:'阅读文献，整理研究思路',notes:'梳理相关方法，记录三个值得进一步探索的问题。'});s.act('sessionAdd',{start:start+50*60000,end,label:'完善方案初稿',notes:'补充关键思路，完成第一版结构整理。'});}
 s.act('diarySave',{date:today,title:'今天也有认真向前一点点',body:'把手头的事情一件件整理好，思路也渐渐清楚起来。\n\n完成了方案初稿，也为接下来的工作列好了计划。虽然只是小小的进步，依然值得好好记录。',mood:'充实'});
 s.act('todoAdd',{title:'完成方案初稿',notes:'先搭建框架，再补充关键细节',due:today});const id=s.read().todos[0].id;s.act('subtaskAdd',{id,title:'整理三个核心要点'});s.act('todoToggle',{id});
 s.act('completionSave',{date:today,id,notes:'已经完成第一版框架和三个核心要点，明天继续优化表达。'});
 s.act('todoAdd',{title:'整理本周阅读笔记',notes:'把零散的想法整理成清晰的脉络',due:today});const t=s.read().todos[1].id;s.act('subtaskAdd',{id:t,title:'汇总阅读摘记'});s.act('subtaskAdd',{id:t,title:'补充自己的思考'});s.act('subtaskToggle',{id:t,subtaskId:s.read().todos[1].subtasks[0].id});
 s.act('todoAdd',{title:'安排明天的工作计划',due:dateKey(now+86400000)});
 const app=await _electron.launch({executablePath:require('electron'),args:[path.resolve('.')],env:{...process.env,KASUKABE_DATA_ROOT:root}});
 try{const win=await app.firstWindow();await win.waitForSelector('.home-cards');await win.evaluate(()=>document.fonts.ready);for(const view of ['home','timer','diary','history','todos']){await win.locator(`nav [data-nav="${view}"]`).click();await win.screenshot({path:path.resolve('test-output',`v2-${view}.png`),fullPage:true});}console.log('Preview pages saved with isolated sample records.');}
 finally{await app.close();fs.rmSync(root,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
