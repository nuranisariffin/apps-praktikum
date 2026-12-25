// The student's own edited lesson plans (Word or PDF), kept in IndexedDB and in the cloud
// (users/{uid}/rphf/{id} details + rphc/{id}_{n} pieces of up to ~700 KB each).
import * as cloud from "./cloud.js";
import { makeFlush, readPending, writePending } from "./queue.js";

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
const pending = () => readPending(PEND);
const setPending = (p) => writePending(PEND, p);
export const MAX_FILE = 6 * 1024 * 1024;

export const kindOf = (name, type) => (/\.pdf$/i.test(name) || type === "application/pdf" ? "pdf" : /\.docx$/i.test(name) ? "docx" : null);

export async function fileSave(file) {
  const kind = kindOf(file.name, file.type);
  if (!kind) throw new Error("Hanya fail Word (.docx) atau PDF diterima.");
  if (file.size > MAX_FILE) throw new Error("Fail melebihi 6 MB. Kecilkan gambar dalam fail dahulu.");
  const id = "f" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  cloud.reserve(id, Math.ceil(file.size / 3) * 4); // size once stored as base64
  const bytes = new Uint8Array(await file.arrayBuffer());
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

export const flush = makeFlush(PEND, "file sync", async (id, what) => {
  if (what === "del") return cloud.fileDelete(id);
  const r = await run("readonly", (s) => s.get(id));
  if (r) await cloud.fileUpload(id, { name: r.name, kind: r.kind, size: r.size }, r.bytes);
});
export const filesPending = () => Object.keys(pending()).length;
addEventListener("online", () => flush());
