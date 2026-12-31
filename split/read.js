// Reads a receipt photo on the phone itself. The photo is not sent to any outside service.
export async function shrink(file, max = 2200) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}
export const jpeg = (c, q = .8) => new Promise(ok => c.toBlob(ok, 'image/jpeg', q));

/** Black text on white, corrected for shadows: each pixel is compared with the paper around it. */
export function clean(src) {
  const w = src.width, h = src.height, c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0);
  const im = x.getImageData(0, 0, w, h), p = im.data, g = new Uint8ClampedArray(w * h), I = new Float64Array((w + 1) * (h + 1));
  for (let i = 0; i < g.length; i++) g[i] = p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11;
  for (let y = 0; y < h; y++) for (let i = 0, s = 0; i < w; i++) { s += g[y * w + i]; I[(y + 1) * (w + 1) + i + 1] = I[y * (w + 1) + i + 1] + s; }
  const R = Math.max(12, Math.round(w / 36));
  for (let y = 0; y < h; y++) { const a = Math.max(0, y - R), b = Math.min(h, y + R + 1);
    for (let i = 0; i < w; i++) { const l = Math.max(0, i - R), r = Math.min(w, i + R + 1);
      const m = (I[b * (w + 1) + r] - I[a * (w + 1) + r] - I[b * (w + 1) + l] + I[a * (w + 1) + l]) / ((b - a) * (r - l));
      const v = Math.max(0, Math.min(255, (g[y * w + i] / m - .62) * 255 / .3)), k = (y * w + i) * 4; p[k] = p[k + 1] = p[k + 2] = v; } }
  x.putImageData(im, 0, 0); return c;
}

let W; 
async function worker(on) {
  const { createWorker } = (await import('./ocr/tesseract.esm.min.js')).default, base = new URL('./ocr/', import.meta.url).href;
  W ??= createWorker('eng', 1, { workerPath: base + 'worker.min.js', corePath: base.slice(0, -1), langPath: base.slice(0, -1), workerBlobURL: false, logger: m => W.on?.(m) }).catch(e => { W = null; throw e; });
  W.on = on; return W;
}
/** Puts names and prices back on the same line, even when the photo is tilted or the columns are far apart. */
function rows(blocks) {
  const L = (blocks || []).flatMap(b => b.paragraphs).flatMap(p => p.lines), ws = L.flatMap(l => l.words).filter(w => w.confidence > 25 && w.text.trim());
  if (!ws.length) return '';
  const tilt = L.filter(l => l.words.length > 2 && l.baseline.x1 - l.baseline.x0 > 80).map(l => (l.baseline.y1 - l.baseline.y0) / (l.baseline.x1 - l.baseline.x0)).sort((a, b) => a - b), k = tilt[tilt.length >> 1] || 0;
  const hs = ws.map(w => w.bbox.y1 - w.bbox.y0).sort((a, b) => a - b), H = hs[hs.length >> 1];
  const q = ws.map(w => ({ t: w.text, x: w.bbox.x0, y: (w.bbox.y0 + w.bbox.y1) / 2 - k * (w.bbox.x0 + w.bbox.x1) / 2 })).sort((a, b) => a.y - b.y), out = [];
  for (const w of q) { const r = out.at(-1); if (r && w.y - r.y < H * .62) { r.w.push(w); r.y += (w.y - r.y) / r.w.length; } else out.push({ y: w.y, w: [w] }); }
  return out.map(r => r.w.sort((a, b) => a.x - b.x).map(w => w.t).join(' ')).join('\n');
}
/** Second look: turn the photo so the lines are level, cut away the table, and enlarge small print. */
function straighten(src, blocks) {
  const L = (blocks || []).flatMap(b => b.paragraphs).flatMap(p => p.lines), ws = L.flatMap(l => l.words).filter(w => w.confidence > 45 && /[A-Za-z0-9]{2}/.test(w.text));
  if (ws.length < 6) return null;
  const long = L.filter(l => l.bbox.x1 - l.bbox.x0 > src.width * .06 && l.confidence > 30).map(l => Math.atan2(l.baseline.y1 - l.baseline.y0, l.baseline.x1 - l.baseline.x0)).sort((a, b) => a - b), a = long[long.length >> 1] || 0;
  const cos = Math.cos(-a), sin = Math.sin(-a), hs = ws.map(w => w.bbox.y1 - w.bbox.y0).sort((x, y) => x - y), H = hs[hs.length >> 1];
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const { bbox: q } of ws) for (const [x, y] of [[q.x0, q.y0], [q.x1, q.y0], [q.x0, q.y1], [q.x1, q.y1]]) { const u = x * cos - y * sin, v = x * sin + y * cos; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
  const pad = H * 3, k = Math.min(3, Math.max(.5, 34 / H), 2600 / Math.max(x1 - x0 + 2 * pad, y1 - y0 + 2 * pad)), c = document.createElement('canvas');
  c.width = Math.round((x1 - x0 + 2 * pad) * k); c.height = Math.round((y1 - y0 + 2 * pad) * k);
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.scale(k, k); x.translate(pad - x0, pad - y0); x.rotate(-a); x.drawImage(src, 0, 0); return c;
}
export async function readReceipt(canvas, onProgress = () => {}) {
  let pass = 0, best = null, blocks; const w = await worker(m => { if (m.status === 'recognizing text') onProgress(Math.min(1, (pass + m.progress) / 3)); });
  const look = async (img, mode) => {
    await w.setParameters({ tessedit_pageseg_mode: mode, preserve_interword_spaces: '1', user_defined_dpi: '200' });
    const { data } = await w.recognize(img, {}, { text: true, blocks: true }); blocks = data.blocks; pass++;
    for (const t of [rows(blocks), data.text]) { const d = parse(t); if (!best || d.score > best.score) best = d; }
    return best.ok;
  };
  const first = clean(canvas); if (await look(first, '4') || await look(first, '11')) return best;   // 11 finds every word, wherever it is
  const level = straighten(canvas, blocks), cv = level ? clean(level) : first;
  for (const [img, mode] of [[cv, '4'], [cv, '6'], [level || canvas, '6'], [cv, '11']]) if (await look(img, mode)) break;
  return best;
}

const PRICE = /(-?)\s*[$S€£]?\s*(\d{1,3}(?:[ ,]\d{3})+|\d{1,5})(?:\s?[.,°·']\s?|\s)(\d[\d¢Oo])\s*(-?)\s*[A-Za-z*]{0,2}\s*$/;
const money = m => (m[1] || m[4] ? -1 : 1) * (parseInt(m[2].replace(/\D/g, ''), 10) * 100 + +m[3].replace(/[¢Oo]/, '0'));
const SKIP = /\b(change|cash|visa|master ?card|amex|american express|discover|debit|credit|card|auth|approval|tender(ed)?|balance|amount paid|payment|paid|suggested|gratuity guide|you saved|points|\d{2} ?%\s*(is|=|:|tip)|phone|tel|table|guests?|order|check ?#|invoice)\b/i;
export function parse(text) {
  const lines = text.split('\n').map(s => s.replace(/[|_~]+/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const d = { store: '', date: '', items: [], tax: 0, tip: 0, other: 0, printed: 0, printedSub: 0 };
  let over = false, held = '';
  for (const l of lines) {
    const dm = !d.date && (l.match(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4}|\d{2})\b/) || l.match(/\b(\d{4})-(\d\d)-(\d\d)\b/));
    if (dm) { let [y, mo, da] = dm[1].length === 4 ? [dm[1], dm[2], dm[3]] : [dm[3], dm[1], dm[2]]; if (y.length === 2) y = '20' + y; if (+mo > 12) [mo, da] = [da, mo]; if (+mo >= 1 && +mo <= 12 && +da >= 1 && +da <= 31) d.date = `${y}-${mo.padStart(2, '0')}-${da.padStart(2, '0')}`; }
    const m = l.match(PRICE);
    if (!m) { if (!d.store && !d.items.length && /[A-Za-z]{3}/.test(l) && !/receipt|welcome|thank|server|:/i.test(l) && !/\d{3}/.test(l)) d.store = l.replace(/[^\w&' .-]/g, '').trim().slice(0, 50); held = /[A-Za-z]{3}/.test(l) && !dm ? l : ''; continue; }
    const c = money(m); let n = l.slice(0, m.index).replace(/[.\s$:*-]+$/, '').trim();
    if (!/[A-Za-z]{2}/.test(n)) n = held; held = '';
    if (/sub\s*-?\s*[tl][o0]t|^sub\b|^net\b|food total/i.test(n)) { d.printedSub ||= c; over = true; continue; }
    if (/\b(sales )?(tax|hst|gst|pst|vat|taxes)\b/i.test(n) && !/total/i.test(n)) { d.tax += c; over = true; continue; }
    if (/\b(tip|gratuity)\b/i.test(n) && !/suggest|\d ?%.*\d ?%/i.test(n)) { if (!d.tip) d.tip = c; continue; }
    if (/service (charge|fee)|surcharge|delivery|\bfee\b/i.test(n)) { d.other += c; continue; }
    if (/discount|coupon|promo|\bcomp\b/i.test(n) || c < 0) { d.other -= Math.abs(c); continue; }
    if (/\b(grand |order )?[t7][o0]ta[l1i]\b|amount due|balance due/i.test(n)) { d.printed = Math.max(d.printed, c); over = true; continue; }
    if (over || SKIP.test(n) || c === 0) continue;
    n ||= 'Item';
    n = n.replace(/^[^\w]+/, ''); const q = n.match(/^(\d{1,2})\s*[xX@]?\s+(?=[A-Za-z])/); let k = 1;
    if (q) { n = n.slice(q[0].length); if (+q[1] > 1 && +q[1] <= 12 && c % +q[1] === 0) k = +q[1]; }
    n = n.replace(/\s*[@xX]?\s*\$?\d+[.,]\d[\d¢c]?\s*(ea\.?|each)?$/i, '').replace(/\s+/g, ' ').trim(); if (n === n.toUpperCase()) n = n[0] + n.slice(1).toLowerCase();
    for (let j = 0; j < k; j++) d.items.push({ name: n.slice(0, 60), cents: c / k });
  }
  let sub = d.items.reduce((a, i) => a + i.cents, 0);
  // A nameless last line as big as everything above it is the total with its label unread.
  const end = d.items.at(-1);
  if (d.items.length > 2 && end.name === 'Item' && end.cents >= sub - end.cents) { d.items.pop(); sub -= end.cents; d.printed ||= end.cents; }
  // Misread extras are worse than missing ones: drop anything that can't be true.
  if (d.tax > sub * .3) d.tax = 0;
  if (Math.abs(d.other) > sub * .6) d.other = 0;
  if (d.tip > sub) d.tip = 0;
  if (d.printed && d.printed < sub * .4) d.printed = 0;
  // Items match the printed subtotal but the tax was misread or missing: the gap to the total is the tax.
  const base = sub + d.other, fits = x => Math.abs(x - d.printed) < 2;
  if (d.printed && d.printedSub && (Math.abs(sub - d.printedSub) < 2 || Math.abs(base - d.printedSub) < 2) && !fits(base + d.tax + d.tip) && !fits(base + d.tax)) {
    const gap = d.printed - base - d.tip; if (gap >= 0 && gap < sub * .45) { d.tax = gap; d.guess = true; }
  }
  const T = sub + d.tax + d.tip + d.other;
  // Printed total was before the tip line, or the tip was written by hand: leave the tip for the person to add.
  d.adds = d.items.length > 0 && d.printed > 0 && (Math.abs(T - d.printed) < 2 || Math.abs(T - d.tip - d.printed) < 2); d.ok = d.adds && !d.guess;
  if (d.store.length > 4 && d.store === d.store.toUpperCase()) d.store = d.store.toLowerCase().replace(/(^|[\s&.-])[a-z]/g, x => x.toUpperCase());
  d.score = Math.min(20, d.items.length) + (d.ok ? 200 : d.adds ? 100 : 0) + (d.printedSub && Math.abs(sub - d.printedSub) < 2 ? 50 : 0) + (d.printed ? 3 : 0) + (d.tax ? 1 : 0) + (d.tip ? 1 : 0) + (d.store ? .5 : 0);
  return d;
}
