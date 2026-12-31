// Runs in a worker: finds and reads the printed text in a receipt photo, on the phone itself.
// Models: PP-OCRv6 small (Apache 2.0), text reader cut down to Latin letters. Engine: ONNX Runtime Web (MIT).
import * as ort from './ort.js';
import { layout, sort } from './lines.js?v=4';
ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = { mjs: new URL('./ort-wasm.js', import.meta.url).href };
const at = f => new URL(f, import.meta.url).href, PARTS = [['read.pack', 3202556], ['find.pack', 2670172], ['ort-wasm.wasm', 14848852]], ALL = PARTS.reduce((n, p) => n + p[1], 0);
let kit, down = 0, hear = null, took = {}; const heard = () => hear?.(Math.min(1, down / ALL));
/** Download with progress, kept on the phone for next time. */
async function get(name) {
  let c = null; try { c = await caches.open('split-reader-3'); const hit = await c.match(at(name)); if (hit) { const b = await hit.arrayBuffer(); down += b.byteLength; heard(); return b; } } catch {}
  const r = await fetch(at(name)); if (!r.ok) throw new Error('download'); const bits = []; let n = 0;
  for (const rd = r.body.getReader(); ;) { const { done, value } = await rd.read(); if (done) break; bits.push(value); n += value.length; down += value.length; heard(); }
  const out = new Uint8Array(n); n = 0; for (const b of bits) { out.set(b, n); n += b.length; } took.fresh = true;
  c?.put(at(name), new Response(out)).catch(() => {}); return out.buffer;
}
/** The models travel as small whole numbers with a scale per row. This turns them back into ONNX. */
function unpack(buf) {
  const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), skel = new Uint8Array(buf, 4 + n, h.skel), out = new Uint8Array(h.size);
  let s = 4 + n + Math.ceil(h.skel / 4) * 4, q = s + 4 * h.parts.reduce((a, p) => a + p[2], 0), from = 0, to = 0;
  for (const [o, len, rows] of h.parts) {
    out.set(skel.subarray(from, from + o - to), to); from += o - to; to = o + len * 4;
    const scale = new Float32Array(buf, s, rows), w = new Int8Array(buf, q, len), f = new Float32Array(len), per = len / rows; for (let r = 0, i = 0; r < rows; r++) for (let k = 0; k < per; k++, i++) f[i] = w[i] * scale[r];
    out.set(new Uint8Array(f.buffer), o); s += rows * 4; q += len;
  }
  out.set(skel.subarray(from), to); return out;
}
const load = () => kit ??= (async () => {
  const t = performance.now(), [read, find, wasm, letters] = await Promise.all([...PARTS.map(p => get(p[0])), fetch(at('letters.json')).then(r => r.json()).then(l => l.map(c => c > '\u00ff' && c < '\u0180' ? null : c))]);
  took.down = performance.now() - t; ort.env.wasm.wasmBinary = wasm;
  const f = await ort.InferenceSession.create(unpack(find)), r = await ort.InferenceSession.create(unpack(read)); took.start = performance.now() - t - took.down;
  return { find: f, read: r, letters };
})().catch(e => { kit = null; down = 0; throw e; });

/** Pen ink is colored and receipt print is not: paint colored strokes over with the paper around them. */
export function removePen({ data: p, width: w, height: h }) {
  const B = 32, gw = Math.ceil(w / B), gh = Math.ceil(h / B), paper = new Float32Array(gw * gh * 3);
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
    const px = [];
    for (let y = Math.max(0, gy * B - B); y < Math.min(h, gy * B + 2 * B); y += 4) for (let x = Math.max(0, gx * B - B); x < Math.min(w, gx * B + 2 * B); x += 4) { const k = (y * w + x) * 4; px.push([p[k] + p[k + 1] + p[k + 2], k]); }
    px.sort((a, b) => a[0] - b[0]); const k = px[Math.floor(px.length * .8)][1]; for (let c = 0; c < 3; c++) paper[(gy * gw + gx) * 3 + c] = Math.max(1, p[k + c]);
  }
  const ink = new Uint8Array(w * h), tint = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = (y * w + x) * 4, g = (((y / B) | 0) * gw + ((x / B) | 0)) * 3, r = p[k] / paper[g], q = p[k + 1] / paper[g + 1], b = p[k + 2] / paper[g + 2], hi = Math.max(r, q, b), lo = Math.min(r, q, b);
    if (lo < .8 && hi - lo > .09) tint[y * w + x] = 1; if (lo < .7 && hi - lo > .2) ink[y * w + x] = 1;
  }
  const grow = 2; let n = 0;
  for (let pass = 0; pass < 3; pass++) { const more = []; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (!ink[i] && tint[i] && (ink[i - 1] || ink[i + 1] || ink[i - w] || ink[i + w])) more.push(i); } for (const i of more) ink[i] = 1; }
  const out = new Uint8ClampedArray(p);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (ink[y * w + x]) { n++; const g = (((y / B) | 0) * gw + ((x / B) | 0)) * 3;
    for (let v = Math.max(0, y - grow); v <= Math.min(h - 1, y + grow); v++) for (let u = Math.max(0, x - grow); u <= Math.min(w - 1, x + grow); u++) { const k = (v * w + u) * 4; out[k] = paper[g]; out[k + 1] = paper[g + 1]; out[k + 2] = paper[g + 2]; } }
  return { data: out, width: w, height: h, n };
}

/** A tw x th picture whose pixels come from the photo through the map (x, y) -> photo position. */
function sample(im, tw, th, map, W = tw) {
  const out = new Float32Array(3 * th * W), { data: p, width: w, height: h } = im;
  for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
    let [u, v] = map(x + .5, y + .5); u = Math.max(0, Math.min(w - 1.001, u - .5)); v = Math.max(0, Math.min(h - 1.001, v - .5));
    const x0 = u | 0, y0 = v | 0, a = u - x0, b = v - y0, k = (y0 * w + x0) * 4, x1 = 4, y1 = w * 4;
    for (let c = 0; c < 3; c++) { const s = 2 - c; out[c * th * W + y * W + x] = ((p[k + s] * (1 - a) + p[k + x1 + s] * a) * (1 - b) + (p[k + y1 + s] * (1 - a) + p[k + y1 + x1 + s] * a) * b) / 127.5 - 1; }
  }
  return out;
}

/** Smallest rectangle around a blob, leaning at most 45 degrees. */
function fit(pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = q => { const s = []; for (const c of q) { while (s.length > 1) { const [a, b] = s.slice(-2); if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) <= 0) s.pop(); else break; } s.push(c); } return s.slice(0, -1); };
  const H = [...half(pts), ...half([...pts].reverse())]; let best = null;
  for (let i = 0; i < H.length; i++) {
    const a = H[i], b = H[(i + 1) % H.length]; let t = Math.atan2(b[1] - a[1], b[0] - a[0]); t -= Math.round(t / (Math.PI / 2)) * Math.PI / 2;
    const c = Math.cos(t), s = Math.sin(t); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const [x, y] of H) { const u = x * c + y * s, v = y * c - x * s; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const w = u1 - u0 + 1, h = v1 - v0 + 1; if (!best || w * h < best.w * best.h) { const u = (u0 + u1) / 2, v = (v0 + v1) / 2; best = { x: u * c - v * s, y: u * s + v * c, w, h, t }; }
  }
  return best;
}
async function find(im, k) {
  const { find } = await load(), tw = Math.max(32, Math.round(im.width * k / 32) * 32), th = Math.max(32, Math.round(im.height * k / 32) * 32), sx = im.width / tw, sy = im.height / th;
  const r = await find.run({ [find.inputNames[0]]: new ort.Tensor('float32', sample(im, tw, th, (x, y) => [x * sx, y * sy]), [1, 3, th, tw]) }), m = r[find.outputNames[0]].data;
  const seen = new Uint8Array(tw * th), out = [];
  for (let i = 0; i < m.length; i++) if (m[i] > .3 && !seen[i]) {
    const st = [i], edge = []; seen[i] = 1; let sum = 0, n = 0;
    while (st.length) { const j = st.pop(), x = j % tw, y = (j / tw) | 0; sum += m[j]; n++; let rim = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const u = x + dx, v = y + dy; if (u < 0 || v < 0 || u >= tw || v >= th) { rim = 1; continue; } const q = v * tw + u; if (m[q] > .3) { if (!seen[q]) { seen[q] = 1; st.push(q); } } else rim = 1; }
      if (rim) edge.push([x, y]); }
    if (n < 12 || sum / n < .5) continue; const b = fit(edge); if (Math.min(b.w, b.h) < 3) continue;
    const d = b.w * b.h * 1.6 / (2 * (b.w + b.h)); out.push({ x: (b.x + .5) * sx, y: (b.y + .5) * sy, w: (b.w + 2 * d) * sx, h: (b.h + 2 * d) * sy, t: b.t });
  }
  return out;
}
const MINW = globalThis.MINW || 160;
async function read(im, a) {
  const b = { ...a, w: a.w + a.h * .16 };   // a little air, so the last letter is not cut
  const { read, letters } = await load(), tw = Math.max(16, Math.min(2400, Math.ceil(48 * b.w / b.h))), W = Math.max(MINW, Math.ceil(tw / 8) * 8 + 16), c = Math.cos(b.t), s = Math.sin(b.t);
  const px = sample(im, tw, 48, (x, y) => { const u = (x / tw - .5) * b.w, v = (y / 48 - .5) * b.h; return [b.x + u * c - v * s, b.y + u * s + v * c]; }, W);
  const r = await read.run({ [read.inputNames[0]]: new ort.Tensor('float32', px, [1, 3, 48, W]) }), o = r[read.outputNames[0]], [, T, N] = o.dims, d = o.data;
  let text = '', last = 0, sum = 0, n = 0;
  for (let i = 0; i < T; i++) { let k = 0; for (let j = 1; j < N; j++) if (d[i * N + j] > d[i * N + k] && letters[j] !== null) k = j; if (k && k !== last) { text += letters[k]; sum += d[i * N + k]; n++; } last = k; }
  return { ...a, text: text.trim(), score: n ? sum / n : 0 };
}
const turn = im => { const { data: p, width: w, height: h } = im, a = new Uint32Array(p.buffer, p.byteOffset, w * h), o = new Uint32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[x * h + h - 1 - y] = a[y * w + x]; return { data: new Uint8ClampedArray(o.buffer), width: h, height: w }; };

export async function scan(im, tell = () => {}) {
  hear = p => tell(p, true); heard(); await load(); hear = null; const t0 = performance.now(); tell(.03);
  let pic = removePen(im), best = null; const big = Math.max(im.width, im.height), hunt = side => find(pic, Math.min(1, side / big));
  // A quick look first. A closer one only when the numbers don't add up.
  for (const side of [1280, 1760]) {
    let boxes = await hunt(side);
    if (boxes.filter(b => b.h > b.w * 1.5).length > boxes.length * .6 && !best) {   // the photo is on its side
      pic = turn(pic); boxes = await hunt(side);
      const wide = boxes.filter(b => b.w > b.h * 3).slice(0, 6); let s = 0; for (const b of wide) s += (await read(pic, b)).score;
      if (s < wide.length * .8) { pic = turn(turn(pic)); boxes = await hunt(side); }
    }
    boxes = boxes.filter(b => b.w > b.h * .55); tell(.3); const got = []; let i = 0;
    for (const b of boxes) { got.push(await read(pic, b)); tell(.3 + .68 * ++i / boxes.length); }
    const rows = await layout(got.filter(b => b.text && b.score > .5), b => read(pic, b)), d = sort(rows), one = { rows, got, found: boxes.length, ok: d.ok, n: rows.filter(r => r.cents).length };
    if (!best || one.ok || one.n > best.n) best = one;
    if (best.ok || one.n < 2 || big <= side) break;
  }
  return { ...best, ms: [took.down, took.start, performance.now() - t0].map(Math.round), fresh: !!took.fresh };
}
self.onmessage = async ({ data }) => {
  if (data.warm) return void load().catch(() => {});
  try { postMessage({ done: await scan(data.im, (p, wait) => postMessage({ p, wait })) }); } catch (e) { postMessage({ error: String(e?.message || e) }); }
};
