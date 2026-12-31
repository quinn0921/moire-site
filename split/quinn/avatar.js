// Cartoon Quinn, drawn as separate parts so each one can move. Stage is 440 x 560.
const C={skin:'#F8C6A4',shade:'#EDA983',cheek:'#F59A86',hair:'#96602F',hair2:'#B97F45',hairD:'#7A4B22',ink:'#1C1A24',shirt:'#2B3553',shirt2:'#3B4870',shirtD:'#212942',cream:'#FFF4DC',mouth:'#7A2230',tongue:'#F2776F',white:'#FFFFFF'};
const P={};
P.body=`<path d="M22 560C22 470 62 418 142 400L240 400C322 418 360 470 360 560Z" fill="${C.shirt}"/>
<path d="M86 560C84 524 88 500 96 480" stroke="${C.shirtD}" stroke-width="6" stroke-linecap="round" fill="none"/>
<path d="M150 330H232V404C232 430 210 452 191 470C172 452 150 430 150 404Z" fill="${C.skin}"/>
<path d="M150 330H232V386C212 410 170 410 150 386Z" fill="${C.shade}"/>
<path d="M150 380L120 408C122 432 134 456 152 472L191 466C170 446 154 416 150 380Z" fill="${C.shirt2}"/>
<path d="M232 380L262 408C260 432 248 456 230 472L191 466C212 446 228 416 232 380Z" fill="${C.shirt2}"/>
<path d="M191 468V560" stroke="${C.shirtD}" stroke-width="5"/>
<circle cx="204" cy="498" r="6" fill="${C.cream}"/><circle cx="204" cy="538" r="6" fill="${C.cream}"/>`;
P.hairback=`<path d="M92 236C74 180 82 110 128 84C190 50 270 66 292 118C306 156 304 200 290 240Z" fill="${C.hairD}"/>`;
P.face=`<ellipse cx="92" cy="238" rx="19" ry="26" fill="${C.skin}"/><path d="M86 228C94 230 97 240 92 250" stroke="${C.shade}" stroke-width="5" stroke-linecap="round" fill="none"/>
<ellipse cx="290" cy="238" rx="19" ry="26" fill="${C.skin}"/><path d="M296 228C288 230 285 240 290 250" stroke="${C.shade}" stroke-width="5" stroke-linecap="round" fill="none"/>
<path d="M95 200C95 130 130 100 191 100C252 100 287 130 287 200C287 262 285 300 262 330C246 350 220 362 191 362C162 362 136 350 120 330C97 300 95 262 95 200Z" fill="${C.skin}"/>
<ellipse cx="124" cy="286" rx="17" ry="11" fill="${C.cheek}" opacity=".55"/><ellipse cx="258" cy="286" rx="17" ry="11" fill="${C.cheek}" opacity=".55"/>
<path d="M181 262C179 274 184 279 192 279C199 279 203 276 203 271" stroke="${C.shade}" stroke-width="7" stroke-linecap="round" fill="none"/>`;
P.hair=`<path d="M98 232C86 206 80 172 88 140C84 118 98 92 120 82C132 50 172 26 214 30C244 20 290 32 304 66C324 76 332 104 322 126C332 142 326 168 312 180C310 200 302 218 291 232C284 226 283 214 284 200C286 178 282 160 270 146C246 146 222 138 204 124C176 134 146 138 124 134C112 148 106 168 105 190C105 206 104 222 98 232Z" fill="${C.hair}"/>
<path d="M122 122C132 84 172 58 222 62" stroke="${C.hair2}" stroke-width="11" stroke-linecap="round" fill="none"/>
<path d="M160 118C180 90 226 78 270 96" stroke="${C.hair2}" stroke-width="9" stroke-linecap="round" fill="none"/>
<path d="M214 114C240 104 274 110 294 136" stroke="${C.hair2}" stroke-width="8" stroke-linecap="round" fill="none"/>
<path d="M250 48C276 52 296 70 302 94" stroke="${C.hairD}" stroke-width="7" stroke-linecap="round" fill="none"/>
<path d="M306 140C308 156 306 172 299 186" stroke="${C.hairD}" stroke-width="7" stroke-linecap="round" fill="none"/>
<path d="M97 150C93 166 93 180 96 194" stroke="${C.hairD}" stroke-width="7" stroke-linecap="round" fill="none"/>`;
P.browL=`<path d="M122 186C132 175 150 173 164 179" stroke="${C.hairD}" stroke-width="10" stroke-linecap="round" fill="none"/>`;
P.browR=`<path d="M218 179C232 173 250 175 260 186" stroke="${C.hairD}" stroke-width="10" stroke-linecap="round" fill="none"/>`;
const eye=(x)=>`<ellipse cx="${x}" cy="236" rx="22" ry="24" fill="${C.white}"/><circle cx="${x+3}" cy="238" r="14.5" fill="${C.ink}"/><circle cx="${x+8}" cy="231" r="5" fill="${C.white}"/>`;
P.eyeL=eye(145);P.eyeR=eye(237);
P.happyL=`<path d="M125 244C130 224 160 224 165 244" stroke="${C.ink}" stroke-width="8.5" stroke-linecap="round" fill="none"/>`;
P.happyR=`<path d="M217 244C222 224 252 224 257 244" stroke="${C.ink}" stroke-width="8.5" stroke-linecap="round" fill="none"/>`;
P.glasses=`<circle cx="145" cy="236" r="38" fill="#FFFFFF" fill-opacity=".16" stroke="${C.ink}" stroke-width="4.5"/><circle cx="237" cy="236" r="38" fill="#FFFFFF" fill-opacity=".16" stroke="${C.ink}" stroke-width="4.5"/>
<path d="M182 229C187 222 195 222 200 229" stroke="${C.ink}" stroke-width="4.5" fill="none"/><path d="M107 231L93 226M275 231L289 226" stroke="${C.ink}" stroke-width="4.5" stroke-linecap="round" fill="none"/>`;
P.grin=`<path d="M148 296C174 304 208 304 234 296C238 296 240 299 239 303C234 327 214 340 191 340C168 340 148 327 143 303C142 299 144 296 148 296Z" fill="${C.mouth}"/><path d="M150 297C174 304 208 304 232 297L229 309C206 315 176 315 153 309Z" fill="${C.white}"/><path d="M166 332C174 322 208 322 216 332C201 342 181 342 166 332Z" fill="${C.tongue}"/>`;
P.smile=`<path d="M160 304C176 318 206 318 222 304" stroke="${C.mouth}" stroke-width="8" stroke-linecap="round" fill="none"/>`;
// thumbs-up arm
P.arm=`<path d="M304 470H394C402 498 410 530 414 560H276C284 530 296 498 304 470Z" fill="${C.shirt}"/><path d="M304 480C296 506 288 532 281 560" stroke="${C.shirtD}" stroke-width="7" fill="none"/>
<path d="M314 408H382V476H314Z" fill="${C.skin}"/><path d="M314 418C334 430 362 430 382 418V434C362 444 334 444 314 434Z" fill="${C.shade}"/>
<rect x="300" y="456" width="98" height="30" rx="13" fill="${C.shirt2}"/>
<path d="M326 332C330 312 328 292 330 268C332 246 362 242 368 264C373 286 372 306 368 326Z" fill="${C.skin}"/>
<rect x="296" y="312" width="104" height="112" rx="36" fill="${C.skin}"/>
<path d="M340 262C342 253 354 252 358 261C359 266 359 270 359 273C353 269 346 269 340 273Z" fill="#FFE3D0"/>
<g stroke="${C.shade}" stroke-width="5" fill="${C.skin}"><rect x="286" y="320" width="72" height="29" rx="14.5"/><rect x="282" y="345" width="76" height="29" rx="14.5"/><rect x="284" y="370" width="72" height="28" rx="14"/><rect x="290" y="394" width="62" height="25" rx="12.5"/></g>
<path d="M356 322C368 326 372 318 370 306" stroke="${C.shade}" stroke-width="5" stroke-linecap="round" fill="none"/>`;
// open waving hand: the forearm swings from the elbow, the hand from the wrist (363, 440)
P.forearm=`<path d="M320 470H406C414 498 422 530 426 560L436 700H270L292 560C300 530 312 498 320 470Z" fill="${C.shirt}"/><path d="M320 480C312 506 304 532 297 560" stroke="${C.shirtD}" stroke-width="7" fill="none"/>
<path d="M332 400H394V476H332Z" fill="${C.skin}"/><path d="M332 420C350 434 376 434 394 420V434C376 446 350 446 332 434Z" fill="${C.shade}"/><rect x="314" y="456" width="98" height="30" rx="13" fill="${C.shirt2}"/>`;
P.hand=`<g transform="translate(14 0)"><g stroke="${C.skin}" stroke-width="25" stroke-linecap="round"><path d="M317 350L307 288"/><path d="M340 340L336 266"/><path d="M364 340L368 270"/><path d="M385 352L397 296"/></g><path d="M318 392L288 356" stroke="${C.skin}" stroke-width="27" stroke-linecap="round"/><path d="M304 340C304 326 398 326 398 340V372C398 402 378 424 350 424C322 424 304 402 304 372Z" fill="${C.skin}"/><path d="M328 334L326 318M352 330V314M376 334L379 319" stroke="${C.shade}" stroke-width="5" stroke-linecap="round"/><path d="M322 366C338 366 346 378 344 394" stroke="${C.shade}" stroke-width="5" stroke-linecap="round" fill="none"/></g>`;
// "not a receipt": wagging finger (same wrist as the open hand), heavy lids, talking and flat mouths
P.nope=`<path d="M335 350V262" stroke="${C.skin}" stroke-width="29" stroke-linecap="round"/><path d="M320 340C320 326 412 326 412 346V374C412 404 392 424 364 424C336 424 320 404 320 374Z" fill="${C.skin}"/>
<g stroke="${C.shade}" stroke-width="5" fill="${C.skin}"><rect x="350" y="322" width="23" height="54" rx="11.5"/><rect x="371" y="325" width="22" height="51" rx="11"/><rect x="391" y="331" width="21" height="44" rx="10.5"/><path d="M322 392C318 372 332 362 346 364L380 368C394 370 394 390 380 391L356 392" stroke-linecap="round" stroke-linejoin="round"/></g>`;
P.lids=`<path d="M120 238C119 220 130 209 145 209C160 209 171 220 170 238Z" fill="${C.shade}"/><path d="M212 238C211 220 222 209 237 209C252 209 263 220 262 238Z" fill="${C.shade}"/><path d="M120 238H170M212 238H262" stroke="${C.ink}" stroke-width="5" stroke-linecap="round"/>`;
P.talk=`<path d="M164 302C176 295 206 295 218 302C221 326 208 338 191 338C174 338 161 326 164 302Z" fill="${C.mouth}"/><path d="M168 302C180 297 202 297 214 302L212 310C200 314 182 314 170 310Z" fill="${C.white}"/><path d="M175 331C182 322 200 322 207 331C198 339 184 339 175 331Z" fill="${C.tongue}"/>`;
P.flat=`<path d="M165 312H217" stroke="${C.mouth}" stroke-width="8" stroke-linecap="round"/>`;
const pose=(eyes,mouth,arm,head=0)=>`<g>${P.body}</g><g transform="rotate(${head} 191 380)">${P.hairback}${P.face}${eyes}${P.glasses}${P.browL}${P.browR}${P.hair}${mouth}</g>${arm?P.arm:''}`;
const wrap=(s,w=440,h=560)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 440 560" fill="none">${s}</svg>`;
window.QuinnAvatar={C,P,pose,wrap};
