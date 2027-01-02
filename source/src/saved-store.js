// Saved games ("Game saya") and animation projects ("Video saya"): kept in IndexedDB and mirrored to the
// teacher's own account, so the same list shows on every device. Cloud: users/{uid}/rphf/{id} details
// { kind, title, sub, at, url, v, n, len } + rphc/{id}_{i} pieces of the item's JSON (counted in the 30 MB limit).
// An item made on another device is listed at once; its content is fetched the first time it is opened here.
// Local record fields that are not part of the item: cv = cloud version held here, need = newer cloud version,
// far = only the details are here.
import * as cloud from "./cloud.js";
import { addDict } from "./i18n.js";
import { makeFlush, readPending, writePending } from "./queue.js";

const content = ({ cv, need, far, ...g }) => g;
// Plain ASCII, so that the length here equals the bytes the storage rules count.
const pack = (g, v) => JSON.stringify({ v, ...content(g) }).replace(/[\u0080-\uffff]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));

// An id starts with the time the item was made; at = when it was last saved.
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7).padEnd(5, "0");
export const madeAt = (g) => { const t = parseInt(g.id.slice(0, 8), 36); return g.id.length === 13 && t > 1.7e12 && t <= g.at ? t : g.at; };
const when = (t) => { const d = new Date(t), p = (n) => String(n).padStart(2, "0"); return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}, ${p(d.getHours())}:${p(d.getMinutes())}`; };
export const dates = (g) => { const m = madeAt(g); return `<small class="gm-dt">🗓️ <i>Dibina</i> ${when(m)}${g.at - m > 60000 ? ` · <i>Dikemas kini</i> ${when(g.at)}` : ""}</small>`; };
addDict({ "Dibina": "Created", "Dikemas kini": "Updated", "⏳ Belum sampai ke akaun": "⏳ Not in your account yet" });

function makeStore(dbName, PEND, kind) {
  let dbp = null;
  const idb = () => (dbp ||= new Promise((res, rej) => {
    const q = indexedDB.open(dbName, 1);
    q.onupgradeneeded = () => q.result.createObjectStore("g", { keyPath: "id" });
    q.onsuccess = () => res(q.result); q.onerror = () => { dbp = null; rej(q.error); };
  }));
  const run = async (mode, fn) => { const d = await idb(); return new Promise((res, rej) => { const t = d.transaction("g", mode), r = fn(t.objectStore("g")); t.oncomplete = () => res(r.result); t.onerror = t.onabort = () => rej(t.error); }); };
  const put = (o) => run("readwrite", (s) => s.put(o));
  const get = (id) => run("readonly", (s) => s.get(id));
  const all = async () => ((await run("readonly", (s) => s.getAll())) || []);
  const subs = [], changed = () => subs.forEach((f) => f());
  const mark = (id, what) => { const p = readPending(PEND); p[id] = what; writePending(PEND, p); };
  const pending = () => Object.keys(readPending(PEND)).length;
  const waiting = () => readPending(PEND);

  const flushQ = makeFlush(PEND, `${kind} sync`, async (id, what) => {
    if (what === "del") return cloud.fileDelete(id);
    const g = await get(id);
    if (!g || g.far) return;
    const v = Date.now(), s = pack(g, v);
    await cloud.textUpload(id, { kind, title: g.title || "", sub: g.sub || "", at: g.at || v, url: g.url || "", v }, s);
    // Saved again while it was going up: the newer one follows in the next round.
    const now = await get(id);
    if (now && now.at === g.at) await put({ ...content(now), cv: v });
  });
  const flush = () => flushQ().then(() => changed());
  addEventListener("online", () => flush());

  // Saves on this device first; full = true when the account has no room for it.
  async function save(g) {
    const old = await get(g.id), s = pack(g, Date.now());
    let full = false;
    try { cloud.reserve(g.id, s.length, old?.cv ? pack(old, old.cv).length : 0); } catch (e) { if (e?.code !== "app/quota") throw e; full = true; }
    await put(content(g));
    mark(g.id, "p" + Date.now());
    flush();
    return { full };
  }
  async function drop(id) {
    await run("readwrite", (s) => s.delete(id));
    mark(id, "del");
    flush();
  }
  // The whole item, fetched from the account when this device does not have its latest version.
  async function load(id) {
    const g = await get(id);
    if (!g || !(g.far || g.need)) return g && content(g);
    try {
      const got = await cloud.textDownload(id), o = got && JSON.parse(got.text);
      if (!o || o.v !== got.meta.v) throw new Error("incomplete"); // being uploaded right now
      const { v, ...full } = o;
      await put({ ...full, id, cv: v });
      return { ...full, id };
    } catch (e) {
      console.warn(kind, e);
      return g.far ? null : content(g); // offline: an older copy is better than none
    }
  }

  // list = every item of this kind in the account, straight from the server.
  let job = Promise.resolve();
  const remote = (list) => (job = job.then(() => merge(list)).catch((e) => console.warn(kind, e)));
  async function merge(list) {
    const u = cloud.cloudUser(); if (!u) return;
    const R = new Map(list.map((x) => [x.id, x])), L = (await all()).filter((g) => g.id !== "draf"), have = new Set(L.map((g) => g.id));
    for (const g of L) {
      if (readPending(PEND)[g.id] || cloud.cloudUser() !== u) continue;
      const r = R.get(g.id);
      if (r) { if (r.v !== g.cv && r.v !== g.need) await put(g.far ? stub(r) : { ...g, title: r.title, sub: r.sub, at: r.at, url: r.url || "", need: r.v }); }
      else if (g.cv || g.far) await run("readwrite", (s) => s.delete(g.id)); // deleted on another device
      else mark(g.id, "p" + Date.now()); // saved before items were kept in the account
    }
    for (const r of list) if (!have.has(r.id) && !readPending(PEND)[r.id] && cloud.cloudUser() === u) await put(stub(r));
    changed();
    if (pending()) flush();
  }
  const stub = (r) => ({ id: r.id, title: r.title, sub: r.sub, at: r.at, url: r.url || "", far: true, need: r.v });
  const clear = () => { try { localStorage.removeItem(PEND); } catch {} return run("readwrite", (s) => s.clear()); };
  return { run, put, all, save, drop, load, remote, flush, pending, waiting, clear, onChange: (fn) => { subs.push(fn); } };
}
export const games = makeStore("apps-praktikum-game", "rph_game_pending", "game");
export const videos = makeStore("apps-praktikum-video", "rph_video_pending", "video");
