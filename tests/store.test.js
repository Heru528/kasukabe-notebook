const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Store, dateKey, splitSession } = require('../src/store');
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kasukabe-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  let now = new Date('2026-10-14T23:59:00').getTime();
  return { root, store: new Store(root, () => now), setTime: value => { now = new Date(value).getTime(); } };
}
test('timer survives restart and splits correctly across midnight', t => {
  const f = fixture(t);
  f.store.act('timerStart', {label:'方案设计'});
  assert.throws(() => f.store.act('timerStart'), /已经/);
  f.setTime('2026-10-15T00:01:00');
  const restarted = new Store(f.root, () => new Date('2026-10-15T00:01:00').getTime());
  assert.equal(restarted.read().active.label,'方案设计');
  restarted.act('timerStop');
  const state = restarted.read();
  assert.equal(state.active,null);
  assert.deepEqual(splitSession(state.sessions[0]).map(p => [p.date,p.ms]), [['2026-10-14',60000],['2026-10-15',60000]]);
  assert.ok(fs.existsSync(path.join(f.root,'工作时长','2026-10.json')));
});
test('todo completion snapshots subtasks, notes can be refined, undo removes original dated completion', t => {
  const f=fixture(t), s=f.store;
  s.act('todoAdd',{title:'写初稿',notes:'重点内容',due:'2026-10-14'});
  const id=s.read().todos[0].id;
  s.act('subtaskAdd',{id,title:'整理材料'});
  s.act('subtaskToggle',{id,subtaskId:s.read().todos[0].subtasks[0].id});
  s.act('todoToggle',{id});
  assert.equal(s.read().days['2026-10-14'].completions.length,1);
  assert.match(s.read().days['2026-10-14'].completions[0].notes,/✓ 整理材料/);
  s.act('completionSave',{date:'2026-10-14',id,notes:'完成三页初稿'});
  s.act('diarySave',{date:'2026-10-14',title:'今天的进展',body:'我的工作记录',mood:'充实'});
  assert.equal(s.read().days['2026-10-14'].completions[0].notes,'完成三页初稿');
  f.setTime('2026-10-15T12:00:00');
  s.act('todoToggle',{id});
  assert.equal(s.read().days['2026-10-14'].completions.length,0);
  s.act('todoToggle',{id});
  assert.equal(s.read().days['2026-10-15'].completions.length,1);
  s.act('todoDelete',{id});
  assert.equal(s.read().days['2026-10-15'].completions.length,1);
});
test('invalid mutations do not affect saved data, Chinese text persists', t => {
  const {store:s,root}=fixture(t);
  s.act('diarySave',{date:'2026-10-14',title:'春日部',body:'中文正文\n<&>😀',mood:'超开心'});
  const rev=s.read().revision;
  assert.throws(()=>s.act('diarySave',{date:'2026-02-31'}),/不存在/);
  assert.throws(()=>s.act('todoAdd',{title:'   '}),/填写/);
  assert.throws(()=>s.act('goalSet',{hours:NaN}),/目标/);
  assert.equal(s.read().revision,rev);
  assert.equal(new Store(root).read().days['2026-10-14'].body,'中文正文\n<&>😀');
  assert.equal(JSON.parse(fs.readFileSync(path.join(root,'工作记录','2026-10-14.json'),'utf8')).mood,'超开心');
});
test('corrupt primary is preserved and previous valid snapshot is recovered', t=>{
  const {store:s,root}=fixture(t);
  s.act('diarySave',{date:'2026-10-14',body:'第一份有效内容'});
  s.act('diarySave',{date:'2026-10-14',body:'第二份有效内容'});
  fs.writeFileSync(s.file,'damaged');
  const recovered=new Store(root);
  assert.equal(recovered.read().days['2026-10-14'].body,'第一份有效内容');
  assert.match(recovered.read().warning,/恢复/);
  assert.ok(fs.readdirSync(path.join(root,'数据库')).some(f=>f.includes('.damaged-')));
});
test('system clock rollback refuses to destroy active timer', t=>{
  const f=fixture(t);
  f.store.act('timerStart',{label:'校准测试'});
  f.setTime('2026-10-14T20:00:00');
  assert.throws(()=>f.store.act('timerStop'),/系统时间/);
  assert.ok(f.store.read().active);
});
test('pause and resume exclude rest time and preserve task across restart', t=>{
  const f=fixture(t),s=f.store;
  s.act('timerStart',{label:'阅读文献'});
  f.setTime('2026-10-15T00:09:00');s.act('timerPause');
  assert.equal(s.read().active,null);assert.equal(s.read().paused.label,'阅读文献');
  const restarted=new Store(f.root,()=>new Date('2026-10-15T00:39:00').getTime());
  restarted.act('timerResume');
  assert.equal(restarted.read().sessions[0].end-restarted.read().sessions[0].start,600000);
  assert.equal(restarted.read().active.start,new Date('2026-10-15T00:39:00').getTime());
});
test('manual daily records are created, cross-day edits update old and new exports, overlaps rejected', t=>{
  const f=fixture(t),s=f.store;
  const stamp=x=>new Date(x).getTime();
  s.act('sessionAdd',{start:stamp('2026-10-13T09:00:00'),end:stamp('2026-10-13T10:30:00'),label:'编写方案',notes:'完成初稿'});
  const id=s.read().sessions[0].id;
  assert.equal(JSON.parse(fs.readFileSync(path.join(f.root,'工作时长','每日','2026-10-13.json'),'utf8')).totalMs,5400000);
  assert.equal(JSON.parse(fs.readFileSync(path.join(f.root,'工作记录','2026-10-13.json'),'utf8')).sessions[0].notes,'完成初稿');
  assert.throws(()=>s.act('sessionAdd',{start:stamp('2026-10-13T10:00:00'),end:stamp('2026-10-13T11:00:00'),label:'重叠'}),/重叠/);
  assert.throws(()=>s.act('sessionAdd',{start:stamp('2026-10-16T10:00:00'),end:stamp('2026-10-16T11:00:00'),label:'未来'}),/未来/);
  s.act('sessionEdit',{id,start:stamp('2026-10-12T23:30:00'),end:stamp('2026-10-13T00:30:00'),label:'修订方案',notes:'跨天修改'});
  assert.equal(JSON.parse(fs.readFileSync(path.join(f.root,'工作时长','每日','2026-10-12.json'),'utf8')).totalMs,1800000);
  assert.equal(JSON.parse(fs.readFileSync(path.join(f.root,'工作时长','每日','2026-10-13.json'),'utf8')).totalMs,1800000);
  s.act('sessionDelete',{id});
  assert.equal(JSON.parse(fs.readFileSync(path.join(f.root,'工作时长','每日','2026-10-13.json'),'utf8')).totalMs,0);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(f.root,'工作时长','2026-10.json'),'utf8')),[]);
});
test('completion refinements survive undo and recompletion, parent completion checks all steps',t=>{
  const {store:s}=fixture(t);
  s.act('todoAdd',{title:'方案'});const id=s.read().todos[0].id;
  s.act('subtaskAdd',{id,title:'小步骤'});s.act('todoToggle',{id});
  assert.equal(s.read().todos[0].subtasks[0].done,true);
  s.act('completionSave',{date:'2026-10-14',id,notes:'需要保留的成果详情'});
  s.act('todoToggle',{id});s.act('todoToggle',{id});
  assert.equal(s.read().days['2026-10-14'].completions[0].notes,'需要保留的成果详情');
});
test('empty work titles are rejected, unfinished drafts survive restart',t=>{
  const {store:s,root}=fixture(t);
  assert.throws(()=>s.act('timerStart',{label:'  '}),/填写/);
  s.act('draftSave',{key:'todo',value:{title:'尚未提交',notes:'草稿'}});
  assert.equal(new Store(root).read().drafts.todo.title,'尚未提交');
});
test('version one data gains daily exports without changing existing records',t=>{
  const {root,store:s}=fixture(t);
  const old={version:1,revision:7,days:{'2026-10-12':{title:'原有记录',body:'不能被改写的文字',mood:'充实',completions:[]}},sessions:[{id:'old-session',start:new Date('2026-10-13T09:00:00').getTime(),end:new Date('2026-10-13T11:00:00').getTime(),label:'原有工作'}],todos:[],active:null,goalHours:8};
  fs.writeFileSync(s.file,JSON.stringify(old));
  const upgraded=new Store(root).read();
  assert.deepEqual(upgraded.days,old.days);assert.deepEqual(upgraded.sessions,old.sessions);assert.equal(upgraded.revision,7);
  assert.equal(JSON.parse(fs.readFileSync(path.join(root,'工作时长','每日','2026-10-13.json'),'utf8')).totalMs,7200000);
});
test('mood and bond survive restart independently of diary and timer', t=>{
 const {root,store}=fixture(t),date='2026-10-14';
 store.act('play');
 assert.deepEqual(store.read().days,{});
 store.act('moodSave',{date,mood:'难过',note:'下雨'});
 store.act('diarySave',{date,title:'日记',body:'工作',mood:'平静'});
 assert.equal(store.read().days[date].moodNote,'下雨');
 store.act('moodSave',{date,mood:'超开心',note:'晴天'});
 assert.throws(()=>store.act('moodSave',{date:'2026-10-15',mood:'晴朗'}));
 const saved=new Store(root).read();
 assert.equal(saved.days[date].body,'工作');
 assert.equal(saved.days[date].moodNote,'晴天');
 assert.equal(saved.bond,1);
});
