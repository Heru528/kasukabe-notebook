const feelings = {
 '超开心':['#ffbf47','好耶！来跳一支动感舞吧！'],
 '晴朗':['#ffda77','今天的太阳也在笑哦！'],
 '充实':['#b2d89a','辛苦啦，分你一块巧克力饼干！'],
 '平静':['#9fdcce','一起趴在窗边看云吧。'],
 '有点累':['#b1cced','今天就让小新来站岗吧。'],
 '难过':['#bfb8ed','肩膀借给你，想靠多久都行。'],
 '生气':['#ffa699','呼——跟我一起慢慢吐气。']
};
let moodDate, reactionTimer;
function companion(count=0){
 const level=Math.floor(count/10)+1;
 return `<span>♥　亲密度 Lv.${level}</span><progress max="10" value="${count%10}"></progress><small>${count%10} / 10</small>${level>1?'<button data-play="beam">✦ 动感光波</button>':'<small>Lv.2 解锁光波</small>'}`;
}
function face(m,i){
 const x=[0,442,882,1334,0,442,882][i],y=i<4?0:445;
 return `<svg viewBox="${x} ${y} 441 441" overflow="hidden" aria-hidden="true"><image width="1774" height="887" href="../assets/feelings.png"/></svg>`;
}
function memoryList(){

 const recent=Object.keys(state.days).filter(date=>state.days[date].moodAt).sort().reverse().slice(0,7);
 return '<h2>最近的心情</h2>'+(recent.map(date=>`<button data-mood-date="${date}">${date.slice(5).replace('-','/')} · ${escape(state.days[date].mood||'随笔')}</button>`).join('')||'选一个表情，或者写下一句话吧。');
}
function moodPage(){
 const d=state.days[moodDate]||{}, selected=(d.moodAt||d.mood!=='晴朗')?d.mood:'';
 return heading('心情小屋','摸摸头、戳戳脸，点电视还能叫他跳舞。',`<button class="btn" data-mood-date="${key()}">今天</button><input type="date" id="mood-date" value="${moodDate}" max="${key()}" aria-label="心情日期">`)+
 `<div class="mood-grid"><section class="play-panel">
 <div class="stage">${playroom()}<div class="bubble" aria-live="polite">${feelings[selected]?.[1]||'嘘～动感超人要开始啦！'}</div></div>
 <div class="bond">${companion(state.bond)}</div>
 <div class="toys"><button data-play="pat">摸摸头</button><button data-play="cheek">戳脸蛋</button><button data-play="feed">喂饼干</button><button data-play="dance">动感舞</button><button data-play="alien">屁屁外星人</button></div></section>
 <section class="mood-paper"><small>${dayName(moodDate)}</small><h2>${moodDate===key()?'今天':'那天'}，心情怎么样？</h2>
 <div class="faces">${Object.keys(feelings).map((m,i)=>`<button data-feel="${m}" aria-pressed="${m===selected}">${face(m,i)}${m}</button>`).join('')}</div>
 <textarea maxlength="200000" id="mood-note" aria-label="心情随笔" placeholder="想和小新分享什么？哪怕只是一件小事……">${escape(d.moodNote)}</textarea>
 <div class="mood-foot"><span>与每日记录同步 · 自动保存</span><button id="mood-save" class="btn primary">记下心情</button></div></section></div>
 <div class="memories">${memoryList()}</div>`;
}
function saveFeeling(){
 const mood=$('.faces [aria-pressed=true]')?.dataset.feel||'';
 queueSave('mood-'+moodDate,'moodSave',{date:moodDate,mood,note:$('#mood-note').value});
}
function react(kind,line,take=chooseTake(kind)){
 const stage=$('.stage');
 clearTimeout(reactionTimer);
 stage.removeAttribute('data-move');
 void stage.offsetWidth;
 stage.dataset.move=kind;stage.dataset.take=take;runTake(stage,take);
 $('.bubble').textContent=line;
 reactionTimer=setTimeout(()=>stage.removeAttribute('data-move'),actingTime);
}
async function playWithShin(kind){
 const lines={alien:['屁屁外星人，出动！噗哩噗哩～','噗哩噗哩～追不上我吧！'],beam:['动感光波，发射！','春日部防卫队，出动！'],pat:['哎呀～人家会不好意思啦！','报告！春日部防卫队，集合！'],cheek:['哎呀，我的脸又不是年糕！','轻一点啦，人家会害羞的！'],feed:['啊呜！还有一块吗？','星星饼干，从天而降！'],dance:['一二，一二，跟我抬起腿～','左扭扭，右扭扭，跟我一起！']};
 const take=chooseTake(kind);react(kind,lines[kind][takes[kind].indexOf(take)],take);
 await flush();await perform('play',{});
 if(view==='mood')$('.bond').innerHTML=companion(state.bond);
 if(state.bond%10===0)toast('小新和你更亲近啦！亲密度 Lv.'+(1+state.bond/10));
}
