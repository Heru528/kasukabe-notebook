const stage=document.body;
document.querySelector('#pet').innerHTML='<ellipse id="foot-shadow" cx="250" cy="350" rx="81" ry="13" fill="#382d4022"/><g id="shin">'+drawShin()+'</g>'+loungeArt();
const tricks=['laugh','march','bite','visitor','bashful','hero','sleep','twist','puff','encore'];
let index=0,down,drag=false,returnTimer;
function play(name){
 clearTimeout(returnTimer);
 if(name==='laugh'){
   clearTimeout(stage.animationTimer);
   stage.classList.add('resting');
   window.pet.active(false);
   relax(stage,[[5,330],[4,580],[5,230],[4,680],[2,350],[3,820]]);
   return;
 }
 window.pet.active(true);
 runTake(stage,name);
 returnTimer=setTimeout(()=>window.pet.active(false),actingTime+100);
}
relax(stage);
window.pet.alien(()=>play('visitor'));
stage.onpointerdown=e=>{
 if(e.button!==0)return;
 down={x:e.screenX,y:e.screenY};drag=false;
 stage.setPointerCapture(e.pointerId);
 window.pet.grab('start');
};
stage.onpointermove=e=>{
 if(!down)return;
 if(Math.hypot(e.screenX-down.x,e.screenY-down.y)>4)drag=true;
 if(drag)window.pet.grab('move');
};
stage.onpointercancel=stage.onlostpointercapture=()=>{if(down)window.pet.grab('end');down=null;};
stage.onpointerup=e=>{
 if(!down||e.button!==0)return;
 window.pet.grab('end');down=null;
 if(!drag)play(tricks[index++%tricks.length]);
};
stage.oncontextmenu=e=>{e.preventDefault();window.pet.menu();};
