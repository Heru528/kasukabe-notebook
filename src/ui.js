const $ = selector => document.querySelector(selector);
const page = $('#page');
let state, view = 'home', diaryDate = key(), historyDate = key(), historyMonth = key().slice(0, 7), timelineDate = key();
let historySearch = '', todoFilter = 'pending', editId, sessionEditor, toastTimer, saveTimer, flushPromise, navigating = false;
let todoDraft = { title: '', notes: '', due: key() }, timerDraft = '', subtaskDrafts = {}, lastDay = key(), lastWarning = '';
const pending = new Map();
const labels = { mood:'心情小屋', home: '我的首页', timer: '工作计时', diary: '每日记录', history: '日记回顾', todos: '待做清单' };
const paths = {
 heart:'<path d="M12 21 3 12C-3 4 7-1 12 6 17-1 27 4 21 12Z"/>',
 home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 pen:'<path d="m16 3 5 5L9 20l-6 1 1-6Z"/><path d="m13 6 5 5"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18m-13 4h1m4 0h1m4 0h1m-10 3h1m4 0h1"/>',
 check:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="m7 12 3 3 7-7"/>',
 folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10H3Z"/>',
 export:'<path d="M12 15V3m-4 4 4-4 4 4M4 14v6h16v-6"/>',
 arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>', plus:'<path d="M12 5v14M5 12h14"/>', play:'<path d="m9 5 11 7-11 7Z"/>',
 stop:'<rect x="6" y="6" width="12" height="12" rx="2"/>', pause:'<path d="M8 5v14M16 5v14"/>',
 left:'<path d="m14 6-6 6 6 6"/>',right:'<path d="m10 6 6 6-6 6"/>',
 spark:'<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z"/>',
 trash:'<path d="M4 7h16M9 3h6l1 4H8Zm-3 4 1 14h12l1-14M10 10v7m4-7v7"/>'
};
function icon(name) { return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.spark}</svg>`; }
document.querySelectorAll('[data-icon]').forEach(e => e.innerHTML = icon(e.dataset.icon));
function key(value = Date.now()) { const d = new Date(value); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
function escape(value) { return String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function dayName(date) { return new Date(date+'T12:00:00').toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'}); }
function timeLabel(ms) { const s=Math.max(0,Math.floor(ms/1000));return `${String(Math.floor(s/3600)).padStart(2,'0')}:${String(Math.floor(s/60)%60).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`; }
function duration(ms) { const n=Math.max(0,Math.floor(ms/60000));return n?`${Math.floor(n/60)?Math.floor(n/60)+'小时 ':''}${n%60}分钟`:ms>0?'不足1分钟':'0分钟'; }
function hhmm(value) {return new Date(value).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});}
function datetime(value) {return `${key(value)}T${hhmm(value)}`;}
function range(date) {const d=new Date(date+'T00:00:00');return [d.getTime(),new Date(d.getFullYear(),d.getMonth(),d.getDate()+1).getTime()];}
function shift(date,n) {const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+n);return key(d);}
function sessionsFor(date,live=true) {
 const [start,end]=range(date);
 return [...state.sessions,...(live&&state.active?[{...state.active,end:Date.now(),active:true}]:[])]
 .map(s=>({...s,partStart:Math.max(start,s.start),partEnd:Math.min(end,s.end)}))
 .filter(s=>s.partEnd>s.partStart||(s.active&&key(s.start)===date)).sort((a,b)=>a.start-b.start);
}
function total(date,live=true) {return sessionsFor(date,live).reduce((n,s)=>n+Math.max(0,s.partEnd-s.partStart),0);}
function weekTotal() {let sum=0,date=shift(key(),-((new Date().getDay()+6)%7));for(let i=0;i<7;i++)sum+=total(shift(date,i));return sum;}
function recordedDates() {
 const dates=new Set(Object.entries(state.days).filter(([,d])=>d.moodAt||d.title||d.body||d.completions.length).map(([d])=>d));
 for(const s of [...state.sessions,...(state.active?[{...state.active,end:Date.now()+1}]:[])]) {let at=s.start;while(at<s.end){dates.add(key(at));at=range(key(at))[1];}}
 return [...dates].sort().reverse();
}
function toast(message) {clearTimeout(toastTimer);$('#toast').textContent=message;$('#toast').classList.add('visible');toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),4500);}
function status() {$('#save-status').textContent=pending.size?'正在保存…':state.warning?'备份需要检查':'已保存到本机';$('#save-status').dataset.pending=pending.size?'true':'false';}
async function perform(type,payload) {
 const result=await window.notebook.act(type,payload);
 if(!result.ok){$('#save-status').textContent='尚未保存';toast(result.error);throw Error(result.error);}
 if(result.state.revision>=state.revision)state=result.state;
 if(type==='moodSave' && view==='mood')$('.memories').innerHTML=memoryList();
 status();if(state.warning&&state.warning!==lastWarning){lastWarning=state.warning;toast(state.warning);}return state;
}
function queueSave(id,type,payload) {pending.set(id,{type,payload:structuredClone(payload)});status();clearTimeout(saveTimer);saveTimer=setTimeout(()=>flush().catch(()=>{}),450);}
async function flush() {
 clearTimeout(saveTimer);if(flushPromise)return flushPromise;
 flushPromise=(async()=>{while(pending.size){const [id,item]=pending.entries().next().value;pending.delete(id);try{await perform(item.type,item.payload);}catch(e){if(!pending.has(id))pending.set(id,item);throw e;}}})();
 try{await flushPromise;}finally{flushPromise=null;}
}
async function action(type,payload={},repaint=true) {await flush();await perform(type,payload);if(repaint)render();}
async function navigate(next) {if(navigating)return;navigating=true;try{await flush();view=next;render();window.scrollTo(0,0);}finally{navigating=false;}}
function button(text,id,name='plus',cls='btn') {return `<button id="${id}" class="${cls}">${icon(name)}${text}</button>`;}
function heading(title,description,right='') {return `<div class="page-heading"><div><h1>${title}</h1><p>${description}</p></div><div class="heading-actions">${right}</div></div>`;}
function banner(scene,title,text) {return `<div class="page-banner" data-scene="${scene}"><div><span class="eyebrow">${({timer:'01　/　FOCUS TIME',diary:'02　/　DEAR DIARY',history:'03　/　MEMORY LANE',todos:'04　/　LITTLE PLANS'})[scene]}</span><h2>${title}</h2><p>${text}</p></div><div class="banner-art"></div><span class="banner-sticker">✦ 春日部防卫队</span></div>`;}
function empty(message,detail='') {return `<div class="empty"><span class="empty-mark">${icon('spark')}</span><b>${message}</b>${detail?`<p>${detail}</p>`:''}</div>`;}
function timeline(date,{editable=false,limit=0}={}) {
 let rows=sessionsFor(date);if(limit)rows=rows.slice(-limit);const [,end]=range(date);
 return rows.length?`<div class="timeline">${rows.map(s=>`<article class="timeline-item ${s.active?'is-live':''}"><div class="timeline-time"><strong>${hhmm(s.partStart)}</strong><span>${s.active?'进行中':s.partEnd===end?'24:00':hhmm(s.partEnd)}</span></div><div class="timeline-track"><i></i></div><div class="timeline-content"><div class="timeline-top"><h3>${escape(s.label||'未命名工作')}</h3><span class="duration-badge">${s.active?'<i></i>':''}${duration(s.partEnd-s.partStart)}</span>${editable?`<button class="icon-button" data-session-edit="${s.active?'active':s.id}" aria-label="编辑工作时段">${icon('pen')}</button>`:''}</div>${s.notes?`<p>${escape(s.notes)}</p>`:''}${key(s.start)!==key(s.end-1)?`<small>跨天工作 · ${key(s.start)} ${hhmm(s.start)} 至 ${s.active?'现在':key(s.end)+' '+hhmm(s.end)} · 本页仅统计当天</small>`:''}</div></article>`).join('')}</div>`:empty('这一天还没有工作时段','开始一次计时，或点击「补记时段」记录已经完成的工作。');
}
function render() {
 document.body.dataset.page=view;$('#breadcrumb').textContent=labels[view];
 document.querySelectorAll('nav [data-nav]').forEach(b=>b.classList.toggle('active',b.dataset.nav===view));$('#nav-todo-count').textContent=state.todos.filter(t=>!t.done).length||'';
 page.innerHTML=({mood:moodPage,home:homePage,timer:timerPage,diary:diaryPage,history:historyPage,todos:todosPage})[view]();if(view==='mood')runTake($('.stage'),'idle');updateLive();
}
function homePage() {
 const today=key(),day=state.days[today],count=state.todos.filter(t=>!t.done).length;
 return `<section class="welcome-hero"><div class="hero-art"></div><div class="hero-copy"><span class="hero-label"><i></i>今天也是值得记录的一天</span><h1>在春日部，<br>收藏你的每一份努力<span>。</span></h1><p>认真工作，也别忘了好好生活。</p><button class="btn primary" data-nav="${state.active?'timer':'diary'}">${icon(state.active?'clock':'pen')}${state.active?'返回正在进行的工作':'写下今天的故事'}${icon('arrow')}</button></div><span class="hero-caption">小小的日常，也会闪闪发光 ✦</span></section>
 <div class="home-cards">${[['timer','clock','开始一段专注','记下时间，也记下进展','red'],['diary','pen','写写今日记录','工作、灵感与小心情','yellow'],['history','calendar','翻翻往日时光','用日历找到每一天','green'],['todos','check','安排小小计划','拆成步骤，一个个完成','blue']].map(([nav,name,title,desc,color])=>`<button class="home-card" data-nav="${nav}"><span class="feature-icon ${color}">${icon(name)}</span><div><h2>${title}</h2><p>${desc}</p></div><span class="card-arrow">${icon('right')}</span></button>`).join('')}</div>
 <div class="stat-grid"><div class="stat-card"><span>今日工作时长</span><strong id="home-hours">${duration(total(today))}</strong><small>每一段专注，都有记录</small></div><div class="stat-card"><span>本周累计工作</span><strong id="home-week">${duration(weekTotal())}</strong><small>周一至周日</small></div><div class="stat-card"><span>今天完成的小事</span><strong>${day?.completions.length||0}<em>件</em></strong><small>一点点积累，都是进步</small></div><div class="stat-card"><span>待做清单</span><strong>${count}<em>件</em></strong><small>按自己的节奏慢慢来</small></div></div>
 <div class="home-bottom"><section class="panel"><div class="section-top"><h2>${icon('clock')}今天的工作时间线</h2><button class="text-button" data-nav="timer">查看全部 ${icon('arrow')}</button></div><div id="home-timeline">${timeline(today,{limit:3})}</div></section><section class="panel daily-glance"><div class="section-top"><h2>${icon('pen')}今日一页</h2><button class="pill" data-nav="mood">♡ ${escape(day?.mood||'记录心情')}</button></div><h3>${escape(day?.title||'还没动笔？从一句话开始吧。')}</h3><p>${escape(day?.body||'写下今天做了什么，或者一个值得记住的小瞬间。')}</p><button class="text-button" data-nav="diary">${day?.body?'继续写今天的记录':'写第一句话'}${icon('arrow')}</button><div class="small-illustration"></div></section></div>`;
}
function timerPage() {
 const active=state.active,paused=state.paused;
 return `${heading('工作计时','把时间花在哪里，就把成长记在哪里。',button('每日时间线','jump-timeline','clock')+button('补记时段','session-add'))}${banner('timer','专心做一件小事。','春日部防卫队，陪你专心完成这一段。')}
 <div class="timer-grid"><section class="focus-card ${active?'running':''}"><div class="focus-top"><span><i></i>${active?'正在专注':paused?'休息一下':'准备开始'}</span>${active?`<button class="focus-edit" data-session-edit="active">${icon('pen')}修改内容</button>`:'<span class="focus-en">FOCUS ON YOUR DAY</span>'}</div><div id="timer-clock" class="timer-clock">${active?timeLabel(Date.now()-active.start):'00:00:00'}</div><p class="focus-subtitle">${active?`开始于 ${key(active.start)} ${hhmm(active.start)}`:paused?'休息时间不会计入工作时长':'先写下工作内容，再按下开始'}</p>${active?`<div class="active-task"><span>正在做</span><h2>${escape(active.label)}</h2>${active.notes?`<p>${escape(active.notes)}</p>`:''}</div>`:`<label class="task-label" for="timer-label">这段时间准备做什么？</label><input id="timer-label" class="timer-label" placeholder="例如：阅读论文，整理研究思路" maxlength="300" value="${escape(timerDraft||paused?.label||'')}">`}
 <div class="timer-actions">${active?button('结束并保存','timer-stop','stop','btn primary')+button('休息一下','timer-pause','pause','btn focus-secondary'):paused?button('继续这项工作','timer-resume','play','btn primary')+button('结束这项工作','pause-clear','check','btn focus-secondary')+'<button id="timer-start" class="text-button light">开始输入的新任务 →</button>':button('开始工作','timer-start','play','btn primary')}</div><div class="focus-note">${icon('check')}每次结束都会自动保存到当天的时间线</div>${active&&Date.now()-active.start>12*3600000?'<div class="long-running">已连续计时超过12小时。如果忘记结束，可结束后修改时段。</div>':''}</section>
 <aside class="timer-summary panel"><div class="section-top"><h2>今日小结</h2><span class="pill">${new Date().getMonth()+1}.${new Date().getDate()}</span></div><div class="summary-total" id="timer-total">${duration(total(key()))}</div><p class="muted">今天已投入的工作时间</p><div class="goal-label"><span>每日目标</span><span>${state.goalHours}小时</span></div><progress id="day-progress" max="${state.goalHours*3600000}" value="${total(key())}"></progress><div class="goal-hint" id="goal-hint"></div><div class="summary-pairs"><div><strong id="today-session-count">${sessionsFor(key(),false).length}</strong><span>已结束的时段</span></div><div><strong id="week-total">${(weekTotal()/3600000).toFixed(1)}<em>小时</em></strong><span>本周累计</span></div></div><details class="goal-settings"><summary>调整每日目标</summary><div class="row"><input id="goal-hours" type="number" min="0.5" max="24" step="0.5" value="${state.goalHours}" aria-label="每日目标小时数"><span>小时</span><button id="goal-save" class="btn small">保存</button></div></details></aside></div>
 <section class="panel timeline-panel"><div class="section-top"><div><h2>${icon('clock')}每日工作时间线</h2><p class="section-description">哪个时间段做了什么，按天清楚地留下来。</p></div><div class="date-controls"><button id="timeline-prev" class="icon-button" aria-label="前一天">${icon('left')}</button><input id="timeline-date" type="date" value="${timelineDate}" aria-label="时间线日期"><button id="timeline-next" class="icon-button" aria-label="后一天" ${timelineDate>=key()?'disabled':''}>${icon('right')}</button><button id="timeline-today" class="btn small">今天</button></div></div><div class="timeline-day-meta"><span>${dayName(timelineDate)}</span><span id="timeline-day-total">${duration(total(timelineDate))} · ${sessionsFor(timelineDate).length}个时段</span></div><div id="daily-timeline">${timeline(timelineDate,{editable:true})}</div></section>`;
}
function diaryPage() {
 const d=state.days[diaryDate]||{title:'',body:'',mood:'',completions:[]};
 return `${heading('每日记录','留一点文字给今天，也给未来翻到这一页的自己。',`<input id="diary-date" type="date" value="${diaryDate}" aria-label="记录日期"><button class="btn small" id="diary-today">回到今天</button>`)}${banner('diary','平凡的一天，也有可爱的片刻。','在这里，给工作进展和生活的小心情留个位置。')}
 <div class="diary-grid"><div class="diary-column"><section class="panel paper-editor"><div class="diary-toolbar"><span class="date-label">${dayName(diaryDate)}</span><div class="row"><button class="text-button" data-mood-date="${diaryDate}">心情小屋</button><select id="diary-mood" aria-label="心情">${['',...Object.keys(feelings)].map(m=>`<option value="${m}" ${d.mood===m?'selected':''}>${m||'未选择'}</option>`).join('')}</select></div></div><input id="diary-title" class="diary-title" placeholder="给这一天起个小标题…" maxlength="300" value="${escape(d.title)}" aria-label="记录标题"><textarea id="diary-body" class="diary-body" placeholder="今天完成了什么？\n有什么想法，或者值得记住的小事？\n\n从第一句话开始就好。" aria-label="工作记录正文">${escape(d.body)}</textarea><div class="editor-meta"><span id="word-count">${d.body.length}字</span><span>${icon('check')}自动保存 · 狮尾圆体</span></div></section><section class="panel completed-block"><div class="section-top"><h2>${icon('check')}这一天完成的待做</h2><span class="count-label">${d.completions.length}件</span></div>${d.completions.length?d.completions.map(c=>`<article class="completion"><div class="completion-title">${icon('check')}<b>${escape(c.title)}</b><small>${hhmm(c.completedAt)} 完成</small></div><textarea data-completion="${c.id}" placeholder="补充过程、成果、下一步…" aria-label="${escape(c.title)}的完成详情">${escape(c.notes)}</textarea></article>`).join(''):empty('完成的小事，会自动来到这里','在待做清单中打勾，再来补充过程与成果。')}</section></div>
 <aside class="diary-side"><section class="panel"><div class="section-top"><h2>${icon('clock')}当天工作</h2><button class="text-button" id="diary-timeline-link">编辑</button></div><div class="diary-work-total" id="diary-hours">${duration(total(diaryDate))}</div><div id="diary-timeline">${timeline(diaryDate)}</div></section><div class="quote-card"><div class="quote-image"></div><span>春日部防卫队的小提醒</span><p>不必每天都很厉害，<br>认真过，就很好。</p></div></aside></div>`;
}
function matches(date) {if(!historySearch.trim())return date.startsWith(historyMonth);const d=state.days[date]||{};return [date,d.title,d.body,d.moodNote,d.moodAt?d.mood:"",...(d.completions||[]).flatMap(c=>[c.title,c.notes]),...sessionsFor(date).flatMap(s=>[s.label,s.notes])].join(' ').toLowerCase().includes(historySearch.trim().toLowerCase());}
function calendarHtml() {
 const dates=new Set(recordedDates()),first=new Date(historyMonth+'-01T12:00:00'),count=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
 return `<div class="calendar-head"><button id="month-prev" class="icon-button" aria-label="上个月">${icon('left')}</button><input id="history-month" type="month" value="${historyMonth}" aria-label="回顾月份"><button id="month-next" class="icon-button" aria-label="下个月">${icon('right')}</button></div><div class="calendar-grid">${['一','二','三','四','五','六','日'].map(s=>`<span class="weekday">${s}</span>`).join('')}${'<span></span>'.repeat((first.getDay()+6)%7)}${Array.from({length:count},(_,i)=>{const date=`${historyMonth}-${String(i+1).padStart(2,'0')}`;return `<button class="cal-day ${dates.has(date)?'has-record':''} ${date===key()?'today':''} ${date===historyDate?'selected':''}" data-history-date="${date}" aria-label="${date}">${i+1}</button>`;}).join('')}</div><div class="calendar-legend"><i></i>有记录的日期</div>`;
}
function archiveHtml() {
 const dates=recordedDates().filter(matches);
 return dates.length?dates.map(date=>{const d=state.days[date];return `<button class="archive-item ${date===historyDate?'selected':''}" data-history-date="${date}"><div class="row space-between"><small>${date}</small><span>${duration(total(date))}</span></div><strong>${escape(d?.title||(d?.moodAt?'心情 · '+(d.mood||'随笔'):'这一天的工作记录'))}</strong><p>${escape(d?.body||d?.moodNote||sessionsFor(date).map(s=>s.label).join(' · ')||'完成的小事，值得被记住。')}</p></button>`;}).join(''):empty(historySearch?'没找到匹配的记录':'这个月还没有记录',historySearch?'试试别的关键词，或输入日期。':'翻翻其他月份，或者从今天开始。');
}
function detailHtml() {
 const d=state.days[historyDate]||{title:'',body:'',mood:'',completions:[]};
 return `<div class="section-top"><span class="date-label">${historyDate} · ${dayName(historyDate)}</span><button id="edit-history" class="btn small">${icon('pen')}编辑记录</button></div><h2 class="read-title">${escape(d.title||'这一天的工作与生活')}</h2><div class="row"><span class="pill">${escape(d.mood||'未选心情')}</span><span class="pill">${duration(total(historyDate))} 工作</span><span class="pill">${d.completions.length}件完成</span></div>${d.moodNote?.trim()?`<div class="read-section-title feelings-title">${icon("heart")}心情随笔<button class="text-button" data-mood-date="${historyDate}">去小屋</button></div><div class="feeling-text">${escape(d.moodNote||d.mood)}</div>`:""}<div class="read-section-title work-title">${icon("clock")}当天的工作时间线<button id="history-timeline-link" class="text-button">管理时段 ${icon('arrow')}</button></div><div id="history-work-timeline">${timeline(historyDate)}</div><div class="read-section-title">${icon('pen')}日记与工作记录</div>${d.body?`<div class="read-body">${escape(d.body)}</div>`:'<p class="blank-note">这天还没有文字记录，可以点击「编辑记录」补写。</p>'}<div class="read-section-title finished-title">${icon('check')}完成的待做</div>${d.completions.map(c=>`<div class="completion"><div class="completion-title">${icon('check')}<b>${escape(c.title)}</b></div>${c.notes?`<p>${escape(c.notes)}</p>`:''}</div>`).join('')||'<p class="blank-note">这一天没有已完成的待做事项。</p>'}`;
}
function historyPage() {
 const dates=recordedDates().filter(d=>d.startsWith(historyMonth)),ms=dates.reduce((n,d)=>n+total(d),0),done=dates.reduce((n,d)=>n+(state.days[d]?.completions.length||0),0);
 return `${heading('日记回顾','时间有迹可循，努力也有地方收藏。')}${banner('history','翻一页，是过去认真生活的你。','工作时段、日记和完成的小事，都在这里。')}<div class="history-stats"><div><span>本月工作</span><strong>${duration(ms)}</strong></div><div><span>有记录的日子</span><strong>${dates.length}<em>天</em></strong></div><div><span>本月完成</span><strong>${done}<em>件</em></strong></div></div><div class="history-grid"><div class="history-left"><section class="panel calendar" id="calendar">${calendarHtml()}</section><section class="panel archive-panel"><div class="search-wrap">${icon('pen')}<input id="history-search" placeholder="搜索工作、日记和心情" aria-label="搜索记录" value="${escape(historySearch)}"></div><div id="archive-list" class="archive-list">${archiveHtml()}</div></section></div><section class="panel history-detail" id="history-detail">${detailHtml()}</section></div>`;
}
function todoItem(t) {
 const overdue=t.due&&t.due<key()&&!t.done;
 return `<article class="todo-item ${t.done?'done':''}"><div class="todo-line"><button class="todo-check" data-todo-toggle="${t.id}" aria-label="${t.done?'撤销完成':'完成'}：${escape(t.title)}" aria-pressed="${t.done}">${t.done?icon('check'):''}</button><div class="todo-text"><h3>${escape(t.title)}</h3>${t.notes?`<p>${escape(t.notes)}</p>`:''}<div class="todo-meta"><span class="${overdue?'overdue':t.done?'finished':t.due===key()?'today':''}">${t.done?'已完成 · '+key(t.completedAt):(overdue?'已逾期 · ':t.due===key()?'今天 · ':t.due===shift(key(),1)?'明天 · ':'')+(t.due||'不设日期')}</span>${t.done&&t.due?`<span>计划 · ${t.due}</span>`:''}${t.subtasks.length?`<span>${t.subtasks.filter(s=>s.done).length}/${t.subtasks.length}个小步骤</span>`:''}</div></div><button class="icon-button" data-todo-edit="${t.id}" aria-label="编辑待做">${icon('pen')}</button><button class="icon-button delete-icon" data-todo-delete="${t.id}" aria-label="删除待做">${icon('trash')}</button></div>${t.subtasks.length?`<div class="subtasks">${t.subtasks.map(s=>`<label class="subtask-line"><input type="checkbox" data-subtask="${s.id}" data-todo="${t.id}" ${s.done?'checked':''} ${t.done?'disabled':''}><span class="${s.done?'checked':''}">${escape(s.title)}</span></label>`).join('')}</div>`:''}${t.done?`<div class="todo-sync">${icon('check')}已记入 ${key(t.completedAt)} 的工作记录</div>`:`<form class="subtask-form" data-parent="${t.id}"><span>＋</span><input name="title" placeholder="再拆成一个小步骤…" maxlength="300" required value="${escape(subtaskDrafts[t.id]||'')}"><button type="submit">添加</button></form>`}</article>`;
}
function todosPage() {
 const unfinished=state.todos.filter(t=>!t.done),done=state.todos.filter(t=>t.done),items=state.todos.filter(t=>todoFilter==='all'||(todoFilter==='done'?t.done:!t.done)).sort((a,b)=>Number(a.done)-Number(b.done)||(a.due||'9999').localeCompare(b.due||'9999')||b.createdAt-a.createdAt);
 return `${heading('待做清单','把大计划拆成小小的步骤，再一个个打勾。')}${banner('todos','今天，先完成一件小事吧。','做完后会自动记入当天记录，还能继续补充成果与细节。')}<div class="todo-layout"><section class="panel todo-main"><div class="section-top"><h2>我的小计划</h2><span class="count-label">${unfinished.length}件待完成</span></div><div class="todo-tabs">${[['pending','待做',unfinished.length],['done','已完成',done.length],['all','全部',state.todos.length]].map(([id,text,n])=>`<button data-filter="${id}" class="${todoFilter===id?'active':''}" aria-pressed="${todoFilter===id}">${text}<span>${n}</span></button>`).join('')}</div><div class="todo-list">${items.map(todoItem).join('')||empty(todoFilter==='done'?'小成就正在路上':'现在没有待做的小事','在右侧写下一个小计划，从第一步开始。')}</div></section><aside class="todo-side"><section class="panel todo-add-panel"><div class="section-top"><h2>${icon('plus')}添加一件小事</h2></div><form id="todo-form" class="todo-form"><label>想做什么？<input name="title" placeholder="例如：完成今天的方案初稿" maxlength="300" required aria-label="待做事项标题" value="${escape(todoDraft.title)}"></label><label>补充说明<textarea name="notes" rows="4" placeholder="目标、思路或一点点灵感" aria-label="待做补充说明">${escape(todoDraft.notes)}</textarea></label><label>计划日期<input name="due" type="date" value="${escape(todoDraft.due)}"></label><button type="submit" class="btn primary">${icon('plus')}加入待做</button><span class="draft-hint">未提交的内容也会保存为草稿</span></form></section><div class="todo-progress"><span>${icon('spark')}今天的小成就</span><strong>${state.days[key()]?.completions.length||0}<em>件已完成</em></strong><p>每一个小小的勾，<br>都是向前走的一步。</p></div></aside></div>`;
}
function openSession(id) {
 const s=id==='active'?state.active:state.sessions.find(s=>s.id===id),active=id==='active',f=$('#session-form'),now=Date.now();
 sessionEditor={id:s?id:null,original:s?{...s}:null};
 $('#session-dialog-title').textContent=active?'调整正在进行的工作':s?'编辑工作时段':'补记工作时段';
 $('#session-dialog-description').textContent=active?'计时会继续，内容和开始时间可以在这里调整。':'修改后会按实际日期重新统计，重叠的时段不会重复记入。';
 f.elements.label.value=s?.label||'';f.elements.notes.value=s?.notes||'';f.elements.start.value=datetime(s?.start??now-3600000);f.elements.end.value=datetime(s?.end??now);f.elements.end.required=!active;f.elements.end.disabled=active;
 $('#session-end-label').hidden=active;$('#session-delete').hidden=!s||active;$('#session-form-error').textContent='';$('#session-dialog').showModal();
}
function updateLive() {
 const today=key();$('#today-label').textContent=new Date().toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric',weekday:'short'});
 const mini=$('#mini-timer');
 if(state.active){if(!mini.querySelector('strong'))mini.innerHTML=`<button class="mini-running" data-nav="timer"><span><i></i>正在专注</span><strong></strong><small>返回工作计时 ${icon('arrow')}</small></button>`;mini.querySelector('strong').textContent=timeLabel(Date.now()-state.active.start);}
 else if(state.paused)mini.innerHTML=`<button class="mini-paused" data-nav="timer">${icon('pause')}工作已暂停，休息一下</button>`;else mini.innerHTML='';
 if($('#timer-clock'))$('#timer-clock').textContent=state.active?timeLabel(Date.now()-state.active.start):'00:00:00';
 if($('#timer-total'))$('#timer-total').textContent=duration(total(today));
 if($('#day-progress')){$('#day-progress').value=total(today);$('#goal-hint').textContent=total(today)>=state.goalHours*3600000?'今天的目标达成啦，给自己一点掌声。':'按自己的节奏，一点点积累就好。';}
 if($('#home-hours'))$('#home-hours').textContent=duration(total(today));if($('#home-week'))$('#home-week').textContent=duration(weekTotal());
 if($('#week-total'))$('#week-total').innerHTML=`${(weekTotal()/3600000).toFixed(1)}<em>小时</em>`;
 if($('#diary-hours'))$('#diary-hours').textContent=duration(total(diaryDate));
 if(state.active){if($('#daily-timeline'))$('#daily-timeline').innerHTML=timeline(timelineDate,{editable:true});if($('#timeline-day-total'))$('#timeline-day-total').textContent=`${duration(total(timelineDate))} · ${sessionsFor(timelineDate).length}个时段`;if($('#home-timeline'))$('#home-timeline').innerHTML=timeline(today,{limit:3});if($('#diary-timeline'))$('#diary-timeline').innerHTML=timeline(diaryDate);if($('#history-work-timeline'))$('#history-work-timeline').innerHTML=timeline(historyDate);}
 if(today!==lastDay){const old=lastDay;lastDay=today;if(timelineDate===old)timelineDate=today;if(view==='home'||view==='timer')render();else toast('新的一天到了。当前记录日期保持不变，可切换到今天。');}
}
document.addEventListener('click',async event=>{
 const hit=event.target.closest('[data-play]');
 if(hit){try{await playWithShin(hit.dataset.play);}catch(e){toast(e.message);}return;}
 const target=event.target.closest('button');if(!target||target.disabled||(target.form&&target.type==='submit'))return;const data=target.dataset;
 target.disabled=true;
 try{
  if(target.id==='open-pet'){window.notebook.pet();return;}
  if(data.closeDialog){$('#'+data.closeDialog).close();return;}
  if(data.moodDate||data.nav==='mood'){
    const date=data.moodDate||key();
    if(date>key())return toast('请选择今天或过去的日期');
    await flush();moodDate=date;await navigate('mood');
  }
  else if(data.feel){
    document.querySelectorAll('[data-feel]').forEach(b=>b.setAttribute('aria-pressed',b===target));
    saveFeeling();react(['dance','pat','salute','calm','sleep','comfort','puff'][Object.keys(feelings).indexOf(data.feel)],feelings[data.feel][1]);
  }
  else if(target.id==='mood-save'){
    saveFeeling();await flush();render();toast('心情已保存到 '+moodDate);
  }
  else if(data.nav){if(data.nav==='diary')diaryDate=key();await navigate(data.nav);}
  else if(target.id==='timer-start'){const label=$('#timer-label').value.trim();if(!label){$('#timer-label').focus();toast('先写下这段时间准备做什么吧');return;}await action('timerStart',{label},false);timerDraft='';timelineDate=key();render();toast('开始专注，这段努力会被好好记录。');}
  else if(target.id==='timer-stop'||target.id==='timer-pause'){await action(target.id==='timer-stop'?'timerStop':'timerPause');toast(target.id==='timer-stop'?'时段已保存，辛苦啦。':'工作时段已保存，休息时间不计入工作。');}
  else if(target.id==='timer-resume'){await action('timerResume',{},false);timelineDate=key();render();}
  else if(target.id==='pause-clear'){await action('pauseClear');toast('这项工作已结束，所有工作时段都已保存。');}
  else if(target.id==='session-add')openSession();
  else if(target.id==='jump-timeline')$('.timeline-panel').scrollIntoView({block:'start',behavior:'smooth'});
  else if(data.sessionEdit)openSession(data.sessionEdit);
  else if(target.id==='session-delete'){if(!await window.notebook.confirm('确定删除这段工作记录吗？对应日期的累计时长也会重新计算。'))return;await action('sessionDelete',{id:sessionEditor.id});$('#session-dialog').close();toast('时段已删除，统计已更新。');}
  else if(['timeline-prev','timeline-next','timeline-today'].includes(target.id)){timelineDate=target.id==='timeline-today'?key():shift(timelineDate,target.id==='timeline-prev'?-1:1);render();}
  else if(target.id==='goal-save'){await action('goalSet',{hours:Number($('#goal-hours').value)});toast('每日目标已更新');}
  else if(target.id==='diary-today'){await flush();diaryDate=key();render();}
  else if(target.id==='diary-timeline-link'||target.id==='history-timeline-link'){timelineDate=target.id==='diary-timeline-link'?diaryDate:historyDate;await navigate('timer');$('#timeline-date').scrollIntoView({block:'center'});}
  else if(target.id==='open-data'){const error=await window.notebook.openData();if(error)toast(error);}
  else if(target.id==='export'){await flush();const result=await window.notebook.export();if(result)toast(result.error||'全部记录已导出');}
  else if(data.todoToggle){const t=state.todos.find(t=>t.id===data.todoToggle);if(t.done&&!await window.notebook.confirm('撤销后会移除原日期中的这条完成记录。补充详情会保留，重新完成时恢复。确定撤销吗？'))return;const n=t.subtasks.filter(s=>!s.done).length;if(!t.done&&n&&!await window.notebook.confirm(`还有${n}个小步骤未打勾，完成时会一并标记完成。确定吗？`))return;const wasDone=t.done;await action('todoToggle',{id:t.id});toast(wasDone?'已撤销，补充详情已保留。':'完成啦！已记入今天的工作记录。');}
  else if(data.todoEdit){const t=state.todos.find(t=>t.id===data.todoEdit),f=$('#edit-form');editId=t.id;f.elements.title.value=t.title;f.elements.notes.value=t.notes;f.elements.due.value=t.due;$('#edit-dialog').showModal();}
  else if(data.todoDelete){if(!await window.notebook.confirm('删除这个待做事项及小步骤？已记入日记的完成记录会保留。'))return;await action('todoDelete',{id:data.todoDelete});}
  else if(data.filter){await flush();todoFilter=data.filter;render();}
  else if(data.historyDate){historyDate=data.historyDate;if(historyDate.slice(0,7)!==historyMonth){historyMonth=historyDate.slice(0,7);render();}else{$('#calendar').innerHTML=calendarHtml();$('#history-detail').innerHTML=detailHtml();$('#archive-list').innerHTML=archiveHtml();}}
  else if(target.id==='month-prev'||target.id==='month-next'){const d=new Date(historyMonth+'-01T12:00:00');d.setMonth(d.getMonth()+(target.id==='month-prev'?-1:1));historyMonth=key(d).slice(0,7);historyDate=historyMonth+'-01';render();}
  else if(target.id==='edit-history'){diaryDate=historyDate;await navigate('diary');}
 }catch(e){toast(e.message);}finally{if(target.isConnected)target.disabled=false;}
});
document.addEventListener('input',event=>{
 const el=event.target;
 if(el.closest('#todo-form')){const f=$('#todo-form');todoDraft={title:f.elements.title.value,notes:f.elements.notes.value,due:f.elements.due.value};queueSave('todo-draft','draftSave',{key:'todo',value:todoDraft});}
 if(el.id==='mood-note')saveFeeling();
 if(el.id==='timer-label'){timerDraft=el.value;queueSave('timer-draft','draftSave',{key:'timer',value:timerDraft});}
 if(el.closest('.subtask-form')){subtaskDrafts[el.closest('form').dataset.parent]=el.value;queueSave('subtask-draft','draftSave',{key:'subtasks',value:subtaskDrafts});}
 if(['diary-title','diary-body','diary-mood'].includes(el.id)){queueSave('diary-'+diaryDate,'diarySave',{date:diaryDate,title:$('#diary-title').value,body:$('#diary-body').value,explicitMood:el.id==='diary-mood'||pending.get('diary-'+diaryDate)?.payload.explicitMood,mood:$('#diary-mood').value});$('#word-count').textContent=$('#diary-body').value.length+'字';}
 else if(el.dataset.completion)queueSave('completion-'+el.dataset.completion,'completionSave',{date:diaryDate,id:el.dataset.completion,notes:el.value});
 else if(el.id==='history-search'){historySearch=el.value;$('#archive-list').innerHTML=archiveHtml();}
});
document.addEventListener('change',async event=>{const el=event.target;try{
 if(el.id==='mood-date'){
   if(!el.value||el.value>key()){el.value=moodDate;return toast('请选择今天或过去的日期');}
   await flush();moodDate=el.value;render();return;
 }
 if(el.id==='diary-date'){if(!el.value){el.value=diaryDate;return;}const next=el.value;await flush();diaryDate=next;render();}
 else if(el.id==='timeline-date'){if(!el.value){el.value=timelineDate;return;}timelineDate=el.value;render();}
 else if(el.id==='history-month'){if(el.value){historyMonth=el.value;historyDate=historyMonth+'-01';render();}}
 else if(el.dataset.subtask)await action('subtaskToggle',{id:el.dataset.todo,subtaskId:el.dataset.subtask});
 }catch(e){toast(e.message);}});
document.addEventListener('submit',async event=>{
 event.preventDefault();const f=event.target,submit=f.querySelector('button[type=submit]');if(submit)submit.disabled=true;
 try{
  if(f.id==='session-form'){const original=sessionEditor.original;const timestamp=(field,old)=>old!==undefined&&f.elements[field].value===datetime(old)?old:new Date(f.elements[field].value).getTime();const payload={id:sessionEditor.id,label:f.elements.label.value,notes:f.elements.notes.value,start:timestamp('start',original?.start)};if(sessionEditor.id!=='active')payload.end=timestamp('end',original?.end);await action(sessionEditor.id==='active'?'activeEdit':sessionEditor.id?'sessionEdit':'sessionAdd',payload);$('#session-dialog').close();toast('工作时段已保存，对应日期的记录已同步更新。');}
  else if(f.id==='todo-form'){await action('todoAdd',{title:f.elements.title.value,notes:f.elements.notes.value,due:f.elements.due.value},false);todoDraft=state.drafts.todo;render();toast('小计划已加入清单。');}
  else if(f.dataset.parent){const id=f.dataset.parent;await action('subtaskAdd',{id,title:f.elements.title.value},false);delete subtaskDrafts[id];render();}
  else if(f.id==='edit-form'){await action('todoEdit',{id:editId,title:f.elements.title.value,notes:f.elements.notes.value,due:f.elements.due.value});$('#edit-dialog').close();}
 }catch(e){if(f.id==='session-form')$('#session-form-error').textContent=e.message;else toast(e.message);}finally{if(submit?.isConnected)submit.disabled=false;}
});
document.addEventListener('keydown',async e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();try{await flush();toast('所有内容已保存到本机');}catch(error){}}});
window.notebook.onClose(async()=>{try{await flush();window.notebook.closeReady();}catch(e){toast('还有内容未保存，请检查磁盘后重试。');}});
window.notebook.read().then(s=>{state=s;todoDraft=s.drafts?.todo||todoDraft;timerDraft=s.drafts?.timer||'';subtaskDrafts=s.drafts?.subtasks||{};render();status();if(s.warning)toast(s.warning);setInterval(updateLive,1000);}).catch(e=>{page.innerHTML=`<div class="panel error-card">读取记录失败：${escape(e.message)}</div>`;});
