import { total, subtotal, soFar, shares, balances, transfers, paidState, sum } from './math.js';
import { shrink, jpeg, readReceipt, warm } from './read.js?v=5';
import { play } from './quinn/moments.js';

const $ = (s, r = document) => r.querySelector(s), app = $('#app'), sheetEl = $('#sheet'), root = document.documentElement;
const Q = new URLSearchParams(location.search), G = Q.get('g') || '';
const KEY = 'split:' + G, IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let token = G ? localStorage.getItem(KEY) : '', S = null, draft = null, photo = null, busy = false, shown = '', printing = '';
root.style.setProperty('--zig', ['0 0', '100% 0', ...Array.from({ length: 61 }, (_, i) => `${100 - i * 100 / 60}% ${i % 2 ? 100 : 0}%`)].join(','));

/* ---------- small helpers ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const money = c => (c < 0 ? '-' : '') + '$' + (Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = c => (c / 100).toFixed(2);
const cents = s => { const m = String(s).replace(/[^\d.,-]/g, '').replace(/,(?=\d{1,2}$)/, '.').replace(/,/g, ''); const n = Math.round(parseFloat(m) * 100); return Number.isFinite(n) ? n : 0; };
const P = { group: '<circle cx="9" cy="8" r="3.4"/><path d="M2.500 20c.3-4 2.900-6.300 6.500-6.300s6.200 2.300 6.500 6.300"/><path d="M15.500 4.900a3.400 3.400 0 0 1 0 6.200"/><path d="M18.300 14.300c2 .9 3.100 2.900 3.300 5.700"/>',
  camera: '<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"/><circle cx="12" cy="13" r="3"/>',
  left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>', check: '<path d="M20 6 9 17l-5-5"/>', x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  share: '<path d="M12 2v13"/><path d="m16 6-4-4-4 4"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>', dots: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>' };
const ico = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
const M = id => S.members.find(m => m.id === id) || { id, name: 'Someone', color: '#ddd', phone: '' };
const me = () => M(S.me), R = id => S.receipts.find(r => r.id === id);
const nm = id => id === S.me ? 'You' : M(id).name;
const av = (m, c = '', extra = '') => `<span class="av ${c}" style="--c:${esc(m.color)}" ${extra || 'aria-hidden="true"'}>${esc([...m.name][0]?.toUpperCase() || '?')}</span>`;
/* Tappable things are role=button so an invisible iOS switch can sit inside them (see haptics). data-nt = no tick. */
const btn = (a, label, cls = 'k', x = '') => `<div class="btn ${cls}" role="button" tabindex="0" data-a="${a}" ${x}>${label}</div>`;
const icb = (a, i, label) => `<div class="ic" role="button" tabindex="0" data-a="${a}" aria-label="${label}">${ico(i)}</div>`;
const nav = (mid = '', right = '<span style="width:44px"></span>') => `<div class="nav">${icb('back', 'left', 'Back')}<div class="mid">${esc(mid)}</div>${right}</div>`;
const day = d => { const [y, m, n] = d.split('-').map(Number); return new Date(y, m - 1, n).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); };
const list = a => a.length < 3 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const link = r => `${location.origin}${location.pathname}?g=${G}${r ? '&r=' + r : ''}`;
let tt; const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 2600); };

/* ---------- haptics ----------
   Android: navigator.vibrate. iPhone: Safari has no vibration call, but a real tap on a native switch ticks (iOS 17.4+).
   So an invisible native switch is laid over each tappable thing. WebKit stops a scroll that begins on a switch,
   which is why receipt lines only use the full width when the page fits the screen without scrolling. */
const SWITCH = IOS && 'switch' in HTMLInputElement.prototype;
function hap(el = document) {
  if (!SWITCH) return;
  for (const b of el.querySelectorAll('[role=button][data-a]:not([data-nt]):not([aria-disabled=true])')) if (!b.querySelector('.hx')) {
    const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.className = 'hx'; i.tabIndex = -1; i.setAttribute('aria-hidden', 'true'); b.append(i);
  }
  requestAnimationFrame(() => document.body.classList.toggle('fits', root.scrollHeight <= innerHeight + 2));
}
const buzz = (p = 8) => { if (!SWITCH) navigator.vibrate?.(p); };

/* ---------- server ---------- */
async function api(body, opt = {}) {
  let res; try { res = await fetch(`api.php?g=${encodeURIComponent(G)}${opt.q || ''}`, { method: 'POST', headers: { 'X-Me': token || '' }, body: opt.raw || JSON.stringify(body) }); }
  catch { throw new Error('No connection. Try again.'); }
  const j = await res.json().catch(() => ({ error: 'Something went wrong. Try again.' }));
  if (!res.ok) throw Object.assign(new Error(j.error), { status: res.status });
  return j;
}
// Changes go out one at a time, in the order they were tapped. Item taps queue up, so quick tapping on a slow
// connection never loses one, and each reply is laid under the taps still on their way.
let chain = Promise.resolve(), queued = 0, solo = false; const taps = new Map();
const settle = s => { for (const [k, { on, all }] of taps) { const [r, i] = k.split(':'), it = s.receipts.find(x => x.id === r)?.items.find(x => x.id === i); if (it && all) { it.all = on; it.who = on ? s.members.map(m => m.id) : []; } else if (it) it.who = [...it.who.filter(w => w !== s.me), ...(on ? [s.me] : [])]; } return s; };
function act(body, opt) {
  const tap = body?.op === 'claim' || body?.op === 'everyone', k = tap && `${body.r}:${body.i}`, mark = { on: body?.on, all: body?.op === 'everyone' };
  if (solo) return Promise.resolve(null);
  if (tap) taps.set(k, mark); else solo = true;
  queued++; busy = true;
  const run = chain.then(async () => {
    const landed = () => { if (tap && taps.get(k) === mark) taps.delete(k); };
    try { const s = await api(body, opt); landed(); return S = settle(s); }
    catch (e) { landed(); toast(e.message); await pull(true).catch(() => {}); return null; }
    finally { if (!tap) solo = false; busy = --queued > 0; }
  });
  chain = run; return run;
}
async function pull(force) {
  if (!token || (busy && !force)) return; const s = await api({ op: 'state', rev: force ? 0 : S?.rev || 0 });
  if (s.same || (busy && !force) || (S && s.rev < S.rev)) return; const old = S; S = settle(s); refresh(old);
}
setInterval(() => { if (!document.hidden && S) pull().catch(() => {}); }, 3500);
document.addEventListener('visibilitychange', () => { if (!document.hidden && S) pull().catch(() => {}); });

/* ---------- pages ---------- */
const receiptHead = r => `<div class="rh"><b>${esc(r.store)}</b><span class="mut">${esc(day(r.date))}</span></div><div class="dash"></div>`;
const hlSvg = c => `<svg viewBox="0 0 100 32" preserveAspectRatio="none"><path fill="${esc(c)}" d="M.8 2.2C30 .6 70 2.6 99.500 1.200 100 9 99.200 14 99.700 20 100 25 99.500 28 99.100 30.400 65 31.800 35 29.400.4 30.900 0 24 .9 19 .3 13 0 8 .5 5 .8 2.200Z"/></svg>`;
const segs = who => who.map((w, k) => `<i data-w="${esc(w)}" style="left:${k * 100 / who.length}%;width:${100 / who.length}%">${hlSvg(M(w).color)}</i>`).join('');
const whoAv = who => who.length ? who.slice(0, 5).map(w => av(M(w), 'sm')).join('') : '<span class="open"></span>';
const line = (r, i, tap) => { const mine = i.who.includes(S.me);
  return `<div class="li" data-i="${esc(i.id)}" ${tap ? `role="button" tabindex="0" data-a="claim" aria-pressed="${mine}"` : ''} aria-label="${esc(`${i.name}, ${money(i.cents)}, ${i.who.length ? list(i.who.map(nm)) : 'nobody yet'}`)}"><span class="hl">${segs(i.who)}</span><span class="n">${esc(i.name)}</span><span class="who">${i.all ? `<b class="allof">${i.who.length < S.members.length ? `All but ${S.members.length - i.who.length}` : 'All'}</b>` : whoAv(i.who)}</span><span class="p">${num(i.cents)}</span>${tap ? `<span class="ev ${i.all ? 'on' : ''}" role="button" tabindex="0" data-a="everyone1" aria-pressed="${!!i.all}" aria-label="Split ${esc(i.name)} with everyone">${ico('group')}</span>` : ''}</div>`; };
const hasAll = r => r.all || r.items.some(i => i.all);
const extras = r => [['Tax', r.tax], ['Tip', r.tip], [r.other < 0 ? 'Discount' : 'Fees', r.other]].filter(x => x[1]);
const totals = rows => rows.map(([a, b, t]) => `<div class="tl ${t ? 't' : ''}"><span>${esc(a)}</span><span>${num(b)}</span></div>`).join('');
const paper = (r, tap) => `<div class="rc ${printing === r.id ? 'print' : ''}" data-paper="${esc(r.id)}"><div class="pp">${receiptHead(r)}${r.items.map(i => line(r, i, tap)).join('')}<div class="dash"></div>${totals([...extras(r), ['Total', total(r), 1]])}</div></div>`;
const frac = n => ({ 1: '', 2: ', half' }[n] ?? `, 1/${n}`);
const myPaper = (r, m, amt) => { const mine = r.items.filter(i => i.who.includes(m)), s = subtotal(r), w = sum(mine.map(i => i.cents / i.who.length)), it = mine.map(i => Math.round(i.cents / i.who.length)), ex = extras(r).map(([a, b]) => [a, Math.round(b * w / s)]);
  const off = amt - sum(it) - sum(ex.map(x => x[1])); if (ex.length) ex.at(-1)[1] += off; else if (it.length) it[it.length - 1] += off;
  return `<div class="rc" data-paper="${esc(r.id)}"><div class="pp">${receiptHead(r)}${mine.map((i, k) => `<div class="li"><span class="n">${esc(i.name + frac(i.who.length))}</span><span class="p">${num(it[k])}</span></div>`).join('')}<div class="dash"></div>${totals([...ex, [m === S.me ? 'You' : M(m).name, amt, 1]])}</div></div>`; };
/** Someone paid, and then the split changed because people joined or stepped out. */
const gap = (r, m) => { const p = S.payments.find(x => x.r === r.id && x.from === m); return p ? p.cents - (shares(r)[m] || 0) : 0; };
const gapNote = (r, m) => { const g = gap(r, m), p = S.payments.find(x => x.r === r.id && x.from === m); return !g ? '' : `<p class="sub" style="margin-bottom:12px">You paid ${money(p.cents)}. The split changed since, so ${g > 0 ? `${money(g)} comes back to you` : `you owe ${money(-g)} more`} in Settle up.</p>`; };
const rrow = r => { const f = r.final ? shares(r)[S.me] || 0 : 0, left = r.items.filter(i => !i.who.length).length;
  const st = r.final ? `Your part ${money(f)}` : !r.done.includes(S.me) ? 'Tap what you had' : left ? `${plural(left, 'item')} left` : 'Waiting on others';
  return `<div class="row" role="button" tabindex="0" data-a="open" data-r="${esc(r.id)}">${av(M(r.payer))}<span class="g"><span class="b">${esc(r.store)}</span><span class="small mut">${esc(nm(r.payer))} paid</span></span><span class="r"><span class="b">${money(total(r))}</span><span class="small ${r.final ? 'mut' : 'b'}">${st}</span></span></div>`; };
const newest = () => [...S.receipts].sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
const snap = sm => `<div class="snap ${sm ? 'sm' : ''}"><label class="shot"><span>${ico('camera')}</span><input type="file" accept="image/*" id="file" aria-label="Snap a receipt"></label>${sm ? '<p class="b">Snap a receipt</p>' : '<h2>Snap a receipt</h2>'}<div class="btn" role="button" tabindex="0" data-a="expense">Add an expense without a receipt</div></div>`;

const V = {
  broken: () => `<h1>This link isn't complete</h1><p class="sub">Ask whoever sent it to share the group link again.</p>`,
  start: () => `<h1>Start a group</h1><form data-f="create"><label class="fld"><span>Group name</span><input name="name" maxlength="30" required placeholder="Tahoe"></label><div style="height:16px"></div><button class="btn k">Create group</button></form>`,
  join: p => `<h1>Join ${esc(p.name)}</h1><p class="sub">Split receipts by tapping what you had.</p>
    <form data-f="join" style="margin-top:12px"><label class="fld"><span>Name</span><input name="name" autocomplete="given-name" autocapitalize="words" maxlength="24" required></label>
    <label class="fld"><span>Number</span><input name="phone" type="tel" autocomplete="tel" inputmode="tel" required></label>
    <p class="small sub">Only people in this group can see your number.</p><div style="height:20px"></div><button class="btn k">Join</button></form>
    ${p.names.length ? `<div class="st" style="margin-top:28px">${p.names.map(m => `<span>${av(m)}${esc(m.name)}</span>`).join('')}</div>` : ''}`,
  home: () => { const b = balances(S)[S.me].net, rs = newest(), open = rs.filter(r => !r.final), top = [...open, ...rs.filter(r => r.final)].slice(0, Math.max(3, open.length)), T = transfers(S);
    return `<div class="nav"><div class="left"><h2 role="button" tabindex="0" data-a="people">${esc(S.name)}</h2></div><div class="avs" role="button" tabindex="0" data-a="people" aria-label="People in the group">${S.members.slice(0, 5).map(m => av(m)).join('')}</div></div>
    <p class="b" style="margin:20px 6px 0">${b > 0 ? "You're owed" : b < 0 ? 'You owe' : "You're even"}</p><p class="amount" data-n="${Math.abs(b)}">${money(Math.abs(b))}</p>
    ${T.length ? btn('go', 'Settle up', 'k', 'data-to="/settle" style="margin-top:14px"') : ''}
    ${S.members.length < 2 ? btn('share', ico('share') + 'Invite your friends', 'k', 'data-nt style="margin-top:14px"') : ''}
    ${top.length ? `<div class="card">${top.map(rrow).join('')}${rs.length > top.length ? `<div class="row rule b" style="min-height:56px" role="button" tabindex="0" data-a="go" data-to="/receipts"><span class="g">See all ${rs.length} receipts</span>${ico('right')}</div>` : ''}</div>` : ''}
    ${snap(top.length > 0)}`; },
  receipts: who => { const rs = newest().filter(r => !who || r.payer === who), days = [...new Set(rs.map(r => r.date))];
    return `${nav()}<h1>All receipts</h1><div class="pick" role="radiogroup" aria-label="Paid by"><span class="b">Paid by</span><div class="btn s ${who ? 'w' : 'k'}" style="min-height:40px" role="button" tabindex="0" data-a="filter" data-m="">Anyone</div>${S.members.map(m => `<span class="av" style="--c:${esc(m.color)}" role="button" tabindex="0" data-a="filter" data-m="${esc(m.id)}" aria-checked="${m.id === who}" aria-label="${esc(m.name)}">${esc([...m.name][0].toUpperCase())}</span>`).join('')}</div>
    ${rs.length ? `<div class="card">${days.map(d => `<p class="small b mut day">${esc(day(d))}</p>${rs.filter(r => r.date === d).map(rrow).join('')}`).join('')}</div><p class="small b" style="text-align:center;margin-top:18px">${money(sum(rs.map(total)))} across ${plural(rs.length, 'receipt')}</p>` : '<p class="sub">Nothing here yet.</p>'}`; },
  reading: url => `${nav()}<h1>Reading the receipt</h1><div class="scan"><img src="${url}" alt="Your receipt"></div><div class="prog"><i></i></div><p class="sub small" id="doing">One moment.</p>`,
  edit: () => { const d = draft, t = total(d), off = d.printed && Math.abs(t - d.printed) > 1 && Math.abs(t - d.tip - d.printed) > 1;
    return `${nav()}<h1>${d.id ? 'Edit the receipt' : 'Check the receipt'}</h1>${d.note ? `<p class="sub">${esc(d.note)}</p>` : ''}
    <div class="rc ${d.fresh ? 'print' : ''}"><div class="pp"><div class="rh"><input data-k="store" value="${esc(d.store)}" placeholder="Where was it?" aria-label="Place" maxlength="50"><input data-k="date" type="date" value="${esc(d.date)}" aria-label="Date"></div><div class="dash"></div>
    ${d.items.map((i, k) => `<div class="ed ${i.cents ? '' : 'bad'}"><input class="en" data-n="${k}" value="${esc(i.name)}" placeholder="Item" aria-label="Item ${k + 1}" maxlength="60"><input class="ep" data-p="${k}" value="${i.cents ? num(i.cents) : ''}" placeholder="0.00" inputmode="decimal" aria-label="Price ${k + 1}"><div class="x" role="button" tabindex="0" data-a="del" data-k="${k}" aria-label="Remove ${esc(i.name || 'item')}">${ico('x')}</div></div>`).join('')}
    ${btn('addrow', 'Add an item', 'f s', 'style="margin:8px auto 4px;font-family:var(--sans);font-size:15px"')}<div class="dash"></div>
    ${[['tax', 'Tax'], ['tip', 'Tip'], ['other', 'Fees or discount']].map(([k, l]) => `<label class="ed ex"><span class="en">${l}</span><input class="ep" data-e="${k}" value="${d[k] ? num(d[k]) : ''}" placeholder="0.00" inputmode="${k === 'other' ? 'text' : 'decimal'}"></label>`).join('')}</div></div>
    ${d.photo ? btn('photo', 'Look at the photo', '', 'style="margin-top:6px"') : ''}
    <div class="pick" role="radiogroup" aria-label="Who paid"><span class="b">Who paid?</span>${S.members.map(m => `<span class="av" style="--c:${esc(m.color)}" role="button" tabindex="0" data-a="payer" data-m="${esc(m.id)}" aria-checked="${m.id === d.payer}" aria-label="${esc(m.name)}">${esc([...m.name][0].toUpperCase())}</span>`).join('')}</div><p class="small sub">${esc(M(d.payer).name)} paid.</p>
    <div class="seg" role="radiogroup" aria-label="How to split">${[[0, 'Tap what you had'], [1, 'Split evenly']].map(([v, l]) => `<div role="button" tabindex="0" data-a="mode" data-v="${v}" aria-checked="${!!v === d.even}">${l}</div>`).join('')}</div>
    ${d.even ? `<div class="pick ${d.all ? 'off' : ''}" role="group" aria-label="Who is splitting"><span class="b">Between</span>${S.members.map(m => `<span class="av" style="--c:${esc(m.color)};${d.people.includes(m.id) ? '' : 'opacity:.4'}" role="button" tabindex="0" data-a="person" data-m="${esc(m.id)}" aria-disabled="${!!d.all}" aria-checked="${d.people.includes(m.id)}" aria-label="${esc(m.name)}">${esc([...m.name][0].toUpperCase())}</span>`).join('')}</div>${wholeGroup(d)}` : ''}
    <div class="panel"><span class="g"><small id="note">${panelNote(d, off, t)}</small><b id="tot">${money(t)}</b></span>${btn('save', d.id ? 'Save' : 'Looks right', '')}</div>`; },
  expense: () => { const d = draft, who = d.people.length, c = d.items[0].cents;
    return `${nav()}<h1>${d.id ? 'Edit the expense' : 'New expense'}</h1>
    <label class="fld" style="margin-top:20px"><span>What for</span><input data-x="name" value="${esc(d.items[0].name)}" placeholder="Airbnb" maxlength="50" autocapitalize="sentences" enterkeyhint="next"></label>
    <label class="fld"><span>Amount</span><input data-x="amt" value="${c ? num(c) : ''}" placeholder="$0.00" inputmode="decimal"></label>
    <label class="fld"><span>Date</span><input data-x="date" type="date" value="${esc(d.date)}"></label>
    <p class="b" style="margin:24px 6px 0">Who paid?</p><div class="chips" role="radiogroup" aria-label="Who paid">${S.members.map(m => chip(m, 'payer', m.id === d.payer)).join('')}</div>
    <p class="b" style="margin:24px 6px 0">Who's paying for it?</p><div class="chips ${d.all ? 'off' : ''}" role="group" aria-label="Who's paying for it">${S.members.map(m => chip(m, 'person', d.people.includes(m.id), d.all)).join('')}</div>${wholeGroup(d)}
    ${S.members.length > 1 ? '' : btn('share', ico('share') + 'Invite friends', 'w', 'data-nt style="margin-top:14px"')}
    <div class="panel"><span class="g"><small id="note">${eachNote(d)}</small><b id="tot">${c && who ? money(Math.round(c / who)) : '$0.00'}</b></span>${btn('save', d.id ? 'Save' : 'Add it', '')}</div>`; },
  receipt: r => { const mineToRun = r.payer === S.me || r.by === S.me, menu = mineToRun || r.photo ? icb('menu', 'dots', 'More') : undefined;
    if (!r.final) { const done = r.done.includes(S.me), amt = soFar(r, S.me), left = r.items.filter(i => !i.who.length && i.cents), wait = S.members.filter(m => !r.done.includes(m.id) && m.id !== S.me), all = !wait.length && done;
      return `${nav('', menu)}<h1>${done && all && left.length ? `${plural(left.length, 'item')} left` : 'Tap what you had'}</h1>${done && left.length && all ? `<p class="sub">Everyone's done picking, and nobody claimed ${left.length === 1 ? esc(left[0].name) : 'these'}.</p>` : ''}
      ${!done && !hasAll(r) ? `<p class="sub tip">${ico('group')}<span>splits an item with everyone, even people who join later.</span></p>` : ''}
      ${paper(r, !done)}<div class="st">${S.members.map(m => `<span>${av(m, 'sm')}${r.done.includes(m.id) ? `${esc(nm(m.id))}${ico('check')}` : `<b class="b">${esc(nm(m.id))}</b>`}</span>`).join('')}</div>
      <div class="stack" style="margin-top:20px">${mineToRun && done && left.length && all ? btn('close', `Split ${left.length === 1 ? 'it' : 'them'} evenly`, 'k', 'data-m="split"') + btn('close', `I'll take ${left.length === 1 ? 'it' : 'them'}`, 'w', 'data-m="me"') : ''}
      ${btn('share', ico('share') + (S.members.length < 2 ? 'Text your friends the link' : 'Text the group'), mineToRun && done && left.length && all ? '' : 'w', `data-nt data-r="${esc(r.id)}"`)}
      ${mineToRun && done && !all ? btn('finish', 'Finish without waiting', '') : ''}</div>
      <div class="panel"><span class="g"><small id="note">${done ? (wait.length ? `Waiting on ${esc(list(wait.map(m => m.name)))}` : left.length ? 'Your share so far' : 'All claimed') : amt ? 'You, with tax and tip' : 'Nothing picked yet'}</small><b data-n="${amt}" id="tot">${money(amt)}</b></span>${done ? btn('done', 'Change', 'q', 'data-on=""') : btn('done', amt ? 'Done' : 'I had nothing', amt ? '' : 'q', 'data-on="1"')}</div>`; }
    const sh = shares(r), mine = sh[S.me] || 0, st = m => paidState(S, r, m), others = Object.keys(sh).filter(m => m !== r.payer && sh[m]);
    if (r.payer !== S.me && mine) { const p = st(S.me);
      return `${nav('', menu)}<p class="b" style="margin:16px 6px 0">${p ? `Thanks, ${esc(me().name)}` : `You owe ${esc(M(r.payer).name)}`}</p><p class="amount" ${p ? '' : `data-n="${mine}"`}>${p ? 'All paid' : money(mine)}</p>
      ${gapNote(r, S.me)}
      <div class="pr">${myPaper(r, S.me, mine)}${p ? `<div class="stamp ${stampNow === r.id ? 'now' : ''}">PAID</div>` : ''}</div>
      <div class="stack push">${p ? btn('go', 'See the group', 'k', 'data-to="/"') : btn('pay', `Pay ${esc(M(r.payer).name)}`, 'k', `data-m="${esc(r.payer)}" data-c="${mine}" data-r="${esc(r.id)}"`)}${r.plain ? '' : btn('whole', 'See the whole receipt', '', `data-r="${esc(r.id)}"`)}${p || !hasAll(r) ? '' : btn('out', r.plain ? "I wasn't in on this" : 'Take me out of the shared items', '', 'data-on="1"')}</div>`; }
    const due = sum(others.filter(m => !st(m)).map(m => sh[m])), iPaid = r.payer === S.me;
    return `${nav(r.store, menu)}<p class="amount" style="margin-top:20px" data-n="${iPaid ? due : total(r)}">${money(iPaid ? due : total(r))}</p><p style="margin:2px 6px 0">${iPaid ? (due ? 'still coming to you' : "Everyone's paid you back") : `${esc(M(r.payer).name)} paid`}</p>
      <div class="card">${[...others, ...(sh[r.payer] ? [r.payer] : [])].map(m => { const p = st(m); return `<div class="row">${av(M(m))}<span class="g"><span class="b">${esc(nm(m))}</span><span class="small mut">${money(sh[m])}</span></span>${m === r.payer ? '<span class="small mut">Paid the bill</span>' : p ? `<span class="r"><span class="b">${p === 'paid' ? 'Paid' : 'Settled'}</span>${gap(r, m) ? `<span class="small mut">${money(Math.abs(gap(r, m)))} ${gap(r, m) > 0 ? 'back' : 'more'}</span>` : ''}</span>${ico('check')}` : iPaid ? nudge(m, `your part of ${r.store} is ${money(sh[m])}`, r.id) : '<span class="small mut">Not yet</span>'}</div>`; }).join('')}</div>${r.plain ? '' : paper(r)}${btn('share', ico('share') + 'Text the group', 'w', `data-nt data-r="${esc(r.id)}" style="margin-top:16px"`)}${hasAll(r) && r.items.some(i => (r.all || i.all) && !i.who.includes(S.me)) ? btn('out', 'Count me back in', '', 'data-on=""') : ''}`; },
  settle: () => { const T = transfers(S), pays = [...S.payments].reverse();
    return `${nav()}<h1>${T.length ? 'Settle up' : 'All even'}</h1><p class="sub">${T.length ? `${plural(S.receipts.filter(r => r.final).length, 'receipt')}, already netted out.` : 'Nobody owes anything right now.'}</p>
    ${T.length ? `<div class="card">${T.map(t => `<div class="row" style="min-height:76px">${av(M(t.from))}<span class="g"><span class="b">${t.from === S.me ? `You pay ${esc(M(t.to).name)}` : `${esc(M(t.from).name)} pays ${t.to === S.me ? 'you' : esc(M(t.to).name)}`}</span><span class="b" style="font-size:22px">${money(t.cents)}</span></span>${t.from === S.me ? btn('pay', 'Pay', 'k s', `data-m="${esc(t.to)}" data-c="${t.cents}"`) : t.to === S.me ? nudge(t.from, `you owe me ${money(t.cents)} for everything so far`) : ''}</div>`).join('')}</div>` : ''}
    ${S.receipts.some(r => !r.final) ? '<p class="small sub" style="margin-top:14px">Receipts people are still picking from aren\'t counted yet.</p>' : ''}
    ${pays.length ? `<h2 style="margin:28px 6px 0">Paid back</h2><div class="card">${pays.map(p => `<div class="row">${av(M(p.from))}<span class="g"><span class="b">${esc(nm(p.from))} paid ${p.to === S.me ? 'you' : esc(M(p.to).name)}</span><span class="small mut">${p.r && R(p.r) ? esc(R(p.r).store) : 'Settled up'}</span></span><span class="r b">${money(p.cents)}</span>${p.from === S.me || p.to === S.me ? `<div class="btn s f" style="padding:8px 14px" role="button" tabindex="0" data-a="unpay" data-k="${esc(p.id)}">Undo</div>` : ''}</div>`).join('')}</div>` : ''}
    <div class="push">${btn('go', 'How it adds up', 'w', 'data-to="/math"')}</div>`; },
  math: () => { const b = balances(S);
    return `${nav()}<h1>How it adds up</h1><p class="sub">What each person paid in, minus what they had.</p><div class="card">${S.members.map(m => { const x = b[m.id]; return `<div class="row" style="min-height:84px">${av(m)}<span class="g"><span class="b">${esc(nm(m.id))}</span><span class="small mut">Paid in ${money(x.in)}</span><span class="small mut">Had ${money(x.had)}</span></span><span class="r b">${x.net > 0 ? 'Gets ' + money(x.net) : x.net < 0 ? 'Owes ' + money(-x.net) : 'Even'}</span></div>`; }).join('')}</div><p class="small sub">Money already paid back is counted on both sides.</p>`; },
  people: () => `${nav()}<h1>${esc(S.name)}</h1><div class="card">${S.members.map(m => `<div class="row">${av(m)}<span class="g"><span class="b">${esc(m.name)}${m.id === S.me ? ' (you)' : ''}</span><span class="small mut">${esc(tel(m.phone))}</span></span></div>`).join('')}</div>
    ${btn('share', ico('share') + 'Invite friends', 'k', 'data-nt style="margin-top:12px"')}
    <h2 style="margin:28px 6px 0">You</h2><form data-f="profile"><label class="fld"><span>Name</span><input name="name" value="${esc(me().name)}" maxlength="24" required></label>
    <label class="fld"><span>Venmo</span><input name="venmo" value="${esc(me().venmo)}" placeholder="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="40"></label>
    <label class="fld"><span>Cash App</span><input name="cash" value="${esc(me().cash)}" placeholder="$cashtag" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="40"></label>
    <label class="fld"><span>Group name</span><input name="group" value="${esc(S.name)}" maxlength="30" required></label><p class="small sub">Venmo and Cash App let friends pay you with the amount filled in.</p><div style="height:16px"></div><button class="btn w">Save</button></form>`,
};
const chip = (m, a, on, off) => `<div class="chip ${on ? 'on' : ''}" role="button" tabindex="0" data-a="${a}" data-m="${esc(m.id)}" aria-pressed="${on}" aria-disabled="${!!off}">${av(m, 'sm')}${esc(nm(m.id))}</div>`;
/** The switch under the names: on means everyone, including people who join later, so the names rest. */
const wholeGroup = d => `<div class="whole" role="button" tabindex="0" data-a="everyone" aria-pressed="${!!d.all}"><span class="g"><b>Split with the group</b><small>Anyone who joins later is added too</small></span><i class="sw"></i></div>`;
const eachNote = d => d.all && d.people.length ? `Everyone, plus late joiners` : d.people.length ? (d.people.length === 1 ? `All on ${esc(nm(d.people[0]) === 'You' ? 'you' : nm(d.people[0]))}` : `Each of ${d.people.length} people`) : 'Pick who owes';
const unread = d => { if (d.guess) return `${d.guess} was hard to read. Its price is what's left of the total, so check it.`; const n = d.unsure, few = n === 1 ? 'One price was' : `${n} prices were`; return `${few} too hard to read. ${d.gap ? `Together they come to ${money(d.gap)}.` : 'The photo can help you fill it in.'}`; };
const panelNote = (d, off, t) => d.printed && d.items.some(i => !i.cents && i.name.trim()) ? `${plural(d.items.filter(i => !i.cents && i.name.trim()).length, 'price')} to fill in` : off ? `Receipt says ${money(d.printed)}` : d.items.some(i => !i.cents) ? 'Missing a price' : d.printed ? 'It all adds up' : 'Total';
const tel = p => p.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, '($1) $2-$3');
const nudge = (m, text, r) => `<a class="btn k s" data-nt href="sms:${esc(M(m).phone)}${IOS ? '&' : '?'}body=${esc(encodeURIComponent(`Hey ${M(m).name}, ${text}. ${link(r)}`))}">Nudge</a>`;

/* ---------- routing and motion ---------- */
let depth = 0, stampNow = '', filter = '', readUrl = '';
const route = () => location.hash.slice(1) || '/';
function html() {
  if (!G) return location.hash.startsWith('#start=') ? V.start() : V.broken();
  if (!S) return V.join(peek);
  const [, a, b] = route().split('/');
  if (a === 'r') { const r = R(b); return r ? V.receipt(r) : V.home(); }
  if (a === 'reading') return readUrl ? V.reading(readUrl) : V.home();
  if (a === 'edit' || a === 'expense') return draft ? V[a]() : V.home();
  if (a === 'receipts') return V.receipts(filter);
  return (V[a || 'home'] && ['settle', 'math', 'people'].includes(a) ? V[a] : V.home)();
}
let peek = null;
function draw() {
  app.innerHTML = html(); shown = route(); if (S) root.style.setProperty('--me', me().color);
  $('meta[name=theme-color]').content = S ? me().color : '#FFE14D';
  app.classList.toggle('bar', !!$('.panel', app)); hap(app); printing = ''; if (draft) draft.fresh = false;
}
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function move(dir, paperId) {
  const paint = () => { draw(); scrollTo(0, 0); };
  if (!document.startViewTransition || calm.matches || !dir) { paint(); countUp(); return; }
  // A receipt row grows into the receipt itself; every other page slides like an iPhone page.
  const name = (id, on) => { const e = id && ($(`[data-paper="${id}"]`, app) || $(`.row[data-r="${id}"]`, app)); if (e && on) e.style.viewTransitionName = 'paper'; return e; };
  const had = name(paperId, true); root.classList.remove('fwd', 'back'); if (!had) root.classList.add(dir);
  const t = document.startViewTransition(() => { paint(); if (had) name(paperId, true); countUp(); });
  t.finished.finally(() => { root.classList.remove('fwd', 'back'); for (const e of app.querySelectorAll('[style*="view-transition-name"]')) e.style.viewTransitionName = ''; });
}
const paperOf = p => p.startsWith('/r/') ? p.split('/')[2] : '';
function go(to, { replace = false, dir = 'fwd' } = {}) {
  const from = route(); if (replace) history.replaceState({ depth }, '', '#' + to); else history.pushState({ depth: ++depth }, '', '#' + to);
  move(dir, paperOf(to) || paperOf(from));
}
function back() { if (depth > 0) history.back(); else go('/', { replace: true, dir: 'back' }); }
addEventListener('popstate', e => { const d = e.state?.depth ?? 0, dir = d < depth ? 'back' : 'fwd'; depth = d; if (sheetEl.classList.contains('on')) closeSheet(); if (route() === '/reading' && !readUrl) return go('/', { replace: true, dir: 'back' }); move(e.hasUAVisualTransition ? '' : dir, paperOf(route()) || paperOf(shown)); });
function tween(el, to, from) { if (calm.matches || from === to) { el.textContent = money(to); el.dataset.n = to; return; } el.dataset.n = to; const t0 = performance.now(), D = 550; const f = t => { if (+el.dataset.n !== to) return; const k = Math.min(1, (t - t0) / D), e = 1 - (1 - k) ** 4; el.textContent = money(Math.round(from + (to - from) * e)); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }
function countUp() { const e = $('.amount[data-n]', app); if (e && +e.dataset.n) tween(e, +e.dataset.n, 0); }

/* Someone changed something: update in place, so highlighters draw themselves on instead of the page blinking. */
function refresh(old) {
  const p = route(); if (['/edit', '/expense', '/reading', '/people'].includes(p) || sheetEl.classList.contains('on')) return;
  const id = paperOf(p), a = id && old?.receipts.find(r => r.id === id), b = id && R(id);
  if (a && b && !a.final && !b.final && a.items.map(i => i.id + i.name + i.cents).join() === b.items.map(i => i.id + i.name + i.cents).join()) return patch(b);
  if (a && b && !a.final && b.final) { celebrate('claimed', b); return move('', ''); }
  const y = scrollY; draw(); scrollTo(0, y);
}
function patch(r) {
  const was = +($('#tot', app)?.dataset.n || 0), y = scrollY, before = {};
  for (const l of app.querySelectorAll('.li[data-i]')) before[l.dataset.i] = [...l.querySelectorAll('.hl i')].filter(s => !s.dataset.out).map(s => [s.dataset.w, s.style.left, s.style.width, s.innerHTML]);
  draw(); scrollTo(0, y);
  for (const l of app.querySelectorAll('.li[data-i]')) { const old = before[l.dataset.i] || [], h = $('.hl', l), now = [...h.children];
    if (old.map(o => o[0]).join() === now.map(n => n.dataset.w).join()) continue;
    const gone = old.filter(o => !now.some(n => n.dataset.w === o[0]));
    for (const n of now) { const o = old.find(x => x[0] === n.dataset.w), [L, W] = [n.style.left, n.style.width]; if (o) [n.style.left, n.style.width] = [o[1], o[2]]; else n.style.width = '0%'; void n.offsetWidth; requestAnimationFrame(() => { n.style.left = L; n.style.width = W; }); }
    for (const o of gone) { const n = document.createElement('i'); n.dataset.out = 1; n.style.cssText = `left:${o[1]};width:${o[2]}`; n.innerHTML = o[3]; h.prepend(n); void n.offsetWidth; requestAnimationFrame(() => { n.style.width = '0%'; }); setTimeout(() => n.remove(), 520); }
  }
  const t = $('#tot', app); if (t) tween(t, +t.dataset.n, was);
}

/* Full-screen cartoon Quinn. kind: 'picked' (I pressed Done), 'claimed' (receipt fully split), 'paid', 'even', 'sent'. */
function celebrate(kind, data) {
  const c = me().color, tick = () => buzz([12, 40, 18]), show = (scene, big, small) => play(scene, c, { big, small }, tick);
  if (kind === 'picked') { const n = data.items.filter(i => i.who.includes(S.me)).length; show('picks', n ? 'Nice picks' : 'Got it', n ? `${plural(n, 'thing')}, all yours` : 'Nothing on this one'); }
  if (kind === 'claimed') show('picks', 'All split', `${data.store}, done`);
  if (kind === 'paid') show('paid', 'Paid!', `${money(data.cents)} to ${M(data.to).name}`);
  if (kind === 'even') show('square', 'All square', 'Nobody owes anybody');
  if (kind === 'added') show('added', 'Added!', `${data.store}, ${money(total(data))}`);
  if (kind === 'nope') play('nope', c, {}, tick);
  if (kind === 'sent') show('sent', 'Sent!', `${data.store} is with the group`);
}

/* ---------- sheets ---------- */
let lastFocus; function sheet(h) { if (sheetEl.hidden) lastFocus = document.activeElement; sheetEl.innerHTML = `<div role="dialog" aria-modal="true" tabindex="-1">${h}</div>`; sheetEl.hidden = false; void sheetEl.offsetWidth; sheetEl.classList.add('on'); hap(sheetEl); $('[role=dialog]', sheetEl).focus({ preventScroll: true }); }
function closeSheet() { sheetEl.classList.remove('on'); setTimeout(() => { if (!sheetEl.classList.contains('on')) { sheetEl.hidden = true; sheetEl.innerHTML = ''; } }, 400); lastFocus?.focus?.({ preventScroll: true }); }
const ask = (title, text, yes, a, x = '') => sheet(`<h2>${title}</h2>${text ? `<p class="mut" style="margin-top:6px">${text}</p>` : ''}<div class="stack">${btn(a, yes, 'k', x)}${btn('shut', 'Cancel', '')}</div>`);
let paying = null;
function paySheet() { const m = M(paying.to), a = num(paying.cents), note = encodeURIComponent(paying.r ? R(paying.r).store : S.name);
  sheet(`<h2>Pay ${esc(m.name)} ${money(paying.cents)}</h2>${m.venmo || m.cash ? '' : `<p class="mut" style="margin-top:6px">${esc(m.name)} hasn't added Venmo or Cash App yet, so pay them any way you like and mark it here.</p>`}<div class="stack">
  ${m.venmo ? `<a class="btn k" data-nt data-a="paid?" target="_blank" rel="noopener" href="https://venmo.com/${encodeURIComponent(m.venmo)}?txn=pay&amount=${a}&note=${note}">Pay with Venmo</a>` : ''}
  ${m.cash ? `<a class="btn ${m.venmo ? 'f' : 'k'}" data-nt data-a="paid?" target="_blank" rel="noopener" href="https://cash.app/$${encodeURIComponent(m.cash)}/${a}">Pay with Cash App</a>` : ''}
  ${btn('paid', m.venmo || m.cash ? 'I paid another way' : 'Mark as paid', m.venmo || m.cash ? '' : 'k')}${btn('shut', 'Cancel', '')}</div>`); }

/* ---------- actions ---------- */
async function share(r) { const url = link(r), x = r && R(r), text = x ? (x.even ? `${x.store}, ${money(total(x))}, split ${Object.keys(shares(x)).length} ways` : `${x.store}: tap what you had`) : `Join ${S.name} to split receipts`;
  if (navigator.share) { try { await navigator.share({ text, url }); if (x) celebrate('sent', x); } catch (e) { if (e.name !== 'AbortError') copy(url); } } else copy(url); }
const copy = async u => { try { await navigator.clipboard.writeText(u); toast('Link copied'); } catch { sheet(`<h2>Copy this link</h2><p style="overflow-wrap:anywhere;margin-top:10px;user-select:all;-webkit-user-select:all">${esc(u)}</p><div class="stack">${btn('shut', 'Close', 'k')}</div>`); } };
const blank = () => ({ store: '', date: today(), items: [{ name: '', cents: 0 }], tax: 0, tip: 0, other: 0, printed: 0, payer: S.me, even: false, all: true, people: S.members.map(m => m.id), photo: false, fresh: true });
let job = 0;
/** Shows the reading page and reads. undefined: the person went elsewhere meanwhile. */
async function look(c) {
  const my = ++job; go('/reading'); let d = null; const t0 = performance.now();
  try { d = await readReceipt(c, (p, wait) => { const b = $('.prog i', app), t = $('#doing', app); if (b) b.style.transform = `scaleX(${Math.max(.05, p)})`; if (t) t.textContent = wait ? `Getting the reader, ${Math.round(p * 100)}%. This happens once on each phone.` : 'Reading it on your phone.'; });
    api({ op: 'timing', ms: d.ms, fresh: d.fresh, all: Math.round(performance.now() - t0), n: d.got.length, os: navigator.userAgent.match(/(?:iPhone OS|Android|Mac OS X|Windows NT) [\d_.]+/)?.[0] || '' }).catch(() => {}); } catch (e) { console.error(e); }
  return my === job && route() === '/reading' ? d : undefined;
}
async function snapped(file) {
  let c; try { c = await shrink(file); } catch { return toast('That photo could not be opened.'); }
  photo = await jpeg(await shrink(file, 2400), .8); readUrl && URL.revokeObjectURL(readUrl); readUrl = URL.createObjectURL(photo);
  const d = await look(c); if (d === undefined) return;
  if (d?.no) { photo = null; celebrate('nope'); return back(); }
  draft = { ...blank(), photo: true };
  if (d?.items.length) Object.assign(draft, { store: d.store, date: d.date && d.date <= today() ? d.date : today(), items: d.items, tax: d.tax, tip: d.tip, other: d.other, printed: d.printed, note: d.adds ? '' : d.unsure || d.guess ? unread(d) : 'Some of it was hard to read. Fix anything that looks off.' });
  else draft.note = "I couldn't read this one. Type in what you see, or go back and try a flatter, brighter photo.";
  buzz(); go('/edit', { replace: true });
}
const A = {
  back, shut: closeSheet, share: e => share(e.dataset.r), go: e => go(e.dataset.to, { dir: e.dataset.to === '/' ? 'back' : 'fwd' }), people: () => go('/people'), open: e => go('/r/' + e.dataset.r),
  filter: e => { filter = e.dataset.m; draw(); }, expense: () => { draft = { ...blank(), even: true, plain: true }; photo = null; go('/expense'); },
  type: () => { draft = blank(); photo = null; go('/edit', { replace: true }); },
  everyone: e => { const d = draft, on = d.all = !d.all, box = e.previousElementSibling; // changed in place, so the switch slides and the names fade
    if (on) { d.picks = d.people; d.people = S.members.map(m => m.id); } else if (d.picks?.length) d.people = d.picks;
    e.setAttribute('aria-pressed', on); box.classList.toggle('off', on);
    for (const c of box.querySelectorAll('[data-m]')) { const in_ = d.people.includes(c.dataset.m); c.setAttribute('aria-disabled', on); if (c.matches('.chip')) { c.classList.toggle('on', in_); c.setAttribute('aria-pressed', in_); } else { c.setAttribute('aria-checked', in_); c.style.opacity = in_ ? '' : .4; } }
    if (d.plain) { const c = d.items[0].cents, n = d.people.length; $('#note').innerHTML = eachNote(d); $('#tot').textContent = c && n ? money(Math.round(c / n)) : '$0.00'; } hap(box); },
  photo: async () => { let u = draft?.photo && photo ? readUrl : ''; if (!u) { const id = draft?.id || paperOf(route()); const f = await fetch(`api.php?g=${G}&photo=${id}`, { headers: { 'X-Me': token } }); if (!f.ok) return toast('Could not load the photo.'); u = URL.createObjectURL(await f.blob()); } sheet(`<img src="${u}" alt="Receipt photo" style="width:100%;border-radius:16px;display:block"><div class="stack">${btn('shut', 'Close', 'k')}</div>`); },
  addrow: () => { draft.items.push({ name: '', cents: 0 }); redraw(); $(`[data-n="${draft.items.length - 1}"]`)?.focus(); },
  del: e => { draft.items.splice(+e.dataset.k, 1); if (!draft.items.length) draft.items.push({ name: '', cents: 0 }); redraw(); },
  payer: e => { draft.payer = e.dataset.m; redraw(); }, mode: e => { draft.even = e.dataset.v === '1'; redraw(); },
  person: e => { const m = e.dataset.m; draft.people = draft.people.includes(m) ? draft.people.filter(x => x !== m) : [...draft.people, m]; redraw(); },
  save: async () => { const d = draft; if (d.plain) { const n = d.items[0].name.trim(); if (!n) return toast('Give it a name.'); if (!d.items[0].cents) return toast('Add the amount.'); d.store = n; }
    const items = d.items.filter(i => i.name.trim() || i.cents); if (!items.some(i => i.cents)) return toast('Add a price to at least one item.'); if (items.some(i => !i.cents)) return toast('One item is missing its price.'); if (d.even && !d.people.length) return toast(d.plain ? "Pick who's paying for it." : 'Pick who is splitting it.');
    const s = await act({ op: d.id ? 'edit' : 'add', r: d.id, store: d.store, date: d.date, payer: d.payer, items, tax: d.tax, tip: d.tip, other: d.other, even: d.even, plain: !!d.plain, people: d.people, all: d.even && !!d.all }); if (!s) return;
    const id = s.made, up = !d.id && photo; draft = null; printing = id; if (d.id) { depth--; history.back(); return; } go('/r/' + id, { replace: true }); celebrate('added', R(id));
    if (up) { photo = null; api(null, { raw: up, q: '&putphoto=' + id }).then(x => { if (x.rev > S.rev) { S = x; if (route() === '/r/' + id && !R(id).final) patch(R(id)); } }).catch(() => toast('The photo did not save, but the receipt did.')); } },
  claim: async e => { const r = R(paperOf(route())), i = r?.items.find(x => x.id === e.closest('.li').dataset.i); if (!i || solo) return; const on = !i.who.includes(S.me); buzz();
    const rid = r.id; i.who = on ? [...i.who, S.me] : i.who.filter(w => w !== S.me); patch(r); const s = await act({ op: 'claim', r: rid, i: i.id, on }); const n = R(rid); if (s && n && !n.final) patch(n); },
  everyone1: async e => { const r = R(paperOf(route())), i = r?.items.find(x => x.id === e.closest('.li').dataset.i); if (!i || solo) return; const rid = r.id, on = !i.all; i.all = on; i.who = on ? S.members.map(m => m.id) : []; patch(r);
    const s = await act({ op: 'everyone', r: rid, i: i.id, on }), n = R(rid); if (s && n && !n.final) patch(n); },
  out: async e => { const id = paperOf(route()); if (await act({ op: 'out', r: id, on: !!e.dataset.on })) redraw(); },
  done: async e => { const id = paperOf(route()); const s = await act({ op: 'done', r: id, on: !!e.dataset.on }); if (!s) return; const r = R(id); if (r.final) celebrate('claimed', r); else if (e.dataset.on) celebrate('picked', r); move(r.final ? 'fwd' : '', ''); if (!r.final) scrollTo(0, 0); },
  finish: () => { const r = R(paperOf(route())), left = r.items.filter(i => !i.who.length && i.cents).length; if (!left) return ask('Finish without waiting?', "People who haven't picked will owe nothing on this one.", 'Finish', 'close', 'data-m="none"');
    sheet(`<h2>${plural(left, 'item')} nobody claimed</h2><p class="mut" style="margin-top:6px">What should happen to ${left === 1 ? 'it' : 'them'}?</p><div class="stack">${btn('close', 'Split evenly with everyone', 'k', 'data-m="split"')}${btn('close', `I'll take ${left === 1 ? 'it' : 'them'}`, 'f', 'data-m="me"')}${btn('shut', 'Keep waiting', '')}</div>`); },
  close: async e => { const id = paperOf(route()), s = await act({ op: 'close', r: id, mode: e.dataset.m }); if (!s) return; if (sheetEl.classList.contains('on')) closeSheet(); celebrate('claimed', R(id)); move('fwd', ''); },
  pay: e => { paying = { to: e.dataset.m, cents: +e.dataset.c, r: e.dataset.r || null }; paySheet(); },
  'paid?': () => setTimeout(() => sheet(`<h2>Did your ${money(paying.cents)} go through?</h2><p class="mut" style="margin-top:6px">${esc(M(paying.to).name)} will see it as paid.</p><div class="stack">${btn('paid', "Yes, it's paid", 'k')}${btn('shut', 'Not yet', '')}</div>`), 700),
  paid: async () => { const s = await act({ op: 'pay', to: paying.to, cents: paying.cents, r: paying.r }); if (!s) return closeSheet(); closeSheet(); stampNow = paying.r || ''; const y = scrollY; draw(); scrollTo(0, y); celebrate(transfers(S).length ? 'paid' : 'even', paying); stampNow = ''; },
  unpay: e => ask('Undo this payment?', 'It will count as still owed.', 'Undo it', 'unpay!', `data-k="${esc(e.dataset.k)}"`), 'unpay!': async e => { await act({ op: 'unpay', id: e.dataset.k }); closeSheet(); draw(); },
  whole: e => sheet(paper(R(e.dataset.r)) + `<div class="stack">${btn('shut', 'Close', 'k')}</div>`),
  menu: () => { const r = R(paperOf(route())), run = r.payer === S.me || r.by === S.me, paid = S.payments.some(p => p.r === r.id);
    sheet(`<h2>${esc(r.store)}</h2><div class="stack">${r.photo ? btn('photo', 'Look at the photo', 'f') : ''}${run && !paid ? `${r.final && !r.even ? btn('reopen', 'Let people pick again', 'f') : ''}${r.photo && !r.even ? btn('rescan', 'Read the photo again', 'f') : ''}${btn('edit', `Edit the ${r.plain ? 'expense' : 'receipt'}`, 'f')}${btn('remove', `Delete the ${r.plain ? 'expense' : 'receipt'}`, 'f')}` : ''}${btn('shut', 'Close', 'k')}</div>`); },
  reopen: async () => { if (await act({ op: 'reopen', r: paperOf(route()) })) { closeSheet(); move('back', ''); } },
  rescan: async () => { const r = R(paperOf(route())); closeSheet(); const f = await fetch(`api.php?g=${G}&photo=${r.id}`, { headers: { 'X-Me': token } }).catch(() => null); if (!f?.ok) return toast('Could not load the photo.');
    const b = await f.blob(); readUrl && URL.revokeObjectURL(readUrl); readUrl = URL.createObjectURL(b); photo = null; const d = await look(await shrink(b)); if (d === undefined) return; if (!d?.items.length) { back(); return toast("Still can't read this one."); }
    // Same line, same picks: keep each old item's id where the new reading matches it.
    const old = [...r.items], words = n => n.toLowerCase().match(/[a-z]{4,}/g) || [], alike = (a, b) => words(a).some(w => words(b).includes(w)), take = (i, ok) => { if (i.id) return; const k = old.findIndex(o => ok(o, i)); if (k >= 0) i.id = old.splice(k, 1)[0].id; };
    for (const ok of [(o, i) => o.cents === i.cents && alike(o.name, i.name), (o, i) => o.cents === i.cents, (o, i) => alike(o.name, i.name)]) for (const i of d.items) take(i, ok);
    draft = { ...structuredClone(r), store: d.store || r.store, date: d.date || r.date, items: d.items, tax: d.tax, tip: d.tip, other: d.other, printed: d.printed, all: true, people: S.members.map(m => m.id), note: (d.unsure || d.guess ? unread(d) + ' ' : 'Read again. ') + 'Saving asks everyone to press Done again.' }; go('/edit', { replace: true }); },
  edit: () => { const r = R(paperOf(route())); draft = { ...structuredClone(r), printed: 0, all: r.even ? !!r.all : true, people: r.even ? [...r.items[0].who] : S.members.map(m => m.id), note: r.even ? '' : 'Saving asks everyone to press Done again.' }; closeSheet(); go(r.plain ? '/expense' : '/edit'); },
  remove: () => ask('Delete this one?', "It goes away for everyone and can't be brought back.", 'Delete it', 'remove!'), 'remove!': async () => { if (await act({ op: 'remove', r: paperOf(route()) })) { closeSheet(); go('/', { replace: true, dir: 'back' }); } },
};
const redraw = () => { const y = scrollY; draw(); scrollTo(0, y); };
function sums() { const d = draft, t = total(d); $('#tot').textContent = money(t); $('#note').textContent = panelNote(d, d.printed && Math.abs(t - d.printed) > 1 && Math.abs(t - d.tip - d.printed) > 1, t); }

let downAt = null, dragged = false;
addEventListener('touchstart', e => { downAt = [e.touches[0].clientX, e.touches[0].clientY]; dragged = false; }, { passive: true });
addEventListener('touchmove', e => { if (downAt && Math.hypot(e.touches[0].clientX - downAt[0], e.touches[0].clientY - downAt[1]) > 12) dragged = true; }, { passive: true });
document.addEventListener('click', e => { if (e.target === sheetEl) return closeSheet(); const b = e.target.closest('[data-a]'); if (!b) return; if (dragged) { dragged = false; return; } if (b.getAttribute('aria-disabled') === 'true') return; if (b.dataset.a !== 'claim') buzz(6); A[b.dataset.a]?.(b); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheetEl.classList.contains('on')) return closeSheet(); if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[role=button][data-a]:not([aria-disabled=true])')) { e.preventDefault(); A[e.target.dataset.a]?.(e.target); } });
document.addEventListener('click', e => { if (e.target.id === 'file') warm(); }, true);
document.addEventListener('change', e => { if (e.target.id === 'file' && e.target.files[0]) { const f = e.target.files[0]; e.target.value = ''; snapped(f); } if (e.target.matches('.ep')) { const c = cents(e.target.value); e.target.value = c ? num(c) : ''; } });
document.addEventListener('input', e => { const t = e.target, D = t.dataset; if (draft && D.x) { if (D.x === 'name') draft.items[0].name = t.value; else if (D.x === 'date') draft.date = t.value; else draft.items[0].cents = Math.max(0, cents(t.value)); $('#note').textContent = eachNote(draft).replace(/&#39;/g, "'"); const c = draft.items[0].cents, n = draft.people.length; $('#tot').textContent = c && n ? money(Math.round(c / n)) : '$0.00'; return; }
  if (!draft || !t.closest('.rc')) return;
  if (D.k) draft[D.k] = t.value; else if (D.n) draft.items[+D.n].name = t.value; else if (D.p) { draft.items[+D.p].cents = Math.max(0, cents(t.value)); t.closest('.ed').classList.toggle('bad', !draft.items[+D.p].cents); } else if (D.e) draft[D.e] = D.e === 'other' ? cents(t.value) : Math.max(0, cents(t.value)); sums(); });
document.addEventListener('submit', async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)), k = e.target.dataset.f, b = $('button', e.target); if (b.disabled) return; b.disabled = true; document.activeElement?.blur();
  try {
    if (k === 'create') { const j = await api({ op: 'create', name: f.name, key: location.hash.slice(7) }); location.href = `${location.pathname}?g=${j.g}`; }
    if (k === 'join') { const j = await api({ op: 'join', ...f }); token = j.token; localStorage.setItem(KEY, token); S = j.state; buzz([12, 40, 18]); enter('fwd'); }
    if (k === 'profile') { if (f.group !== S.name) await act({ op: 'group', name: f.group }); if (await act({ op: 'profile', ...f })) { toast('Saved'); redraw(); } }
  } catch (x) { toast(x.message); } finally { b.disabled = false; } });

const hello = m => play('welcome', m?.color || '#FFE14D', { big: m ? `Hey, ${m.name}` : 'Hey!', small: 'Good to see you' }, () => buzz([12, 40, 18]));
function enter(dir) { const r = Q.get('r'); history.replaceState({ depth: 0 }, '', `${location.pathname}?g=${G}#${r && R(r) ? '/r/' + r : route()}`); move(dir, ''); }
(async () => {
  try {
    if (G && token) { try { S = await api({ op: 'state', rev: 0 }); enter(''); return hello(me()); } catch (e) { if (e.status !== 401) throw e; localStorage.removeItem(KEY); token = ''; } }
    if (G) peek = await api({ op: 'peek' }); draw(); if (G) hello();
  } catch (e) { app.innerHTML = e.status === 404 ? V.broken() : `<h1>Can't connect</h1><p class="sub">${esc(e.message)}</p><div style="height:20px"></div><button class="btn k">Try again</button>`; $('button', app)?.addEventListener('click', () => location.reload()); }
})();
