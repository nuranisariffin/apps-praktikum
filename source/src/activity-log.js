// Activity history for "Aktiviti Minggu Ini". Lesson plans, journals, attendance, evidence, RPT, games and videos
// carry their own dates, so the feed reads them directly. This log only holds what leaves no date behind
// (timetable, classes, marks, profile, e-Portfolio). One entry per kind, item and day; synced to the account.
export const LOG = "rph_log";
const MAX = 500;
// kind: [icon, BM, English, where a tap goes]
export const KINDS = {
  tt: ["🗓️", "Kemas kini Jadual Kelas", "Updated class timetable", "timetable"],
  ttimg: ["🗓️", "Muat naik Jadual Kelas", "Uploaded class timetable", "timetable"],
  kls: ["🏫", "Tambah kelas", "Added a class", "kelas"],
  murid: ["👧", "Tambah murid", "Added pupils", "kelas"],
  pmurid: ["👧", "Kemas kini profil murid", "Updated pupil profile", "kelas"],
  gmurid: ["🖼️", "Tambah gambar murid", "Added pupil photo", "kelas"],
  markah: ["💯", "Rekod markah", "Recorded marks", "kelas"],
  borang: ["📋", "Muat naik borang maklum balas murid", "Uploaded pupil feedback form", "kelas"],
  profil: ["👤", "Kemas kini profil", "Updated profile", "settings"],
  pf: ["📁", "Jana e-Portfolio", "Made e-Portfolio", "portfolio"],
};
const parse = (s) => { try { const a = JSON.parse(s); return Array.isArray(a) ? a.filter((x) => x?.id && x.at) : []; } catch { return []; } };
const tidy = (a) => a.sort((x, y) => y.at - x.at || (x.id < y.id ? -1 : 1)).slice(0, MAX);
export const readLog = () => parse(localStorage.getItem(LOG));

// n = how many were added this time (0 = not a count)
export function logAct(k, ref = "", sub = "", n = 0) {
  const d = new Date(), id = [k, ref, d.getFullYear(), d.getMonth() + 1, d.getDate()].join("|");
  const a = readLog(), old = a.find((x) => x.id === id);
  try { localStorage.setItem(LOG, JSON.stringify(tidy([{ id, k, s: String(sub).slice(0, 120), n: n ? (old?.n || 0) + n : 0, at: d.getTime() }, ...a.filter((x) => x !== old)]))); }
  catch { return; } // a full browser must never stop the work itself
  dispatchEvent(new Event("rph-log"));
}
// Two devices may both have added entries: keep them all. The same input always gives the same text.
export function mergeLog(a, b) {
  const m = new Map();
  for (const x of [...parse(a), ...parse(b)]) {
    const o = m.get(x.id);
    if (!o || x.at > o.at || (x.at === o.at && JSON.stringify(x) > JSON.stringify(o))) m.set(x.id, x);
  }
  return JSON.stringify(tidy([...m.values()]));
}
