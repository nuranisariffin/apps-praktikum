// Saved games ("Game saya"): kept in IndexedDB and mirrored to the teacher's own account, so the same list
// shows on every device. Cloud: users/{uid}/rphf/{id} details { kind: "game", title, sub, at, v, n, len } +
// rphc/{id}_{i} pieces of the game's JSON (counted in the 30 MB limit).
// A game made on another device is listed at once; its content is fetched the first time it is opened here.
// Local record fields that are not part of the game: cv = cloud version held here, need = newer cloud version.
import * as cloud from "./cloud.js";
import { makeFlush, readPending, writePending } from "./queue.js";

const PEND = "rph_game_pending";
let dbp = null;
const idb = () => (dbp ||= new Promise((res, rej) => {
  const q = indexedDB.open("apps-praktikum-game", 1);
  q.onupgradeneeded = () => q.result.createObjectStore("g", { keyPath: "id" });
  q.onsuccess = () => res(q.result); q.onerror = () => { dbp = null; rej(q.error); };
}));
export const run = async (mode, fn) => { const d = await idb(); return new Promise((res, rej) => { const t = d.transaction("g", mode), r = fn(t.objectStore("g")); t.oncomplete = () => res(r.result); t.onerror = t.onabort = () => rej(t.error); }); };
export const put = (o) => run("readwrite", (s) => s.put(o));
const get = (id) => run("readonly", (s) => s.get(id));
export const all = async () => ((await run("readonly", (s) => s.getAll())) || []);

let changed = () => {};
export const onGames = (fn) => { changed = fn; };
const content = ({ cv, need, far, ...g }) => g;
// Plain ASCII, so that the length here equals the bytes the storage rules count.
const pack = (g, v) => JSON.stringify({ v, ...content(g) }).replace(/[\u0080-\uffff]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
const mark = (id, what) => { const p = readPending(PEND); p[id] = what; writePending(PEND, p); };
export const gamePending = () => Object.keys(readPending(PEND)).length;
export const waiting = () => readPending(PEND);

const flushQ = makeFlush(PEND, "game sync", async (id, what) => {
  if (what === "del") return cloud.fileDelete(id);
  const g = await get(id);
  if (!g || g.far) return;
  const v = Date.now(), s = pack(g, v);
  await cloud.textUpload(id, { kind: "game", title: g.title || "", sub: g.sub || "", at: g.at || v, v }, s);
  // Saved again while it was going up: the newer one follows in the next round.
  const now = await get(id);
  if (now && now.at === g.at) await put({ ...content(now), cv: v });
});
export const gameFlush = () => flushQ().then(() => changed());
addEventListener("online", () => gameFlush());

// Saves on this device first; full = true when the account has no room for it.
export async function gameSave(g) {
  const old = await get(g.id), s = pack(g, Date.now());
  let full = false;
  try { cloud.reserve(g.id, s.length, old?.cv ? pack(old, old.cv).length : 0); } catch (e) { if (e?.code !== "app/quota") throw e; full = true; }
  await put(content(g));
  mark(g.id, "p" + Date.now());
  gameFlush();
  return { full };
}
export async function gameDrop(id) {
  await run("readwrite", (s) => s.delete(id));
  mark(id, "del");
  gameFlush();
}
// The whole game, fetched from the account when this device does not have its latest version.
export async function gameGet(id) {
  const g = await get(id);
  if (!g || !(g.far || g.need)) return g && content(g);
  try {
    const got = await cloud.textDownload(id), o = got && JSON.parse(got.text);
    if (!o || o.v !== got.meta.v) throw new Error("incomplete"); // being uploaded right now
    const { v, ...full } = o;
    await put({ ...full, id, cv: v });
    return { ...full, id };
  } catch (e) {
    console.warn("game", e);
    return g.far ? null : content(g); // offline: an older copy is better than none
  }
}

// list = every game in the account, straight from the server.
let job = Promise.resolve();
export const gamesRemote = (list) => (job = job.then(() => merge(list)).catch((e) => console.warn("games", e)));
async function merge(list) {
  const u = cloud.cloudUser(); if (!u) return;
  const R = new Map(list.map((x) => [x.id, x])), L = (await all()).filter((g) => g.id !== "draf"), have = new Set(L.map((g) => g.id));
  for (const g of L) {
    if (readPending(PEND)[g.id] || cloud.cloudUser() !== u) continue;
    const r = R.get(g.id);
    if (r) { if (r.v !== g.cv && r.v !== g.need) await put(g.far ? stub(r) : { ...g, title: r.title, sub: r.sub, at: r.at, need: r.v }); }
    else if (g.cv || g.far) await run("readwrite", (s) => s.delete(g.id)); // deleted on another device
    else mark(g.id, "p" + Date.now()); // saved before games were kept in the account
  }
  for (const r of list) if (!have.has(r.id) && !readPending(PEND)[r.id] && cloud.cloudUser() === u) await put(stub(r));
  changed();
  if (gamePending()) gameFlush();
}
const stub = (r) => ({ id: r.id, title: r.title, sub: r.sub, at: r.at, far: true, need: r.v });
export const gamesClear = () => { try { localStorage.removeItem(PEND); } catch {} return run("readwrite", (s) => s.clear()); };
