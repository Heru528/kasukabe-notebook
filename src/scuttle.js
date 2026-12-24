// Rear view with the head tucked away. Each planted shoe stays in place during its half-stride.
function scuttle(actor,t,reverse){
 const u=(t-.14)/.68;
 const p=Math.max(0,Math.min(1,u));
 const dir=reverse?-1:1;
 const distance=dir*125*Math.sin(p*2*Math.PI);
 const cycle=distance/22*Math.PI;
 const swing=Math.sin(cycle), tilt=10*swing;
 const bounce=5*Math.abs(swing);
 const x=250+distance, y=350-bounce;
 function shoe(side){
   const lift=18*Math.max(0,side*swing);
   const shift=side*11*Math.cos(cycle);
   return `<g transform="translate(${side*34+shift} ${bounce-lift}) rotate(${side*lift} 0 -14)">
     <path fill="#ffc6a3" d="M-13-57L-9-14H9L15-56Z"/>
     <path fill="#fffcf5" d="M-10-28Q0-24 10-28L9-9H-9Z"/>
     <path fill="#ffdc54" d="M-9-15Q-17-9-15-2Q0 2 15-2Q18-10 9-15Z"/>
     <path d="M-14-6Q0-3 14-6" fill="none" stroke-width="1.6"/>
    </g>`;
 }
 function hand(s){
   return `<g transform="scale(${s} 1) rotate(${s*tilt} 51 -72)">
     <path fill="#ffc6a3" d="M48-80Q76-81 92-100Q91-115 97-111L100-105Q110-120 112-112L108-105Q127-112 120-101L112-98Q125-94 117-91L103-92Q79-59 49-56Z"/>
     <path fill="#eb3b3b" d="M44-87L73-93L85-67L55-54Z"/>
   </g>`;
 }
 const lean=dir*Math.cos(2*Math.PI*p);
 actor.innerHTML=`<ellipse cx="${x}" cy="351" rx="62" ry="9" fill="#984b4233"/>
 <g transform="translate(${x} ${y})" stroke="#301c1a" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round">
 ${shoe(-1)}${shoe(1)}
 <g transform="rotate(${tilt} 0 -77)">
 ${hand(-1)}${hand(1)}
 <path fill="#f23c39" d="M-64-87Q-65-117-29-128Q0-138 33-126Q65-117 65-83L54-66H-49Z"/>
 <path fill="#ffec66" d="M-65-75C-75-115-36-137 0-125C40-137 78-109 65-72L63-44Q41-35 9-41L1-57L-8-41Q-41-36-64-44Z"/>
 <path fill="#f3be3c" stroke="none" d="M-62-55Q-31-43 0-64Q34-43 62-56L61-46Q41-38 11-43L1-60L-10-43Q-46-40-62-46Z"/>
 <path d="M-1-123Q-9-110-3-99M-64-55Q-37-46-15-55M16-55Q42-45 63-55" fill="none" stroke="#ba702d" stroke-width="2"/>
 </g>
 <g transform="scale(${lean<0?-1:1} 1)" fill="none" stroke="#fff9e7" stroke-width="5">
 <path d="M-95-54h-32m26 16h-44m37 16h-14"/>
 <path d="M-72-120q-16 7-20 24m-1-29q-11 6-15 15" stroke="#ce633e" stroke-width="3"/>
 </g></g>`;
}
