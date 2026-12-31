// Reads a receipt photo on the phone itself. The photo is not sent to any outside service.
export async function shrink(file, max = 3000) {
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

/** True when the picture is in focus, or has no pale paper in it: a photo with no writing is then really not a receipt. */
function glance(src) {
  const k = 1000 / Math.max(src.width, src.height), w = Math.round(src.width * k), h = Math.round(src.height * k), c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h); const p = x.getImageData(0, 0, w, h).data, edges = []; let pale = 0;
  for (let i = 0; i < p.length - 8; i += 4) { const hi = Math.max(p[i], p[i + 1], p[i + 2]), lo = Math.min(p[i], p[i + 1], p[i + 2]); if (lo > 100 && hi - lo < hi * .25) pale++; if ((i / 4) % w < w - 2) edges.push(Math.abs(p[i + 1] - p[i + 5])); }
  edges.sort((a, b) => b - a); return pale < w * h * .12 || edges[Math.floor(edges.length * .01)] > 32;
}
let worker; const start = () => worker ??= new Worker(new URL('./ocr/scan.js?v=5', import.meta.url), { type: 'module' });
/** Fetch the reader while the person is still taking the photo. */
export const warm = () => { try { start().postMessage({ warm: true }); } catch {} };
/** Finds the printed lines and works out items, tax, tip and total. onProgress gets 0 to 1, and true while the reader is still downloading. */
export async function readReceipt(canvas, onProgress = () => {}) {
  start(); const sharpOrDark = glance(canvas);
  const im = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height), { sort } = await import('./ocr/lines.js?v=5');
  const { rows, got, found, ms, fresh } = await new Promise((ok, no) => {
    const fail = e => { worker?.terminate(); worker = null; no(new Error(e.message || e)); };
    worker.onerror = fail; worker.onmessage = ({ data: d }) => d.error ? fail(d.error) : d.done ? ok(d.done) : onProgress(d.p, d.wait);
    worker.postMessage({ im: { data: im.data, width: im.width, height: im.height } }, [im.data.buffer]);
  });
  // Not a receipt: hardly any writing, or plenty of clearly read writing with no amounts and no receipt words.
  // A blurry receipt is a soft picture with pale paper in it, or many lines read badly. Neither counts as this.
  const said = got.map(b => b.text).join(' '), money = /\d[.,]\s?\d{2}\b|[$€£]\s?\d/.test(said) || rows.some(r => r.cents), words = /total|tax|\bvat\b|\btip\b|receipt|cash|change|visa|order|server|table|qty|invoice|gratuity/i.test(said);
  const sure = got.filter(b => b.score > .85 && b.text.length > 2).length, no = !money && !words && (sure < 8 ? sharpOrDark : sure > found * .7);
  return Object.assign(sort(rows), { no, fresh, rows, got, ms });
}
