// School calendar 2027 for the yearly plan (RPT). Dates: KPM Kalendar Akademik 2027 (Surat Siaran KPM Bil. 1/2026).
// Group A starts its week on Sunday, group B on Monday. School days per term must add up to the KPM totals: see countDays().
export const YEAR = 2027;
export const GROUPS = {
  A: { name: "Kumpulan A", states: "Kedah, Kelantan, Terengganu", days: ["Ahad", "Isnin", "Selasa", "Rabu", "Khamis"] },
  B: { name: "Kumpulan B", states: "Johor, Melaka, Negeri Sembilan, Pahang, Perak, Perlis, Pulau Pinang, Sabah, Sarawak, Selangor, Kuala Lumpur, Labuan, Putrajaya", days: ["Isnin", "Selasa", "Rabu", "Khamis", "Jumaat"] },
};
const T = {
  baru: ["Sesi persekolahan bermula 4 Januari", "School session starts on 4 January"],
  cny: ["Cuti Tahun Baharu Cina (termasuk Cuti Tambahan KPM)", "Chinese New Year holiday (with KPM additional leave)"],
  cnyT: ["Cuti Tambahan KPM (Tahun Baharu Cina)", "KPM additional leave (Chinese New Year)"],
  p1: ["Cuti Penggal 1 (termasuk Hari Raya Puasa)", "Term 1 break (with Hari Raya Puasa)"],
  puasa: ["Cuti Tambahan KPM (Hari Raya Puasa)", "KPM additional leave (Hari Raya Puasa)"],
  pekerja: ["Cuti Umum (ganti Hari Pekerja)", "Public holiday (in lieu of Labour Day)"],
  korban: ["Cuti Hari Raya Korban dan Hari Wesak (termasuk Cuti Tambahan KPM)", "Hari Raya Korban and Wesak Day holidays (with KPM additional leave)"],
  mid: ["Cuti Pertengahan Tahun", "Mid-year break"],
  muharam: ["Cuti Umum (Awal Muharam)", "Public holiday (Awal Muharam)"],
  agong: ["Cuti Umum (Hari Keputeraan YDP Agong)", "Public holiday (YDP Agong's Birthday)"],
  maulid: ["Cuti Umum (Maulidur Rasul)", "Public holiday (Maulidur Rasul)"],
  maulidG: ["Cuti Umum (ganti Maulidur Rasul)", "Public holiday (in lieu of Maulidur Rasul)"],
  p2: ["Cuti Penggal 2 (termasuk Hari Kebangsaan)", "Term 2 break (with National Day)"],
  msia: ["Cuti Umum (Hari Malaysia)", "Public holiday (Malaysia Day)"],
  deeT: ["Cuti Tambahan KPM (Deepavali)", "KPM additional leave (Deepavali)"],
  deeX: ["Cuti Tambahan KPM (Deepavali), kecuali Sarawak", "KPM additional leave (Deepavali), except Sarawak"],
  dee: ["Cuti Deepavali", "Deepavali holiday"],
  akhir: ["Cuti Akhir Persekolahan", "Year-end break"],
};
// Single days off [month, day, text], and whole weeks off keyed by the first day of the week.
const OFF = {
  A: [[1, 3, "baru"], [3, 14, "puasa"], [5, 2, "pekerja"], [6, 6, "muharam"], [6, 7, "agong"], [8, 15, "maulid"], [9, 16, "msia"], [10, 27, "deeT"], [10, 28, "dee"]],
  B: [[2, 5, "cnyT"], [6, 7, "agong"], [8, 16, "maulidG"], [9, 16, "msia"], [10, 27, "deeX"], [10, 28, "dee"], [10, 29, "deeX"]],
};
// Whole weeks off: [first Sunday, number of weeks, text]; group B is one day later.
const BLOCK = [[2, 7, 1, "cny"], [3, 7, 1, "p1"], [5, 16, 1, "korban"], [5, 23, 2, "mid"], [8, 29, 1, "p2"], [12, 5, 4, "akhir"]];
const DAY = 864e5;
const p2 = (n) => String(n).padStart(2, "0");
const at = (m, d) => Date.UTC(YEAR, m - 1, d);
export const dm = (t) => { const x = new Date(t); return `${p2(x.getUTCDate())}/${p2(x.getUTCMonth() + 1)}`; };

// → [{ wk: 1, from, to, off: [[time, key]] } | { hol: key, from, to }] in date order
export function calendar(g) {
  const shift = g === "B" ? DAY : 0, out = [];
  let wk = 0;
  for (let s = at(1, 3); s <= at(12, 5);) {
    const b = BLOCK.find(([m, d]) => at(m, d) === s);
    const n = b ? b[2] : 1, from = s + shift, to = from + ((n - 1) * 7 + 4) * DAY;
    if (b) out.push({ hol: b[3], from, to });
    else out.push({ wk: ++wk, from, to, off: OFF[g].map(([m, d, k]) => [at(m, d), k]).filter(([t]) => t >= from && t <= to) });
    s += n * 7 * DAY;
  }
  return out;
}
export const label = (k, en) => T[k][en ? 1 : 0];
export const notes = (w, en) => (w.off || []).map(([t, k]) => `${dm(t)}: ${label(k, en)}`);
// School days per term (a term ends at a school break), to check against the totals KPM published.
export function countDays(g) {
  const terms = [0];
  for (const w of calendar(g)) {
    if (w.wk) terms[terms.length - 1] += 5 - w.off.length;
    else if (["p1", "mid", "p2"].includes(w.hol)) terms.push(0);
  }
  return terms;
}

// ---------- spreading the learning standards over the teaching weeks ----------
// sps: [{ t, k, ... }] in DSKP order (t = topic index, k = standard index). Returns W lists.
export function spread(sps, W) {
  const N = sps.length;
  if (!N || W < 1) return Array.from({ length: Math.max(W, 0) }, () => []);
  if (N <= W) return Array.from({ length: W }, (_, i) => [sps[Math.floor((i * N) / W)]]);
  // Even weeks, preferring not to mix two content standards (or two topics) in one week.
  const avg = N / W, max = Math.ceil(avg * 2) + 1;
  const mix = [0]; // running cost of the boundaries between neighbours
  for (let i = 1; i < N; i++) mix[i] = mix[i - 1] + (sps[i].t !== sps[i - 1].t ? 3 : sps[i].k !== sps[i - 1].k ? 0.8 : 0);
  let best = new Array(N + 1).fill(Infinity); best[0] = 0;
  const from = [];
  for (let w = 1; w <= W; w++) {
    const next = new Array(N + 1).fill(Infinity); from[w] = [];
    for (let e = w; e <= N - (W - w); e++) for (let s = Math.max(w - 1, e - max); s < e; s++) {
      if (best[s] === Infinity) continue;
      const c = best[s] + ((e - s - avg) / avg) ** 2 * 4 + mix[e - 1] - mix[s];
      if (c < next[e]) { next[e] = c; from[w][e] = s; }
    }
    best = next;
  }
  const out = [];
  for (let w = W, e = N; w > 0; w--) { const s = from[w][e]; out.unshift(sps.slice(s, e)); e = s; }
  return out;
}
