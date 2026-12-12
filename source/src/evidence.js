// Evidence gallery (photos of lessons, teaching materials, pupils' work, scanned forms).
// Photos are shrunk on the device, kept in IndexedDB (too big for localStorage) and mirrored
// to the user's cloud account: details in evm/{id}, the picture in evi/{id}.
import * as cloud from "./cloud.js";

const DBN = "apps-praktikum", ST = "ev", PEND = "rph_ev_pending";
let dbp = null, onChange = () => {};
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
const getRec = (id) => run("readonly", (s) => s.get(id));
const putRec = (r) => run("readwrite", (s) => s.put(r));
const delRec = (id) => run("readwrite", (s) => s.delete(id));
export const evList = async () => ((await run("readonly", (s) => s.getAll())) || []).filter((r) => !r.del).sort((a, b) => (a.date + a.at < b.date + b.at ? -1 : 1));
export const evClear = () => run("readwrite", (s) => s.clear()).then(() => { localStorage.removeItem(PEND); onChange(); });

const pending = () => { try { return JSON.parse(localStorage.getItem(PEND)) || {}; } catch { return {}; } };
const setPending = (p) => { try { localStorage.setItem(PEND, JSON.stringify(p)); } catch {} };
const META_KEYS = ["item", "sub", "date", "rph", "cap", "w", "h", "at", "u"];
const metaOf = (r) => Object.fromEntries(META_KEYS.map((k) => [k, r[k] ?? null]));

// Shrink a photo to at most 1600 px and under ~700 KB (Firestore keeps up to 1 MiB per document).
export async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image();
    im.src = url;
    await im.decode();
    for (const [max, q] of [[1600, 0.82], [1400, 0.75], [1200, 0.7], [1000, 0.65], [800, 0.6]]) {
      const s = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
      const g = c.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(im, 0, 0, c.width, c.height);
      const d = c.toDataURL("image/jpeg", q);
      if (d.length < 700 * 1024) return { img: d, w: c.width, h: c.height };
    }
    throw new Error("Gambar terlalu besar.");
  } finally { URL.revokeObjectURL(url); }
}

export async function evAdd(fields, file) {
  const { img, w, h } = await shrink(file);
  const now = Date.now();
  const r = { id: now.toString(36) + Math.random().toString(36).slice(2, 6), ...fields, img, w, h, at: new Date().toISOString(), u: now };
  await putRec(r);
  const p = pending(); p[r.id] = "put"; setPending(p);
  flush();
  return r;
}
export async function evUpdate(id, fields) {
  const r = await getRec(id);
  if (!r) return;
  Object.assign(r, fields, { u: Date.now() });
  await putRec(r);
  const p = pending(); if (p[id] !== "put") p[id] = "meta"; setPending(p);
  flush();
}
export async function evRemove(id) {
  await delRec(id);
  const p = pending(); p[id] = "del"; setPending(p);
  flush();
}

let flushing = false;
export async function flush() {
  if (flushing || !cloud.evOnline()) return;
  flushing = true;
  try {
    const p = pending();
    for (const [id, what] of Object.entries(p)) {
      try {
        if (what === "del") await cloud.evDelete(id, Date.now());
        else {
          const r = await getRec(id);
          if (r) await cloud.evPut(id, metaOf(r), what === "put" ? r.img : null);
        }
        const q = pending(); if (q[id] === what) { delete q[id]; setPending(q); }
      } catch (e) { console.warn("evidence sync", e); break; }
    }
  } finally { flushing = false; }
}

// Changes from the cloud (other devices)
export async function applyRemote(changes) {
  const p = pending();
  let changed = false;
  for (const c of changes) {
    if (p[c.id]) continue; // our own change is still on its way
    const local = await getRec(c.id);
    if (c.type === "removed" || c.data.del) { if (local) { await delRec(c.id); changed = true; } continue; }
    if (local && (local.u || 0) >= (c.data.u || 0)) continue;
    let img = local?.img;
    if (!img) img = await cloud.evImage(c.id).catch(() => null);
    if (!img) continue;
    await putRec({ id: c.id, ...c.data, img });
    changed = true;
  }
  if (changed) onChange();
}

export function initEvidence(cb) {
  onChange = cb || onChange;
  addEventListener("online", () => flush());
}
