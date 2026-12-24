// A single sheet holds six individually drawn cels, shared by the window and desktop.
function loungeArt(){
 return `<g class="lounge">
 <defs><filter id="clean-edges" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncA type="linear" slope="1.12" intercept="-.09"/></feComponentTransfer></filter></defs>
 <g transform="translate(9 226) rotate(-4 57 68)" stroke="#352836" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
 <path d="M45 9L23-19M48 9L69-13" fill="none"/><circle cx="23" cy="-19" r="4" fill="#fac94d"/><circle cx="69" cy="-13" r="4" fill="#fac94d"/>
 <path fill="#754952" d="M12 94v14h15l4-14M74 94v14h15V91"/>
 <path fill="#965653" d="M9 7L49 0 99 11Q108 14 108 24V85L85 101H11Q2 101 2 90V18Q2 9 9 7"/>
 <rect x="2" y="7" width="84" height="94" rx="10" fill="#ee9664"/>
 <rect x="10" y="15" width="68" height="60" rx="10" fill="#3b3654"/>
 <rect class="screen" x="14" y="19" width="60" height="52" rx="9" fill="#87d5ec" stroke="none"/>
 <path fill="#ffde57" d="M45 25L51 38 66 40 55 50 57 63 45 56 32 63 35 50 23 40 38 38Z" stroke-width="2"/>
 <path d="M39 44v2m11-2v2" stroke-width="4"/>
 <path d="M14 84h27m-27 6h27" stroke-width="2.5"/>
 <circle cx="56" cy="87" r="5" fill="#ffda56"/><circle cx="71" cy="87" r="5" fill="#77cbaf"/>
 <path d="M93 34l9-4M93 42l9-4M93 50l9-4" stroke-width="2"/>
 </g>
 <svg class="rest-frame" x="88" y="167" width="422" height="188" overflow="hidden" viewBox="0 0 768 341.33">
 <image filter="url(#clean-edges)" href="../assets/lounge.png" width="1536" height="1024"/></svg></g>`;
}
function loungeFrame(el,index){
 el.setAttribute('viewBox',[(index%2)*768,Math.floor(index/2)*1024/3,768,1024/3].join(' '));
}
const relaxedLoop=[[5,2600],[1,150],[0,1650],[2,500],[3,850],[5,1700],[0,3400],[4,650],[5,1400],[0,3700],[1,1100],[0,2200]];
function relax(stage,sequence=relaxedLoop){
 clearTimeout(stage.restTimer);
 const cel=stage.querySelector('.rest-frame');
 let i=0;
 function next(){
   if(!stage.isConnected||!stage.classList.contains('resting'))return;
   const [index,ms]=sequence[i++];
   loungeFrame(cel,index);
   if(i===sequence.length){sequence=relaxedLoop;i=0;}
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)stage.restTimer=setTimeout(next,ms);
 }
 next();
}
