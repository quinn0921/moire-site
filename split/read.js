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

let worker; const start = () => worker ??= new Worker(new URL('./ocr/scan.js', import.meta.url), { type: 'module' });
/** Fetch the reader while the person is still taking the photo. */
export const warm = () => { try { start().postMessage({ warm: true }); } catch {} };
/** Finds the printed lines and works out items, tax, tip and total. onProgress gets 0 to 1. */
export async function readReceipt(canvas, onProgress = () => {}) {
  start();
  const im = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height), { sort } = await import('./ocr/lines.js');
  const { rows, got, ms } = await new Promise((ok, no) => {
    const fail = e => { worker?.terminate(); worker = null; no(new Error(e.message || e)); };
    worker.onerror = fail; worker.onmessage = ({ data: d }) => d.error ? fail(d.error) : d.done ? ok(d.done) : onProgress(d.p);
    worker.postMessage({ im: { data: im.data, width: im.width, height: im.height } }, [im.data.buffer]);
  });
  return Object.assign(sort(rows), { rows, got, ms });
}
