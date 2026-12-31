// All money is whole cents. Everything the group sees is worked out here from the saved receipts and payments.
export const sum = a => a.reduce((x, y) => x + y, 0);
export const subtotal = r => sum(r.items.map(i => i.cents));
export const total = r => subtotal(r) + r.tax + r.tip + r.other;
const weight = (r, m) => sum(r.items.map(i => i.who.includes(m) ? i.cents / i.who.length : 0));

/** What one person owes on a receipt right now, tax and tip in proportion to what they had. */
export const soFar = (r, m) => { const s = subtotal(r); return s ? Math.round(weight(r, m) * total(r) / s) : 0; };

/** Final split: whole cents that always add up to the exact total. */
export function shares(r) {
  const ids = [...new Set(r.items.flatMap(i => i.who))].sort(), w = ids.map(m => weight(r, m)), W = sum(w), T = total(r);
  if (!W) return {};
  const exact = w.map(x => x * T / W), out = exact.map(x => Math.floor(x + 1e-7));
  let left = T - sum(out);
  exact.map((x, k) => [x - out[k], k]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).forEach(([, k]) => { if (left > 0) { out[k]++; left--; } });
  return Object.fromEntries(ids.map((m, k) => [m, out[k]]));
}

/** Per person: what they put in, what they had, and the difference. */
export function balances(d) {
  const b = Object.fromEntries(d.members.map(m => [m.id, { in: 0, had: 0, net: 0 }]));
  for (const r of d.receipts) if (r.final) { b[r.payer].in += total(r); for (const [m, c] of Object.entries(shares(r))) b[m].had += c; }
  for (const p of d.payments) { b[p.from].in += p.cents; b[p.to].in -= p.cents; }
  for (const x of Object.values(b)) x.net = x.in - x.had;
  return b;
}

/** Fewest simple payments: biggest debt goes to whoever is owed the most. */
export function transfers(d) {
  const b = balances(d), n = Object.entries(b).map(([id, x]) => ({ id, c: x.net })), out = [];
  for (;;) {
    n.sort((x, y) => y.c - x.c || (x.id < y.id ? -1 : 1));
    const top = n[0], low = n.at(-1); if (!top || top.c <= 0 || low.c >= 0) return out;
    const c = Math.min(top.c, -low.c); out.push({ from: low.id, to: top.id, cents: c }); top.c -= c; low.c += c;
  }
}

/** 'paid' for this receipt, 'settled' if they squared up everything afterwards, or ''. */
export function paidState(d, r, m) {
  if (d.payments.some(p => p.r === r.id && p.from === m)) return 'paid';
  if (balances(d)[m].net >= 0) return 'settled';
  return d.payments.some(p => !p.r && p.from === m && p.at >= r.final) ? 'settled' : '';
}
