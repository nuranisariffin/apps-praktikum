// Pupils' photos for "Kenali Kelas Saya". The class lists themselves (names, numbers, notes) live in
// localStorage "rph_kelas" and sync like other settings; each photo is a small square JPEG kept in
// IndexedDB and mirrored to users/{uid}/stp/{pupilId} { d, u } in the teacher's own cloud account.
import * as cloud from "./cloud.js";

const DBN = "apps-praktikum-kelas", ST = "p", PEND = "rph_stp_pending";
let dbp = null;
function idb() {
  return (dbp ||= new Promise((res, rej) => {
    const r = indexedDB.open(DBN, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(ST, { keyPath: "id" });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
}
async function run(mode, fn) {
  const db = await idb();
  return new Promise((res, rej) => {
    const t = db.transaction(ST, mode), req = fn(t.objectStore(ST));
    t.oncomplete = () => res(req?.result);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  });
}
const pending = () => { try { return JSON.parse(localStorage.getItem(PEND)) || {}; } catch { return {}; } };
const setPending = (p) => { try { localStorage.setItem(PEND, JSON.stringify(p)); } catch {} };

// Square crop from the centre, 400 px, ~30–60 KB.
export async function squarePhoto(file, size = 400) {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image();
    im.src = url;
    await im.decode();
    const w = im.naturalWidth, h = im.naturalHeight, s = Math.min(w, h);
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, size, size);
    // faces are usually in the upper part of a portrait photo
    const sy = h > w ? Math.max(0, Math.min(h - s, (h - s) * 0.3)) : 0;
    g.drawImage(im, (w - s) / 2, sy, s, s, 0, 0, size, size);
    return c.toDataURL("image/jpeg", 0.8);
  } finally { URL.revokeObjectURL(url); }
}

export async function photoAll() { const all = (await run("readonly", (s) => s.getAll())) || []; return Object.fromEntries(all.map((r) => [r.id, r])); }
export async function photoPut(id, img) {
  const u = Date.now();
  await run("readwrite", (s) => s.put({ id, img, u }));
  const p = pending(); p[id] = "put"; setPending(p);
  photoFlush();
  return u;
}
export async function photoDel(id) {
  await run("readwrite", (s) => s.delete(id));
  const p = pending(); p[id] = "del"; setPending(p);
  photoFlush();
}
export const photoClear = () => run("readwrite", (s) => s.clear()).then(() => localStorage.removeItem(PEND));

// A photo another device added (the list says version u, this device has none or an older one).
export async function photoFetch(id, u) {
  if (pending()[id]) return null;
  const d = await cloud.blobGet("stp", id).catch(() => null);
  if (!d || !d.d) return null;
  if (u && d.u && d.u < u) return null;
  const rec = { id, img: d.d, u: d.u || u || Date.now() };
  await run("readwrite", (s) => s.put(rec));
  return rec;
}

let flushing = false;
export async function photoFlush() {
  if (flushing || !cloud.evOnline()) return;
  flushing = true;
  try {
    for (const [id, what] of Object.entries(pending())) {
      try {
        if (what === "del") await cloud.blobDel("stp", id);
        else {
          const r = await run("readonly", (s) => s.get(id));
          if (r) await cloud.blobPut("stp", id, { d: r.img, u: r.u });
        }
        const q = pending(); if (q[id] === what) { delete q[id]; setPending(q); }
      } catch (e) { console.warn("pupil photo sync", e); break; }
    }
  } finally { flushing = false; }
}
addEventListener("online", () => photoFlush());

// A whole picture (e.g. the school's timetable), at most 2000 px and under ~750 KB.
export async function fitPhoto(blob, maxSide = 2000) {
  const url = URL.createObjectURL(blob);
  try {
    const im = new Image();
    im.src = url;
    await im.decode();
    for (const [max, q] of [[2000, 0.85], [1700, 0.8], [1400, 0.75], [1200, 0.7], [1000, 0.65]].filter(([m]) => m <= maxSide)) {
      const s = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
      const g = c.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(im, 0, 0, c.width, c.height);
      const d = c.toDataURL("image/jpeg", q);
      if (d.length < 750 * 1024) return d;
    }
    throw new Error("Gambar terlalu besar.");
  } finally { URL.revokeObjectURL(url); }
}
