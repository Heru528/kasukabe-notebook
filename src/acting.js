// Timed cel sequences. Each frame is a separate drawing based on the supplied reference.
const takes={
 pat:['bashful','salute'],cheek:['puff','squint'],dance:['march','twist'],
 feed:['bite','toss'],beam:['hero','blast'],alien:['visitor','encore']
};
const turnIndex={};
const actingTime=2780;
function chooseTake(kind){
 const choices=takes[kind]||[kind];
 const i=turnIndex[kind]||0;
 turnIndex[kind]=(i+1)%choices.length;
 return choices[i];
}
const poses={
 idle:[0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0],
 bashful:[0,1,2,2,2,2,2,2,2,2,2,2,3,3,3,0],
 salute:[0,1,10,10,10,10,10,10,10,10,10,10,2,2,2,0],
 puff:[0,1,5,5,5,5,5,5,5,5,5,5,3,3,3,0],
 squint:[0,5,5,5,3,3,3,3,3,3,3,3,2,2,2,0],
 bite:[0,6,6,6,6,6,7,7,7,7,7,7,7,2,2,0],
 toss:[0,6,6,6,6,6,6,7,7,7,7,7,2,2,2,0],
 march:[0,8,8,9,9,8,8,9,9,8,8,9,9,10,10,0],
 twist:[3,3,8,9,8,9,8,8,9,9,8,9,8,9,3,0],
 hero:[0,10,10,10,10,11,11,11,11,11,11,11,10,10,10,0],
 blast:[0,11,11,11,10,10,10,11,11,11,11,11,11,3,3,0],
 visitor:[3,12,12,12,12,12,12,12,12,12,12,12,12,12,0,3],
 encore:[3,12,12,12,12,12,12,12,12,12,12,12,12,12,12,3],
 calm:[0,1,1,1,1,1,1,1,1,1,1,1,2,2,2,0],
 comfort:[0,1,1,1,2,2,2,2,2,2,2,2,2,2,2,0],
 sleep:[0,1,4,4,4,4,4,4,4,4,4,4,1,1,1,0]
};
function drawShin(){
 return '<svg id="cel" x="83" y="44" width="334" height="334" viewBox="0 0 313.5 313.5" overflow="hidden"><image width="1254" height="1254" href="../assets/poses.png"/></svg><g id="sparks"></g>';
}
function effects(take,t){
 const y=9*Math.sin(6*Math.PI*t);
 const glyph=(x,y,s,color)=>`<text x="${x}" y="${y}" fill="${color}" stroke="white" stroke-width="4" paint-order="stroke" font-size="37">${s}</text>`;
 if(take==='toss'&&t<.44)return `<path transform="translate(${296+65*Math.sin(7*t)} ${204-130*Math.sin(7*t)}) rotate(${t*720})" fill="#94522d" stroke="#442714" stroke-width="3" d="M0-19 6-6 20-5 10 4 12 17 0 11-12 17-10 4-20-5-6-6Z"/>`;
 if(['hero','blast'].includes(take)&&t>.34&&t<.74)return `<path d="M287 250L510 ${156+y} 460 212 505 201 500 251Z" fill="#ffde35" stroke="#f89526" stroke-width="3"/>`+glyph(289,245,'✦','white');
 if(['bashful','comfort'].includes(take))return glyph(96,162-68*t,'♥','#ef6162')+glyph(366,212-95*t,'♥','#ef6162');
 if(take==='sleep')return glyph(342,139-39*t,'Z z','#537abb');
 if(['march','twist'].includes(take))return glyph(62,153+y,'♫','#4285b7')+glyph(388,148-y,'♪','#ea6555');
 if(['salute','bite','toss'].includes(take))return glyph(93,191+y,'✦','#ffb616')+glyph(350,113-y,'✦','#ffb616');
 return '';
}
function runTake(stage,take){
 const cel=stage.querySelector('#cel'),spark=stage.querySelector('#sparks');
 const shadow=stage.querySelector('#foot-shadow');
 const start=performance.now(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 clearTimeout(stage.animationTimer);
 clearTimeout(stage.restTimer);
 stage.classList.remove('resting');
 let previous=-1;
 function frame(){
   if(!stage.isConnected)return;
   const elapsed=performance.now()-start;
   const idle=elapsed>=actingTime||take==='idle';
   if(idle){
     stage.classList.add('resting');
     spark.innerHTML='';
     relax(stage);
     return;
   }
   const t=reduced ? .55 : elapsed/actingTime%1;
   const running=!idle && (take==='visitor'||take==='encore') && t>=.14 && t<=.82;
   cel.style.visibility=shadow.style.visibility=running?'hidden':'visible';
   const seq=poses[take];
   const pose=seq[Math.floor(t*seq.length)];
   const i=pose===0?3:pose;
   if(i!==previous){
     cel.setAttribute('viewBox',[(i%4)*313.5,Math.floor(i/4)*313.5,313.5,313.5].join(' '));
     previous=i;
   }
   if(running)scuttle(spark,t,take==='encore');
   else spark.innerHTML=idle?'':effects(take,t);
   if(!reduced||!idle)stage.animationTimer=setTimeout(frame,reduced?actingTime:idle?100:40);
 }
 frame();
}
