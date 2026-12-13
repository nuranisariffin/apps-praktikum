// The student's own edited lesson plans (Word or PDF), kept in IndexedDB and in the cloud
// (users/{uid}/rphf/{id} details + rphc/{id}_{n} pieces of up to ~700 KB each).
import * as cloud from "./cloud.js";

const DBN = "apps-praktikum-files", ST = "f", PEND = "rph_file_pending";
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
export const MAX_FILE = 6 * 1024 * 1024;

export const kindOf = (name, type) => (/\.pdf$/i.test(name) || type === "application/pdf" ? "pdf" : /\.docx$/i.test(name) ? "docx" : null);

export async function fileSave(file) {
  const kind = kindOf(file.name, file.type);
  if (!kind) throw new Error("Hanya fail Word (.docx) atau PDF diterima.");
  if (file.size > MAX_FILE) throw new Error("Fail melebihi 6 MB. Kecilkan gambar dalam fail dahulu.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const id = "f" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const rec = { id, name: file.name, kind, size: file.size, bytes, u: Date.now() };
  await run("readwrite", (s) => s.put(rec));
  const p = pending(); p[id] = "put"; setPending(p);
  flush();
  return { id, name: file.name, kind, size: file.size, at: new Date().toISOString() };
}
export async function fileDrop(id) {
  if (!id) return;
  await run("readwrite", (s) => s.delete(id));
  const p = pending(); p[id] = "del"; setPending(p);
  flush();
}
// Bytes of a file: from this device, or fetched from the cloud the first time.
export async function fileGet(id) {
  const local = await run("readonly", (s) => s.get(id));
  if (local) return local.bytes;
  const got = await cloud.fileDownload(id).catch(() => null);
  if (!got) return null;
  await run("readwrite", (s) => s.put({ id, ...got.meta, bytes: got.bytes, u: Date.now() }));
  return got.bytes;
}
export const filesClear = () => run("readwrite", (s) => s.clear()).then(() => localStorage.removeItem(PEND));

let busy = false;
export async function flush() {
  if (busy || !cloud.evOnline()) return;
  busy = true;
  try {
    for (const [id, what] of Object.entries(pending())) {
      try {
        if (what === "del") await cloud.fileDelete(id);
        else {
          const r = await run("readonly", (s) => s.get(id));
          if (r) await cloud.fileUpload(id, { name: r.name, kind: r.kind, size: r.size }, r.bytes);
        }
        const q = pending(); if (q[id] === what) { delete q[id]; setPending(q); }
      } catch (e) { console.warn("file sync", e); break; }
    }
  } finally { busy = false; }
}
addEventListener("online", () => flush());
