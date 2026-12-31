// Turns loose pieces of text into receipt lines, keeping what was printed and leaving out what was written by hand.
const PRICE = /^([+-]?)\s*(?:[$S€£]\s*)?(-?)(\d{1,3}(?:,\d{3})+|\d{1,5})\s?[.,]\s?(\d{2})\s*(-?)\s*[A-Za-z*]{0,2}$/;
const LOST = /^([+-]?)\s?(?:[$€£]\s?|(?=\d+\s))(\d{1,4})\s?(\d{2})(?:\s?[A-Za-z*])?$/;   // "$2200": the printed dot was too faint to read
export const amount = (t, lost) => { let m = t.match(PRICE); if (m) return (m[1] === '-' || m[2] || m[5] ? -1 : 1) * (+m[3].replace(/,/g, '') * 100 + +m[4]); m = lost && t.match(LOST); return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 100 + +m[3]) : null; };
const mid = a => [...a].sort((x, y) => x - y)[a.length >> 1];

/** @returns rows from top to bottom: { name, cents, inset } */
export async function layout(boxes, reread) {
  if (!boxes.length) return [];
  const H = mid(boxes.map(b => b.h)), long = boxes.filter(b => b.w > b.h * 3), tilt = mid((long.length ? long : boxes).map(b => b.t)), c = Math.cos(tilt), s = Math.sin(tilt);
  // Level the page.
  const B = boxes.map(b => { const x = b.x * c + b.y * s, y = b.y * c - b.x * s; return { ...b, b, X: x, Y: y, l: x - b.w / 2, r: x + b.w / 2 }; });
  let price = [], text = []; const cash = B.filter(q => /^[+-]?\$\s?\d/.test(q.text)).length, bare = B.filter(q => /^\d+[.,]\d{2}$/.test(q.text));
  if (cash > bare.length * 3) for (const q of bare) q.text = q.text.replace(/^[358](?=\d{2,}[.,])/, '$');   // a "$" read as a digit
  for (const q of B) { q.cents = amount(q.text, true); (q.cents === null ? text : price).push(q); }
  const whole = price.filter(q => q.cents % 100 === 0).length > price.length * .85;
  if (!price.length || boxes.length < 4) {   // names and prices were read as one piece
    const out = []; for (const q of B.sort((a, b) => a.Y - b.Y)) { const m = q.text.match(/^(.*?)\s+(-?[$€£]?\s?[\d,]+[.,]\d{2}\s?-?[A-Za-z*]{0,2})$/); out.push(m ? { name: m[1], cents: amount(m[2]) } : { name: q.text, cents: null }); } return out;
  }
  // The price column is the one furthest right. Anything price-like elsewhere is a unit price or a note.
  const near = (q, set, n = 7) => [...set].sort((a, b) => Math.abs(a.Y - q.Y) - Math.abs(b.Y - q.Y)).slice(0, n);
  const best = price.map(p => ({ p, n: price.filter(q => Math.abs(q.r - p.r) < H * 1.4).length })).sort((a, b) => b.n - a.n || b.p.r - a.p.r), top = best[0].n, edge = Math.max(...best.filter(q => q.n >= top * .6).map(q => q.p.r));
  const main = price.filter(q => Math.abs(q.r - edge) < H * 2.6 && Math.abs(q.r - mid(near(q, price.filter(z => Math.abs(z.r - edge) < H * 2.6)).map(z => z.r))) < H * 1.6).sort((a, b) => a.Y - b.Y);
  for (const q of price) if (!main.includes(q)) text.push(q);
  // Prices a crease or a smudge got to. They keep their place, marked as unsure, and are never passed off as read.
  const signs = main.filter(q => /[$€£]/.test(q.text)).length > main.length * .8;
  for (const q of main) if (q.score < .8 || (signs && !/[$€£]/.test(q.text))) q.doubt = true;
  for (const q of [...text]) if (/^([+-]?[$€£]\s?\d|\d{1,4}\s?[A-Z]?$)/.test(q.text) && q.w > q.h * 1.4 && !price.includes(q) && main.some(z => Math.abs(z.Y - q.Y) < H * 5 && (Math.abs(z.r - q.r) < H * .7 || Math.abs(z.l - q.l) < H * .7)) && !main.some(z => Math.abs(z.Y - q.Y) < H * .5)) {
    const m = q.text.match(/^[$€£]\s?(\d{1,3})[.,]\D?/); text.splice(text.indexOf(q), 1); main.push(Object.assign(q, m && whole ? { cents: m[1] * 100 } : { cents: 0, doubt: true }));
  }
  main.sort((a, b) => a.Y - b.Y);
  const left = Math.min(...main.map(q => q.l)), y0 = main[0].Y - H * 2.5, y1 = main.at(-1).Y + H * 2.5;
  // The name column: the straight line that the most words start on. Counts and initials are not words.
  const body = text.filter(q => q.Y > y0 && q.Y < y1 && q.l < left && q.score > .6 && q.w > q.h * 1.8 && /[A-Za-z]{3}/.test(q.text)), lines = [];
  for (const a of body) for (const z of body) if (z.Y - a.Y > H * 3 || z === a) { const k = z === a ? 0 : (z.l - a.l) / (z.Y - a.Y); if (Math.abs(k) > .12) continue; const f = y => a.l + k * (y - a.Y); lines.push({ f, n: body.filter(q => Math.abs(q.l - f(q.Y)) < H * .42).length, x: f((y0 + y1) / 2) }); }
  lines.sort((a, b) => b.n - a.n || a.x - b.x); let col = lines[0];
  for (const l of lines) if (l.n >= Math.max(3, col.n * .7) && l.x < col.x - H * .8) { col = l; break; }
  const start = col ? col.f : () => -1e9, names = [], loose = [], lead = [], COUNT = /^\d{1,3} ?[xX]? +[A-Za-z&]{2,}/;
  // A printed count, like the 2 in "2  Mojito", has a column of its own. Pen often runs into it, so look only where the counts line up.
  const beforeName = text.filter(q => q.Y > y0 && q.Y < y1 && q.r < start(q.Y) + H * .8 && start(q.Y) - q.r < H * 5 && /\d$/.test(q.text.replace(/\W+$/, ''))), off = q => start(q.Y) - q.r;
  const spot = beforeName.map(q => ({ o: off(q), n: beforeName.filter(z => Math.abs(off(z) - off(q)) < H * .35).length })).sort((a, b) => b.n - a.n)[0], counted = spot && spot.n >= Math.max(3, main.length * .35);
  const digits = counted ? mid(beforeName.filter(q => Math.abs(off(q) - spot.o) < H * .35).map(off)) : 0;
  if (counted) for (const q of beforeName) { const m = q.text.replace(/\W+$/, '').match(/^(.*?)(\d{1,2})$/); if (!/\d/.test(m[1]) && Math.abs(off(q) - digits) < H * (m[1] ? .35 : .6)) lead.push({ Y: q.Y, n: m[2] }); }
  const countAt = async q => { const k = start(q.Y) - digits - H * .3 - q.X, one = await reread({ ...q.b, x: q.b.x + k * Math.cos(q.b.t), y: q.b.y + k * Math.sin(q.b.t), w: H * .75 }); return /^\d$/.test(one.text) && one.score > .9 ? { Y: q.Y, n: one.text } : null; };
  for (let q of text) {
    if (q.Y < y0 || q.Y > y1) { loose.push(q); continue; }
    const d = q.l - start(q.Y);
    if (d < -H * .55 && !COUNT.test(q.text)) {
      if (q.r < start(q.Y) + H * .8) continue;                       // a note in the margin
      if (counted) { const c = await countAt({ ...q, X: q.X }); if (c) lead.push(c); }
      const cut = Math.min(q.w * .8, -d - H * .12), r = await reread({ ...q.b, x: q.b.x + cut / 2 * Math.cos(q.b.t), y: q.b.y + cut / 2 * Math.sin(q.b.t), w: q.b.w - cut });   // a note running into the print
      q = { ...q, text: r.text, l: q.l + cut, X: q.X + cut / 2 }; if (!q.text) continue; names.push(q);
    } else if (d < H * 2.2) names.push(q); else loose.push(q);
  }
  names.sort((a, b) => a.Y - b.Y);
  const foot = q => q.Y - q.w / 2 * Math.tan(q.t - tilt);   // the height where the name begins, when its line leans
  for (const c of lead) { const q = [...names].sort((a, b) => Math.abs(foot(a) - c.Y) - Math.abs(foot(b) - c.Y))[0]; if (q && Math.abs(foot(q) - c.Y) < H * .6 && !q.count && !COUNT.test(q.text)) q.count = c.n; }
  // Match names to prices in order. The paper can curl, so the drop from name to price may change slowly down the page.
  const N = names.length, M = main.length, cost = [], from = []; let end = null;
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
    const o = (main[j].Y - names[i].Y) / H; if (Math.abs(o) > 2.6) continue; let v = Math.abs(o) * .5 + .7 * (i + j), w = null;
    for (let a = i - 1; a >= Math.max(0, i - 7); a--) for (let b = j - 1; b >= Math.max(0, j - 7); b--) { const p = cost[a * M + b]; if (p === undefined) continue; const u = p + Math.abs(o - (main[b].Y - names[a].Y) / H) * 1.6 + Math.abs(o) * .12 + .7 * (i - a - 1 + j - b - 1); if (u < v) { v = u; w = a * M + b; } }
    cost[i * M + j] = v; from[i * M + j] = w; const all = v + .7 * (N - 1 - i + M - 1 - j); if (!end || all < end.v) end = { v: all, k: i * M + j };
  }
  const pair = new Map(); for (let k = end?.k; k != null; k = from[k]) pair.set((k / M) | 0, k % M);
  const drop = [...pair].map(([i, j]) => [names[i].Y, main[j].Y - names[i].Y]), shift = y => drop.length ? mid([...drop].sort((a, b) => Math.abs(a[0] - y) - Math.abs(b[0] - y)).slice(0, 3).map(d => d[1])) : 0;
  const used = new Set(pair.values()), rows = names.map((q, i) => ({ y: q.Y, name: q.text, count: q.count, cents: pair.has(i) ? main[pair.get(i)].cents : null, doubt: pair.has(i) && main[pair.get(i)].doubt, inset: q.l - start(q.Y) > H * .6, q }));
  main.forEach((p, j) => { if (!used.has(j)) rows.push({ y: p.Y - shift(p.Y), name: '', cents: p.cents, doubt: p.doubt, p }); });
  // Labels printed right beside their amount, like "Total": follow the slope between the two.
  const beside = []; for (const q of loose) for (const r of rows) if (r.p && q.l > start(q.Y) + H * 2 && r.p.l - q.r < H * 7) beside.push({ q, r, d: Math.abs(q.Y - (r.p.Y - (r.p.X - q.X) * Math.tan((q.t + r.p.t) / 2 - tilt))) });
  for (const { q, r, d } of beside.sort((a, b) => a.d - b.d)) if (d < H * .6 && r.p && loose.includes(q)) { r.name = q.text; r.q = q; delete r.p; loose.splice(loose.indexOf(q), 1); }
  // What is left sits between the columns or away from the items. Between them, print carries on from the name; pen does not.
  for (const q of loose.sort((a, b) => a.l - b.l)) {
    const part = Math.max(0, Math.min(1, (q.X - start(q.Y)) / (left - start(q.Y)))), y = q.Y - shift(q.Y) * part, r = q.Y > y0 && q.Y < y1 && rows.filter(z => Math.abs(z.y - y) < H * .6).sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0];
    if (!r) { rows.push({ y, name: q.text, cents: null, far: true }); continue; }
    if (!r.q) { r.name = (r.name ? r.name + ' ' : '') + q.text; continue; }
    const gap = q.l - r.q.r, code = /^\d{1,3}$/.test(r.q.text), inLine = text.filter(z => z !== q && Math.abs(z.l - q.l) < H * .5).length >= Math.max(3, main.length * .5);
    if ((gap < H * .35 && Math.abs(q.h / r.q.h - 1) < .25 && Math.abs(q.t - r.q.t) < .06) || (code && inLine)) { r.name += ' ' + q.text; r.q = { ...r.q, r: q.r, text: r.name }; }
  }
  return rows.sort((a, b) => a.y - b.y).map(({ name, count, cents, doubt, inset, far }) => ({ name: count && cents !== null ? `${count} ${name}` : name, cents, doubt: !!doubt, inset: !!inset, far: !!far }));
}

const SKIP = /^(cash|change|visa|master ?card|mc|amex|american express|debit|credit|card|payment|paid|tender(ed)?|balance|amount|auth|approval|you saved|points|suggested|guests?|table|check|order|server|tip guide)\b/i;
const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
function when(l) {
  let y, m, d, q;
  if (q = l.match(/\b(\d{4})-(\d\d)-(\d\d)\b/)) [, y, m, d] = q;
  else if (q = l.match(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](20\d\d|\d{2}\b)/)) { [, m, d, y] = q; if (+m > 12) [m, d] = [d, m]; }
  else if (q = l.match(/\b(\d{1,2})(?:st|nd|rd|th)?[ -]([a-z]{3})[a-z]*\.?,?[ -](\d{4})\b/i)) { d = q[1]; m = MONTHS.indexOf(q[2].toLowerCase()) + 1; y = q[3]; }
  else if (q = l.match(/\b([a-z]{3})[a-z]*\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})\b/i)) { d = q[2]; m = MONTHS.indexOf(q[1].toLowerCase()) + 1; y = q[3]; }
  if (!y) return ''; if (y.length === 2) y = '20' + y; return +m >= 1 && +m <= 12 && +d >= 1 && +d <= 31 ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : '';
}
/** Rows into a receipt. Item names stay exactly as printed. */
export function sort(rows) {
  const d = { store: '', date: '', items: [], tax: 0, tip: 0, other: 0, printed: 0, printedSub: 0 }, totals = [], unknown = [];
  let over = false, held = null;
  for (const { name, cents: c, doubt, inset, far } of rows) {
    const n = name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), said = name.trim().replace(/^[^\p{L}\d(+*#$&-]+(?=[\p{L}\d])/u, '').replace(/^([A-Z])\.(?=[a-z]{3})/, '$1').replace(/^[Il|] (?=[A-Z])/, '1 '); d.date ||= when(n);
    if (c === null) {
      if (!d.store && !d.items.length && /[A-Za-z]{3}/.test(n) && !/receipt|welcome|thank|:/i.test(n) && !/\d{3}/.test(n)) d.store = said.slice(0, 50);
      const last = d.items.at(-1);
      if (last && !over && !far && (inset || /^[+*-]/.test(n))) last.name = `${last.name} ${said}`.slice(0, 60); else if (last && !far && /[A-Za-z]{3}/.test(n)) held = said;
      continue;
    }
    const label = said || held || ''; held = null;
    if (/sub\s*-?\s*[tl][o0]t|^sub\b|^net\b|food total/i.test(n)) { d.printedSub ||= c; over = true; continue; }
    if (/\b(tax|hst|gst|pst|vat|taxes)\b/i.test(n) && !/total/i.test(n)) { d.tax += c; over = true; continue; }
    if (/\b(tip|gratuity)\b/i.test(n) && !/suggest|guide/i.test(n)) { d.tip ||= c; over = true; continue; }
    if (/service (charge|fee)|surcharge|delivery|\bfee\b/i.test(n)) { d.other += c; continue; }
    if (/discount|coupon|promo|\bcomp\b/i.test(n) || c < 0) { d.other -= Math.abs(c); continue; }
    if (/\btotal\b|amount due|balance due/i.test(n)) { if (c) totals.push(c); over = true; continue; }
    if (SKIP.test(n) || (c === 0 && !doubt)) continue;
    if (over) { unknown.push({ c, n }); continue; }
    d.items.push({ name: (label || 'Item').slice(0, 60), cents: c, ...(doubt ? { doubt } : {}) });
  }
  // The total itself may be the part that can't be read. The lines above it say what it was.
  const faint = !totals.length && d.printedSub && (d.tax || d.tip); if (faint) totals.push(d.printedSub + d.tax + d.tip + d.other);
  // Unsure prices: fine when everything adds up with them. One alone is whatever is missing. More are left for the person.
  const vague = d.items.filter(i => i.doubt), goal = d.printedSub || (totals.length ? Math.max(...totals) - d.tax - d.tip - d.other : 0);
  if (vague.length && goal) {
    const add = a => a.reduce((n, i) => n + i.cents, 0), gap = goal - add(d.items.filter(i => !i.doubt));
    if (add(d.items) !== goal && gap > 0) { if (vague.length === 1) { vague[0].cents = gap; d.guess = vague[0].name; } else { for (const i of vague) i.cents = 0; d.gap = gap; d.unsure = vague.length; } }
  }
  for (const i of vague) if (!i.cents) d.unsure ||= vague.filter(z => !z.cents).length; for (const i of d.items) delete i.doubt;
  // Where lines start with a count, a letter or two in front of it is pen.
  const counts = /^\d{1,2} \S/; if (d.items.filter(i => counts.test(i.name)).length > d.items.length * .6) for (const i of d.items) i.name = i.name.replace(/^[A-Za-z]{1,2} ?(?=\d{1,2} [A-Za-z]{2})/, '');
  let sub = d.items.reduce((a, i) => a + i.cents, 0); d.printed = Math.max(0, ...totals);
  if (!d.printedSub) d.printedSub = totals.find(t => t < d.printed || t === sub) || 0;
  const end = d.items.at(-1);   // a nameless last line as big as everything above it is the total
  if (d.items.length > 2 && end.name === 'Item' && end.cents >= sub - end.cents) { d.items.pop(); sub -= end.cents; d.printed ||= end.cents; }
  // Something covers the label ("...y 18%"): keep the amounts that lead to the printed total.
  const base = d.printedSub || sub, extra = () => d.tax + d.tip + d.other;
  if (d.printed && base + extra() !== d.printed) for (const u of unknown) {
    if (base + extra() + u.c > d.printed + 1) continue; const pct = +(u.n.match(/(\d+(?:\.\d+)?)\s*%/)?.[1] || u.c / base * 100);
    if (/y\s*\d*\s*%/i.test(u.n) || pct >= 14) { if (d.tip) d.other += u.c; else d.tip = u.c; } else d.tax += u.c;
  }
  // One amount could not be read, and everything else agrees: the gap to the total is the tax.
  if (d.printed && !d.tax && Math.abs(sub - base) < 2) { const gap = d.printed - base - extra(); if (gap > 1 && gap < sub * .3) d.tax = gap; }
  if (d.tax > sub * .3) d.tax = 0; if (Math.abs(d.other) > sub * .6) d.other = 0; if (d.tip > sub) d.tip = 0; if (d.printed < sub * .4) d.printed = 0;
  const T = sub + extra(), close = x => Math.abs(x - d.printed) < 2;
  d.adds = !d.guess && !faint && d.items.length > 0 && d.printed > 0 && (close(T) || close(T - d.tip)); d.ok = d.adds;
  return d;
}
