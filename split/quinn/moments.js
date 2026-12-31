// Full-screen cartoon Quinn: a wave on the way in, a thumbs up when something is finished. Tap to skip.
import './avatar.js'; import './success.js';
const { playSuccess, CSS } = window.QuinnSuccess; let now = null;
document.head.append(Object.assign(document.createElement('style'), { textContent: CSS + `#moment{position:fixed;inset:0;z-index:90;overflow:hidden;transition:opacity .4s cubic-bezier(.2,.7,.2,1);touch-action:manipulation;-webkit-user-select:none;user-select:none}#moment>div{position:absolute;left:50%;bottom:0;width:393px;height:852px;transform-origin:50% 100%}#moment .qs{overflow:visible}` }));
export function play(scene, color, text, buzz) {
  now?.(); const el = document.createElement('div'), stage = document.createElement('div'); el.id = 'moment'; el.setAttribute('aria-hidden', 'true'); el.style.background = color; el.append(stage);
  const size = () => { stage.style.transform = `translateX(-50%) scale(${Math.min(innerWidth / 393, innerHeight / 852)})`; }; size(); addEventListener('resize', size); document.body.append(el);
  if (scene !== 'welcome') { el.style.opacity = 0; void el.offsetWidth; el.style.opacity = 1; }
  let over = false; const end = () => { if (over) return; over = true; now = null; removeEventListener('resize', size); el.style.pointerEvents = 'none'; el.style.opacity = 0; setTimeout(() => { run.stop(); el.remove(); }, 420); };
  const run = playSuccess(stage, scene, { text: { ...text, bg: color }, onImpact: () => buzz?.(), onDone: end }); el.addEventListener('click', e => { e.stopPropagation(); end(); }); now = end;
}
