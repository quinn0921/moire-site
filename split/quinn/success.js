// Success moments for the receipt app. Same drawings and timings as the Figma scenes S1 to S4.
// Usage: playSuccess(container, 'welcome'|'nope'|'added'|'picks'|'paid'|'sent'|'square', {onImpact, onDone}).  onImpact fires when a thumb lands: put the haptic there.
// text: {small, big, bg} changes the words and the person color. Names are escaped here, and long ones shrink to fit.
(function(root){
const {P,C}=typeof require==='function'?require('./avatar.js'):root.QuinnAvatar;
const PEOPLE={quinn:'#FFE14D',maya:'#FFA9DA',theo:'#93D8FF',jess:'#A6EC8A'};
const SCENES={
 added:{bg:'quinn',small:'Night Owl Noodles, $137.50',big:'Added!',eyes:'wink',k:.65,conf:12,end:2.2},
 nope:{bg:'quinn',small:'',big:'Go fuck yourself',big2:"that's not a receipt.",eyes:'open',wave:1,say:1,k:.75,conf:0,end:3.4},
 welcome:{bg:'quinn',small:'Good to see you',big:'Hey!',eyes:'open',wave:1,k:.6,conf:0,end:2.5},
 picks:{bg:'maya',small:'3 things, all yours',big:'Nice picks',eyes:'wink',k:.85,conf:16,end:2.7},
 paid:{bg:'maya',small:'$40.16 to Quinn',big:'Paid!',eyes:'happy',k:1,conf:30,end:3},
 sent:{bg:'quinn',small:'Tahoe has the receipt',big:'Sent!',eyes:'open',k:.85,conf:16,end:2.7},
 square:{bg:'quinn',small:'Everyone paid you back',big:'All square',eyes:'happy',two:1,k:1.05,conf:44,end:3.2}};
const spring=(b)=>{const pts=[];for(let i=0;i<=24;i++){const t=i/24,z=1-b;pts.push((1-Math.exp(-7*z*t-2*t)*Math.cos(2*Math.PI*(1+b)*t)).toFixed(3))}pts[24]=1;return 'linear('+pts.join(',')+')'};
const EZ={out:'cubic-bezier(0,0,.58,1)',io:'cubic-bezier(.42,0,.58,1)',in:'cubic-bezier(.42,0,1,1)',hold:'steps(1,end)',s:spring(.45),s2:spring(.6)};
// frames: [time, css props, easing INTO this frame]
function track(el,frames,end){const k=frames.map(([t,p],i)=>({...p,offset:Math.min(1,t/end),easing:frames[i+1]?EZ[frames[i+1][2]]||'linear':'linear'}));
 if(k[0].offset>0)k.unshift({...frames[0][1],offset:0});if(k[k.length-1].offset<1)k.push({...frames[frames.length-1][1],offset:1});
 return el.animate(k,{duration:end*1000,fill:'both'})}
function playSuccess(host,name,opt={}){
 const s={...SCENES[name],...(opt.text||{})},bg=PEOPLE[s.bg]||(/^#[0-9a-f]{3,8}$/i.test(s.bg)?s.bg:PEOPLE.quinn),T=t=>t*s.k,hit=T(1),calm=!opt.force&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 const esc=x=>String(x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const g=(k,inner,o='50% 50%')=>`<g data-k="${k}" style="transform-box:view-box;transform-origin:${o}">${inner}</g>`;
 const eyeO={L:'145px 236px',R:'237px 236px'};
 const arm=(k,m)=>g(k,(m?'<g transform="translate(382 0) scale(-1 1)">':'<g>')+`<path d="M276 556H414L430 700H250Z" fill="${C.shirt}"/>`+P.arm+'</g>','220px 280px');
 const head=P.hairback+P.face+g('eyeL',P.eyeL,eyeO.L)+g('eyeR',P.eyeR,eyeO.R)+(s.eyes==='happy'?g('happyL',P.happyL,eyeO.L):'')+(s.eyes!=='open'?g('happyR',P.happyR,eyeO.R):'')+(s.say?g('lids',P.lids,'191px 209px'):'')+P.glasses+g('brow',g('browL',P.browL,'143px 180px')+g('browR',P.browR,'239px 180px'))+g('hair',P.hair)+g('smile',P.smile,'191px 318px')+(s.say?g('talk',P.talk,'191px 300px')+g('flat',P.flat,'191px 312px'):g('grin',P.grin,'191px 318px'));
 const rays=s.two||s.wave?'':g('rays',`<path d="M317 216L308 202M349 204V187M381 216L390 202" stroke="${C.ink}" stroke-width="8" stroke-linecap="round"/>`,'349px 262px');
 let seed=7;const R=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
 const pool=Object.values(PEOPLE).filter(c=>c!==bg).concat('#fff','#111114');let conf='';const cs=[];
 for(let j=0;j<s.conf;j++){const dot=R()<.22,w=dot?12:10+R()*4,h=dot?12:24+R()*18,x=196+(j%2?1:-1)*(20+R()*165),y=190+R()*(Math.abs(x-196)>130?300:130);cs.push([x,y]);conf+=`<i data-k="c${j}" style="left:${x-w/2}px;top:${y-h/2}px;width:${w}px;height:${h}px;border-radius:${dot?9:3}px;background:${pool[j%pool.length]}"></i>`}
 const sc=s.two?.84:s.wave?.86:1,fx=s.two?36:s.wave?8:-10,fy=s.two?394:s.wave?378:308;
 host.innerHTML=`<div class="qs" style="background:${bg}"><b data-k="ink" class="c" style="background:#111114"></b><b data-k="wipe" class="c" style="background:${bg}"></b><b data-k="glow" class="glow"></b>${conf}<b data-k="ring" class="ring" style="left:${(s.two?196:fx+342*sc)-110}px;top:${fy+340*sc-110}px"></b>
 <div data-k="fig" class="fig" style="left:${fx}px;top:${fy}px;width:${440*sc}px;height:${560*sc}px"><svg viewBox="0 0 440 560" width="100%" height="100%" fill="none" style="overflow:visible"><path d="M22 556H360V1080H22Z" fill="${C.shirt}"/>${P.body}${g('head',head,'220px 280px')}${s.two?arm('armL',1):''}${s.wave?g('fore',P.forearm+g('hand',s.say?P.nope:P.hand,'363px 440px'),'363px 600px'):arm('armR')}${rays}</svg></div>
 ${s.say?`<div data-k="say" class="say"><h1 data-k="big">${esc(s.big)}</h1><h2 data-k="big2">${esc(s.big2)}</h2></div>`:`<p data-k="small">${esc(s.small)}</p><h1 data-k="big">${esc(s.big)}</h1>`}</div>`;
 const big=host.querySelector('h1'),room=357/big.offsetWidth;if(room<1&&!s.say)big.style.fontSize=Math.floor(64*room)+'px';
 const $=k=>host.querySelector(`[data-k="${k}"]`),a=[],E=s.end,tr=(k,f)=>{const e=$(k);if(e)a.push(track(e,f,E))};
 const S=v=>({scale:String(v)}),Y=v=>({translate:`0 ${v}px`}),RT=v=>({rotate:`${-v}deg`}),O=v=>({opacity:v});
 if(s.wave){$('ink').remove();$('wipe').remove();$('ring').remove()}
 else{tr('ink',[[0,S(.03)],[T(.34),S(1),'io']]);tr('wipe',[[T(.16),S(.001)],[T(.55),S(1),'io']])}
 tr('glow',[[T(.45),S(.001)],[T(.95),S(.85),'out'],[hit+.02,S(.85)],[hit+.5,S(1),'s']]);
 tr('fig',[[T(.35),Y(620)],[T(.85),Y(0),'s']]);
 tr('head',[[T(.35),RT(-7)],[T(.8),RT(2),'out'],[hit,RT(5),'out'],[hit+.45,RT(3),'s'],[E,RT(1),'io']]);
 tr('hair',[[T(.35),Y(12)],[T(.72),Y(-9),'out'],[T(1.05),Y(0),'s2']]);
 tr('brow',s.say?[[hit-.15,Y(0)],[hit+.02,Y(14),'out']]:[[hit-.08,Y(0)],[hit+.04,Y(-12),'out'],[hit+.5,Y(-3),'io']]);
 if(!s.wave)for(const k of ['eyeL','eyeR'])tr(k,[[T(.72),{scale:'1 1'}],[T(.77),{scale:'1 .06'},'in'],[T(.84),{scale:'1 1'},'out']]);
 const swap=(x,y)=>{tr(x,[[0,O(1)],[hit-.02,O(0),'hold']]);tr(y,[[0,O(0)],[hit-.02,O(1),'hold']]);tr(y,[[hit-.02,S(.7)],[hit+.35,S(1),'s2']])};
 if(s.eyes!=='open')swap('eyeR','happyR');if(s.eyes==='happy')swap('eyeL','happyL');if(!s.say)swap('smile','grin');
 if(s.say){const t0=T(.72);tr('fore',[[t0-.2,{rotate:'70deg',translate:'0 260px'}],[hit,{rotate:'-3deg',translate:'0 -8px'},'out'],[hit+.35,{rotate:'0deg',translate:'0 0'},'s']]);
  const w=[[t0-.2,RT(-30)],[hit,RT(6),'out']];[-10,10,-10,10,-10,0].forEach((v,i)=>w.push([hit+.2*(i+1),RT(v),'io']));tr('hand',w);
  tr('lids',[[0,O(0)],[hit-.15,O(1),'hold']]);tr('lids',[[hit-.15,{scale:'1 .2'}],[hit+.05,{scale:'1 1'},'out']]);
  tr('smile',[[0,O(1)],[hit-.1,O(0),'hold']]);tr('talk',[[0,O(0)],[hit-.1,O(1),'hold'],[hit+1.3,O(0),'hold']]);tr('flat',[[0,O(0)],[hit+1.3,O(1),'hold']]);
  tr('talk',[[hit-.1,{scale:'1 .4'}],...[1,.35,.9,.4,1,.35,.85,.4,1,.4].map((v,i)=>[hit+.03+i*.125,{scale:'1 '+v},'io'])]);
  tr('browR',[[hit+1.45,Y(0)],[hit+1.6,Y(-13),'out']]);
  tr('say',[[hit-.05,S(.2)],[hit+.4,S(1),'s']]);tr('say',[[0,O(0)],[hit-.05,O(1),'hold']]);
  tr('big2',[[hit+.55,S(.5)],[hit+.9,S(1),'s']]);tr('big2',[[0,O(0)],[hit+.55,O(1),'hold']]);}
 else if(s.wave){tr('fore',[[.36,{rotate:'70deg',translate:'0 260px'}],[hit,{rotate:'-3deg',translate:'0 -8px'},'out'],[hit+.35,{rotate:'0deg',translate:'0 0'},'s']]);
  const w=[[.36,RT(-30)],[hit,RT(4),'out']];[-9,11,-9,11,-9,0].forEach((v,i)=>w.push([hit+.2*(i+1),RT(v),'io']));tr('hand',w);
  for(const k of ['eyeL','eyeR'])tr(k,[[1.5,{scale:'1 1'}],[1.56,{scale:'1 .06'},'in'],[1.64,{scale:'1 1'},'out']])}
 else for(const [k,d,dl] of [['armR',1,0],['armL',-1,.16]]){tr(k,[[T(.72)+dl,RT(-75*d)],[hit+dl,RT(7*d),'in'],[hit+.4+dl,RT(0),'s2'],[hit+.62+dl,RT(-5*d),'io'],[hit+.9+dl,RT(0),'s']]);tr(k,[[T(.72)+dl,Y(330)],[hit+dl,Y(-14),'out'],[hit+.4+dl,Y(0),'s2']])}
 tr('rays',[[hit,S(.3)],[hit+.4,S(1),'s2']]);tr('rays',[[0,O(0)],[hit+.1,O(1),'hold']]);
 tr('ring',[[hit-.02,S(.2)],[hit+.55,S(2.1),'out']]);tr('ring',[[0,O(0)],[hit-.02,O(1),'hold'],[hit+.5,O(0),'out']]);
 if(!s.say)tr('big',[[hit,S(.3)],[hit+.5,S(1),'s']]);if(!s.say)tr('big',[[0,O(0)],[hit,O(1),'hold']]);tr('small',[[hit+.12,Y(14)],[hit+.5,Y(0),'out']]);tr('small',[[hit+.12,O(0)],[hit+.4,O(1),'out']]);
 cs.forEach(([x,y],j)=>{const d=R()*.1,sp=(R()-.5)*500,t0=hit+d,t1=t0+.55,rest=(R()-.5)*130,dr=(R()-.5)*50;tr('c'+j,[[t0,{translate:`${196-x}px ${560-y}px`}],[t1,{translate:'0 0'},'out'],[t1+1.2,{translate:`${dr}px ${900-y}px`},'in']]);tr('c'+j,[[t0,RT(-sp)],[t1,RT(rest),'out'],[t1+1.2,RT(rest+sp),'io']]);tr('c'+j,[[0,O(0)],[t0,O(1),'hold']])});
 if(calm)a.forEach(x=>{x.pause();x.currentTime=(hit+.9)*1000}); // no movement: just the finished pose
 const tm=[];if(!opt.manual){tm.push(setTimeout(()=>opt.onImpact&&opt.onImpact(1),calm?0:hit*1000));if(s.two)tm.push(setTimeout(()=>opt.onImpact&&opt.onImpact(2),calm?160:(hit+.16)*1000));tm.push(setTimeout(()=>opt.onDone&&opt.onDone(),(E-.4)*1000))}
 return {animations:a,duration:E,impact:hit,stop(){tm.forEach(clearTimeout);a.forEach(x=>x.cancel());host.innerHTML=''}};
}
const CSS=`.qs{position:relative;width:393px;height:852px;overflow:hidden;font-family:Inter,-apple-system,system-ui,sans-serif;color:#111114}.qs>*{position:absolute}.qs .c{width:1800px;height:1800px;left:-704px;top:-111px;border-radius:50%}.qs .glow{width:520px;height:520px;left:-64px;top:340px;border-radius:50%;background:#fff;opacity:.45}.qs .ring{box-sizing:border-box;width:220px;height:220px;border:12px solid #fff;border-radius:50%}.qs p{left:22px;top:72px;margin:0;font:600 17px/22px Inter,-apple-system,system-ui,sans-serif}.qs h1{left:18px;top:94px;margin:0;font:700 64px/68px Inter,-apple-system,system-ui,sans-serif;letter-spacing:-.04em;white-space:nowrap}.qs .say{left:18px;top:120px;width:357px;height:168px;box-sizing:border-box;padding:34px 0 0;border-radius:36px;background:#fff;text-align:center;transform-origin:50% 118%}.qs .say:after{content:'';position:absolute;left:150px;bottom:-26px;border:14px solid transparent;border-top:27px solid #fff;border-bottom:0;border-left-width:20px;border-right-width:20px}.qs .say h1{position:static;font-size:41px;line-height:50px}.qs .say h2{margin:0;font:600 27px/40px Inter,-apple-system,system-ui,sans-serif;letter-spacing:-.02em}`;
const api={playSuccess,SCENES,CSS};if(typeof module!=='undefined')module.exports=api;else Object.assign(root,{QuinnSuccess:api});
})(typeof window!=='undefined'?window:globalThis);
