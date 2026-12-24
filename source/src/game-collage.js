// One ChatGPT collage → many card pictures. The app writes the prompt, finds the grid lines in the
// returned picture, cuts it up in the browser and puts each piece on the cards that carry its text.

// Eight square cells in a 4 x 2 grid: the layout ChatGPT was seen to follow exactly.
export const PER_SHEET = 8;
const key = (t) => String(t || "").trim().toLowerCase();

/** Every labelled card of a draft, matching cards first: [{t, h hint}] without repeats. `need` = content kinds in use. */
export function subjects(d, need) {
  const out = new Map(), add = (t, h = "") => { const k = key(t); if (k && !out.has(k)) out.set(k, { t: t.trim(), h }); };
  if (need.has("pairs")) for (let i = 0; i < d.pairs.length; i += 4) { const four = d.pairs.slice(i, i + 4); four.forEach((p) => add(p.a.t)); four.forEach((p) => add(p.b.t, p.f)); }
  if (need.has("sort")) for (const s of d.sort || []) for (const c of s.items) add(c.t);
  if (need.has("seq")) for (const s of d.seq || []) for (const c of s.o) add(c.t, s.t);
  if (need.has("kata")) for (const k of d.kata || []) add(k.w, k.h);
  if (need.has("qs")) for (const q of d.qs) for (const c of q.opt) add(c.t);
  return [...out.values()];
}
export const sheets = (list) => Array.from({ length: Math.ceil(list.length / PER_SHEET) }, (_, i) => list.slice(i * PER_SHEET, (i + 1) * PER_SHEET));
/** Grid for n pictures as [columns, rows]. */
export const grid = (n) => (n <= 3 ? [Math.max(n, 1), 1] : n === 4 ? [2, 2] : n <= 6 ? [3, 2] : [4, 2]);

export function collagePrompt(list, topic) {
  const [c, r] = grid(list.length), empty = c * r - list.length;
  const shape = c === r ? "segi empat sama" : "melintang (landscape)";
  return `Hasilkan SATU gambar ${shape} berbentuk collage grid yang kemas: ${c} lajur x ${r} baris, jumlah ${c * r} petak segi empat sama yang sama saiz.
${topic ? `Topik: ${topic}\n` : ""}
Isi petak ikut susunan ini, dari kiri ke kanan:
${Array.from({ length: r }, (_, y) => `Baris ${y + 1}:\n` + list.slice(y * c, (y + 1) * c).map((s, x) => `${y * c + x + 1}) ${s.t}${s.h ? ` (${s.h})` : ""}`).join("\n")).join("\n")}${empty ? `\nBiarkan ${empty} petak terakhir putih kosong.` : ""}

Gaya: ilustrasi kartun 3D yang comel untuk murid sekolah, warna terang, cahaya lembut, gaya yang sama untuk semua petak.
Setiap petak: satu objek besar di tengah, latar pemandangan ringkas yang sesuai, objek tidak terkeluar dari petak. Tinggalkan sedikit ruang di bahagian bawah petak.
Organ atau bahagian kecil ditunjukkan sebagai gambar dekat. Jika perkataan tidak boleh dilukis terus, lukis satu situasi yang menunjukkan maksudnya.
Bentuk mesti tepat dari segi fakta.
Pisahkan petak dengan garisan putih lurus yang sama tebal, dari hujung ke hujung gambar.
Jangan letak tulisan, nombor, label, logo atau tera air.`;
}

const load = (file) => new Promise((res, rej) => { const i = new Image(), u = URL.createObjectURL(file); i.onload = () => { URL.revokeObjectURL(u); res(i); }; i.onerror = () => { URL.revokeObjectURL(u); rej(new Error("bad image")); }; i.src = u; });
/** Reads the uploaded collage once: a working canvas and how white every column and row is. */
export async function readCollage(file) {
  const img = await load(file), k = Math.min(1, 1800 / Math.max(img.width, img.height)), w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k));
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const x = cv.getContext("2d", { willReadFrequently: true }); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
  const p = x.getImageData(0, 0, w, h).data, cols = new Float32Array(w), rows = new Float32Array(h);
  for (let j = 0, i = 0; j < h; j++) for (let a = 0; a < w; a++, i += 4) if (p[i] > 228 && p[i + 1] > 228 && p[i + 2] > 228) { cols[a]++; rows[j]++; }
  for (let a = 0; a < w; a++) cols[a] /= h; for (let j = 0; j < h; j++) rows[j] /= w;
  return { cv, cols, rows };
}
// Splits one axis into n bands. A white line near the expected place wins over the exact fraction.
function bands(white, n) {
  const L = white.length, on = (i) => white[i] > 0.93; let a = 0, b = L, hit = 0;
  while (a < L * 0.08 && on(a)) a++; while (b > L * 0.92 && on(b - 1)) b--;
  const step = (b - a) / n, cuts = [[a, a]];
  for (let i = 1; i < n; i++) {
    const mid = a + i * step, lo = Math.floor(mid - step * 0.22), hi = Math.ceil(mid + step * 0.22); let best = null;
    for (let p = lo; p <= hi; p++) { if (!on(p)) continue; let q = p; while (q + 1 <= hi && on(q + 1)) q++; const s = q - p + 1 - Math.abs((p + q) / 2 - mid) * 0.15; if (q - p >= 1 && (!best || s > best[2])) best = [p, q + 1, s]; p = q; }
    if (best) hit++; cuts.push(best || [mid, mid]);
  }
  cuts.push([b, b]);
  return { hit, of: n - 1, list: Array.from({ length: n }, (_, i) => [cuts[i][1], cuts[i + 1][0]]) };
}
/** The grid ChatGPT really drew: the one asked for unless its lines are missing and another grid fits every line. */
export function guessGrid(src, n) {
  const want = grid(n), full = (c, r) => { const x = bands(src.cols, c), y = bands(src.rows, r); return x.hit === x.of && y.hit === y.of; };
  if (full(...want)) return want;
  let best = null;
  for (let c = 1; c <= 6; c++) for (let r = 1; r <= 6; r++) if (c * r >= n && c * r <= n + 5 && c * r > 1 && full(c, r) && (!best || c * r < best[0] * best[1])) best = [c, r];
  return best || want;
}
export function cutCollage({ cv, cols, rows }, c, r) {
  const X = bands(cols, c).list, Y = bands(rows, r).list, out = [];
  for (const [y0, y1] of Y) for (const [x0, x1] of X) {
    const m = Math.min(x1 - x0, y1 - y0) * 0.012, w = Math.max(1, x1 - x0 - 2 * m), h = Math.max(1, y1 - y0 - 2 * m), k = Math.min(1, 520 / Math.max(w, h));
    const o = document.createElement("canvas"); o.width = Math.max(1, Math.round(w * k)); o.height = Math.max(1, Math.round(h * k));
    o.getContext("2d").drawImage(cv, x0 + m, y0 + m, w, h, 0, 0, o.width, o.height); out.push(o.toDataURL("image/jpeg", 0.84));
  }
  return out;
}
/** Puts {text: picture} on every card with that text; returns how many cards changed. */
export function place(d, map) {
  let n = 0; const m = new Map(Object.entries(map).map(([t, i]) => [key(t), i]));
  const set = (c, t) => { const i = m.get(key(t)); if (i) { c.i = i; n++; } };
  for (const p of d.pairs) { set(p.a, p.a.t); set(p.b, p.b.t); }
  for (const q of d.qs) for (const c of q.opt) set(c, c.t);
  for (const s of d.seq || []) for (const c of s.o) set(c, c.t);
  for (const s of d.sort || []) for (const c of s.items) set(c, c.t);
  for (const k of d.kata || []) set(k, k.w);
  return n;
}
/** Text of the cards that already have a picture. */
export function pictured(d) {
  const s = new Set(), add = (c, t) => { if (c.i) s.add(key(t)); };
  for (const p of d.pairs) { add(p.a, p.a.t); add(p.b, p.b.t); }
  for (const q of d.qs) for (const c of q.opt) add(c, c.t);
  for (const x of d.seq || []) for (const c of x.o) add(c, c.t);
  for (const x of d.sort || []) for (const c of x.items) add(c, c.t);
  for (const k of d.kata || []) add(k, k.w);
  return (t) => s.has(key(t));
}
