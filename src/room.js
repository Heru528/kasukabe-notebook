// 手绘分层，造型参考用户提供的待做清单插画。
function playroom(){
 return `<svg class="room" viewBox="0 0 500 410" xmlns="http://www.w3.org/2000/svg" aria-label="小新在春日部的家">
 <defs>
 <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#9ddbef"/><stop offset="1" stop-color="#fffbd4"/></linearGradient>
 <pattern id="floor" width="115" height="42" patternUnits="userSpaceOnUse"><path d="M0 0H115M35 0V21M0 21H115M95 21V42" stroke="#dfa374" fill="none"/></pattern>
 </defs>
 <path fill="#fff1c7" d="M0 0h500v410H0z"/>
 <rect x="28" y="24" width="444" height="230" rx="7" fill="url(#sky)" stroke="#d29863" stroke-width="11"/>
 <circle cx="395" cy="85" r="33" fill="#ffe379"/>
 <path fill="white" d="M49 114q0-20 23-19q14-36 47-5q29-5 31 24zM318 108q3-14 21-15q18-32 43-3q25-5 29 18z"/>
 <path fill="#9ec7ac" d="M33 225Q80 132 187 162Q326 97 467 193V248H33"/>
 <path fill="#fff6db" d="M345 185l39-32 40 32v57h-79z"/><path stroke="#da7255" stroke-width="12" fill="none" d="M331 190l53-43 52 43"/><path fill="#9ac7cc" d="M370 191h25v24h-25z"/>
 <path fill="#7fab6c" d="M33 196q10-38 38-24q16-52 52-10q38-3 37 40q54-46 172 15q20-28 44-5q12-38 44-18q9-31 47-19v73H33"/>
 <path stroke="#fff9db" stroke-width="10" d="M250 26V249"/><rect x="9" y="245" width="482" height="15" rx="6" fill="#dc965c"/>
 <g fill="#89cdb0" stroke="#60ad92" stroke-width="3"><path id="curtain" d="M-5-5H111Q112 82 42 160L73 235Q40 253-5 241Z"/><use href="#curtain" transform="translate(500) scale(-1 1)"/></g>
 <path stroke="#ffeea9" stroke-width="15" d="M0 164l49-8M500 164l-49-8"/>
 <path fill="#f7cea0" d="M0 286h500v124H0z"/><path fill="url(#floor)" d="M0 286h500v124H0z"/>
 <ellipse cx="250" cy="348" rx="202" ry="49" fill="#ed926f"/><ellipse cx="250" cy="344" rx="203" ry="48" fill="#ffb298"/><ellipse cx="250" cy="344" rx="190" ry="41" fill="none" stroke="#fff0bd" stroke-width="3" stroke-dasharray="9 6"/>
 <ellipse id="foot-shadow" cx="250" cy="350" rx="81" ry="13" fill="#974a4638"/>
 <g id="shin" pointer-events="none">${drawShin('idle',0)}</g>
 ${loungeArt()}
 <g class="rest-hits" fill="transparent"><rect x="0" y="200" width="116" height="142" data-play="dance"/>
 <ellipse cx="205" cy="221" rx="91" ry="46" data-play="pat"/>
 <ellipse cx="213" cy="266" rx="98" ry="34" data-play="cheek"/>
 <rect x="150" y="296" width="160" height="60" data-play="feed"/>
 <rect x="310" y="230" width="173" height="120" data-play="alien"/></g>
 <g fill="transparent" class="hits"><rect x="0" y="193" width="500" height="171" data-play="dance" id="chase"/><ellipse cx="251" cy="126" rx="107" ry="61" data-play="pat"/>
 <ellipse cx="254" cy="181" rx="130" ry="49" data-play="cheek"/>
 <rect x="146" y="230" width="210" height="126" data-play="dance"/></g></svg>`;
}
