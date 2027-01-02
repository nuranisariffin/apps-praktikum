// Cloud sync (Firebase Auth + Firestore). Local-first: the app keeps reading and
// writing localStorage; this module mirrors chosen keys to users/{uid}/... and
// applies changes made on other devices back into localStorage.
//
// Firestore layout (one user can only touch their own tree, see firestore.rules):
//   users/{uid}/kv/{key}  -> { v: string|null, u: millis }
//   users/{uid}/rph/{id}  -> { j: JSON string of one RPH, u: millis, del?: true }
//   users/{uid}/evm/{id}  -> evidence photo details { item, sub, date, rph, cap, w, h, u, del? }
//   users/{uid}/evi/{id}  -> the photo itself { d: JPEG data URL } (read only when a device lacks it)
//   users/{uid}/rphf/{id} + rphc/{id}_{n} -> own files, and saved games/video projects (kind "game"/"video"), in pieces
//   users/{uid}/usage/files -> { n: bytes used by evi + rphc + stp, k, id: last item changed, e: email, u }
import { initializeApp } from "firebase/app";
import {
  getAuth, connectAuthEmulator, deleteUser, onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, signInWithPopup, GoogleAuthProvider, sendPasswordResetEmail, signOut,
} from "firebase/auth";
import {
  initializeFirestore, connectFirestoreEmulator, collection, doc, onSnapshot, setDoc, writeBatch, getDoc, getDocs, updateDoc, deleteDoc, serverTimestamp, collectionGroup, runTransaction, query, orderBy, documentId, startAfter, limit, where,
} from "firebase/firestore";
import CONFIG from "./firebase-config.js";

const MAX_DOC = 900 * 1024; // Firestore limit is 1 MiB per document
const LOGO_TOKEN = "@@LOGO@@";
const META = "rph_sync";

let opts, auth, db, user = null, unsubs = [], ready = false, timer = null, statusCb = () => {};
const inflight = new Map(); // path -> hash/u being written
const S = Storage.prototype;
const rawSet = S.setItem, rawRemove = S.removeItem;
const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { v == null ? rawRemove.call(localStorage, k) : rawSet.call(localStorage, k, v); return true; } catch { return false; } };
const meta = () => { try { return JSON.parse(lsGet(META)) || {}; } catch { return {}; } };
const saveMeta = (m) => lsSet(META, JSON.stringify(m));
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36) + s.length; };

export const cloudEnabled = () => !!(CONFIG && CONFIG.apiKey);
// With an admin email set, only accounts the admin created (allowed/{email}) may use the app.
const ADMIN = (CONFIG?.adminEmail || "").trim().toLowerCase();
export const restricted = () => cloudEnabled() && !!ADMIN;
export const isAdmin = () => !!user && !!ADMIN && (user.email || "").toLowerCase() === ADMIN;
let fbApp, emu = false;
export const cloudUser = () => user;

function setStatus(state, msg = "") { statusCb({ state, msg, user }); }

// opts: { histKey, kvKeys, mergeBy: {key: field}, union: {key: (cloud, local) => both}, onRemote(changedKeys), onStatus(s) }
export function initCloud(o) {
  opts = o;
  statusCb = o.onStatus || statusCb;
  if (!cloudEnabled()) return setStatus("off");
  const { adminEmail, ...fbConfig } = CONFIG;
  const app = fbApp = initializeApp(fbConfig);
  auth = getAuth(app);
  db = initializeFirestore(app, {});
  if ((emu = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has("emu"))) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }
  // Notice every local change to a synced key.
  const watched = new Set([o.histKey, ...o.kvKeys]);
  S.setItem = function (k, v) { rawSet.call(this, k, v); if (this === localStorage && watched.has(k)) touched(k); };
  S.removeItem = function (k) { rawRemove.call(this, k); if (this === localStorage && watched.has(k)) touched(k); };
  setStatus("loading");
  onAuthStateChanged(auth, async (u) => {
    stop(); user = u;
    if (!u) return setStatus("out");
    if (restricted() && !isAdmin()) {
      const ok = await checkAccess(u);
      if (user !== u) return;
      if (ok === false) return deny();
    }
    start(u);
  });
  addEventListener("online", () => schedule(10));
  // An app left open must also close when the access period ends.
  const recheck = async () => { const u = user; if (u && expiry && Date.now() > expiry && (await checkAccess(u)) === false && user === u) deny(); };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) recheck(); });
  setInterval(recheck, 10 * 60 * 1000);
}

// ---------- Access period ----------
// Each student account (allowed/{email}) works for 6 months from the day it was created (at),
// but never counted from before PERIOD_START (practicum begins that day; earlier buyers get the full period),
// or until exp when the admin set another date. exp 0 = no limit. The admin account has none.
// firestore.rules enforces the same period; keep PERIOD_MONTHS in step with running() there.
export const PERIOD_MONTHS = 6;
const PERIOD_START = Date.UTC(2027, 0, 11, 4); // 11 January 2027, noon in Malaysia
// Semester 2 buyers: 6 months from this day. The buyer script (mulaSem2) stores it as exp; the admin can set it too.
export const SEM2_START = Date.UTC(2027, 4, 1, 4); // 1 May 2027
export function addMonths(t, n) {
  const d = new Date(t), day = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}
export const expiryOf = (x) => (typeof x?.exp === "number" ? x.exp || null : x ? addMonths(Math.max(x.at || 0, PERIOD_START), PERIOD_MONTHS) : null);
let expiry = null;
export const myExpiry = () => (user && restricted() && !isAdmin() ? expiry : null);
async function deny() {
  const over = expiry && lsGet("rph_exp_over") === "1";
  const msg = over ? `Tempoh guna ${PERIOD_MONTHS} bulan akaun ini telah tamat pada ${new Date(expiry).toLocaleDateString("en-GB")}. Untuk sambung, sila hubungi Nur Anis Ariffin.` : "Akaun ini tidak aktif. Sila hubungi pensyarah / pentadbir apps.";
  await signOut(auth);
  setStatus("denied", msg);
}

// true / false, or null when it cannot be checked (offline): then trust the last answer on this device.
async function checkAccess(u) {
  const key = "rph_access";
  try {
    const d = await getDoc(doc(db, "allowed", (u.email || "").toLowerCase()));
    let ok = d.exists() && d.data().active !== false;
    expiry = d.exists() ? expiryOf(d.data()) : null;
    // Use the server's time from a fresh sign-in token, so turning back the device clock does not help.
    let now = Date.now();
    if (ok && expiry) { try { now = Math.max(now, Date.parse((await u.getIdTokenResult(true)).issuedAtTime) || 0); } catch {} }
    const over = ok && !!expiry && now > expiry;
    if (over) ok = false;
    lsSet("rph_exp_over", over ? "1" : null);
    lsSet("rph_exp", expiry ? String(expiry) : null);
    lsSet(key, ok ? u.uid : null);
    return ok;
  } catch (e) {
    if (e?.code === "permission-denied") { lsSet(key, null); return false; }
    if (lsGet(key) !== u.uid) return null;
    expiry = Number(lsGet("rph_exp")) || null;
    if (expiry && Date.now() > expiry) { lsSet("rph_exp_over", "1"); return false; }
    return true;
  }
}

function touched(k) {
  if (k !== opts.histKey) { const m = meta(); (m.kv ||= {})[k] = Date.now(); saveMeta(m); }
  schedule();
}
function schedule(ms = 1500) { if (!user || !ready) return; clearTimeout(timer); timer = setTimeout(push, ms); }

function stop() { unsubs.forEach((f) => f()); unsubs = []; ready = false; clearTimeout(timer); inflight.clear(); usage = null; usageJob = null; reserved.clear(); refused.clear(); }

function hasLocalData() { return [opts.histKey, ...opts.kvKeys].some((k) => { const v = lsGet(k); return v && v !== "[]" && v !== "{}"; }); }

function start(u) {
  let m = meta();
  if (m.uid !== u.uid || !m.sent) {
    // First sign-in on this device for this account, or the first one after a logout (which keeps only the uid).
    const same = m.uid === u.uid;
    if (m.uid && !same && hasLocalData() && (restricted() || !confirm("Data dalam peranti ini dibuat semasa log masuk dengan akaun lain. Gabungkan data itu ke akaun ini?\n\nPilih Cancel untuk kosongkan data peranti dan muat data akaun ini sahaja."))) {
      [opts.histKey, ...opts.kvKeys].forEach((k) => lsSet(k, null));
      opts.onWipe?.();
    }
    m = { uid: u.uid, first: true, kv: (same && m.kv) || {}, sent: {}, h: {}, ru: {} };
    // Existing local values count as old (u = 1) so values already in the cloud win, and lists get merged.
    for (const k of opts.kvKeys) if (lsGet(k) != null) m.kv[k] ||= 1;
    saveMeta(m);
  }
  setStatus("syncing");
  let got = 0;
  const base = `users/${u.uid}`;
  const onErr = async (e) => {
    console.error(e);
    if (e?.code === "permission-denied" && restricted() && !isAdmin() && (await checkAccess(u)) === false) {
      return deny();
    }
    setStatus("error", errMsg(e));
  };
  unsubs.push(onSnapshot(collection(db, base, "kv"), (s) => { applyKv(s); if (++got === 2) firstDone(); else if (got > 2) opts.onRemote?.(); }, onErr));
  unsubs.push(onSnapshot(collection(db, base, "rph"), (s) => { applyRph(s); if (++got === 2) firstDone(); else if (got > 2) opts.onRemote?.(); }, onErr));
  usage = readUsageCache(u.uid);
  unsubs.push(onSnapshot(doc(db, base, "usage", "files"), (s) => {
    if (s.exists()) setUsage(s.data().n);
    else if (!s.metadata.fromCache) ensureUsage().catch((e) => console.warn("usage", e));
  }, (e) => console.warn("usage", e)));
  // includeMetadataChanges: also tells when an empty list really is empty (answer from the server, not the cache).
  if (opts.onSaved) unsubs.push(onSnapshot(query(collection(db, base, "rphf"), where("kind", "in", ["game", "video"])), { includeMetadataChanges: true }, (s) => {
    if (!s.metadata.fromCache && !s.metadata.hasPendingWrites) opts.onSaved(s.docs.map((d) => ({ id: d.id, ...d.data() })));
  }, (e) => console.warn("saved", e)));
  if (opts.onEvidence) unsubs.push(onSnapshot(collection(db, base, "evm"), (s) => opts.onEvidence(s.docChanges().filter((c) => !s.metadata.hasPendingWrites || c.type === "removed").map((c) => ({ type: c.type, id: c.doc.id, data: c.doc.data() }))), onErr));
}

function firstDone() {
  const m = meta(); delete m.first; saveMeta(m);
  ready = true;
  opts.onRemote?.();
  opts.onReady?.();
  push();
}

function applyKv(snap) {
  const m = meta();
  for (const ch of snap.docChanges()) {
    if (ch.type === "removed" || snap.metadata.hasPendingWrites) continue;
    const k = ch.doc.id, r = ch.doc.data();
    if (!opts.kvKeys.includes(k)) continue;
    const localU = m.kv[k] || 0;
    if (opts.union?.[k] && lsGet(k) != null && r.v != null) {
      // Both sides only ever add: keep everything, and send it back when the cloud lacks something.
      const both = opts.union[k](r.v, lsGet(k));
      lsSet(k, both);
      m.sent[k] = r.u; m.kv[k] = both === r.v ? r.u : Math.max(Date.now(), r.u + 1);
      if (both !== r.v) schedule();
      continue;
    }
    if (m.first && opts.mergeBy[k] && lsGet(k) != null && r.v != null) {
      // First sign-in: merge local and cloud lists instead of choosing one.
      const f = opts.mergeBy[k];
      try {
        const a = JSON.parse(r.v), b = JSON.parse(lsGet(k)), seen = new Set(a.map((x) => x[f]));
        const merged = [...a, ...b.filter((x) => !seen.has(x[f]))];
        lsSet(k, JSON.stringify(merged));
        m.kv[k] = Date.now(); m.sent[k] = r.u; // push the merged list
        continue;
      } catch {}
    }
    if (r.u > localU) {
      lsSet(k, r.v);
      m.kv[k] = m.sent[k] = r.u;
    } else if (r.u >= (m.sent[k] || 0)) m.sent[k] = r.u;
  }
  saveMeta(m);
}

function loadHist() { try { return JSON.parse(lsGet(opts.histKey)) || []; } catch { return []; } }

function packItem(it) {
  let s = JSON.stringify(it);
  const logo = lsGet("rph_logo");
  if (logo && logo.length > 200 && s.includes(logo)) s = s.split(logo).join(LOGO_TOKEN);
  return s;
}
function unpackItem(s) {
  const logo = lsGet("rph_logo") || "";
  return JSON.parse(s.split(LOGO_TOKEN).join(logo));
}

function applyRph(snap) {
  const m = meta();
  let h = loadHist(), changed = false;
  for (const ch of snap.docChanges()) {
    if (ch.type === "removed") continue;
    const id = ch.doc.id, r = ch.doc.data(), path = "rph/" + id;
    if (inflight.get(path) === r.u) continue; // our own write echoing back
    if (r.u <= (m.ru[id] || 0)) continue;
    m.ru[id] = r.u;
    const i = h.findIndex((x) => x.id === id);
    if (r.del) {
      if (i >= 0) { h.splice(i, 1); changed = true; }
      delete m.h[id];
      continue;
    }
    let it; try { it = unpackItem(r.j); } catch { continue; }
    if (i >= 0) h[i] = it; else h.push(it);
    m.h[id] = hash(JSON.stringify(it));
    changed = true;
  }
  if (changed) {
    h.sort((a, b) => (a.at < b.at ? 1 : -1));
    if (!lsSet(opts.histKey, JSON.stringify(h))) setStatus("error", "Storan peranti penuh. Padam beberapa RPH lama.");
  }
  saveMeta(m);
}

async function shrinkImage(dataUrl) {
  // Keep the logo/avatar under the Firestore document limit.
  const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = dataUrl; });
  for (const [max, type, q] of [[1200, "image/png"], [800, "image/png"], [1000, "image/jpeg", 0.85], [700, "image/jpeg", 0.75]]) {
    const s = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
    const g = c.getContext("2d");
    if (type === "image/jpeg") { g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); }
    g.drawImage(im, 0, 0, c.width, c.height);
    const out = c.toDataURL(type, q);
    if (out.length < MAX_DOC) return out;
  }
  return null;
}

async function push() {
  if (!user || !ready) return;
  clearTimeout(timer);
  const m = meta(), base = `users/${user.uid}`, writes = [], skipped = [];
  // Key/value items
  const now = Date.now();
  for (const k of opts.kvKeys) {
    if (!m.kv[k] || m.kv[k] <= (m.sent[k] || 0) || inflight.has("kv/" + k)) continue;
    const u = m.kv[k] === 1 ? now : m.kv[k]; // value kept from before the first sign-in
    let v = lsGet(k);
    if (v != null && v.length > MAX_DOC) {
      if (/^rph_(logo|avatar)$/.test(k) && v.startsWith("data:image")) {
        const small = await shrinkImage(v).catch(() => null);
        if (small) { lsSet(k, small); v = small; } else { skipped.push(k); continue; }
      } else { skipped.push(k); continue; }
    }
    writes.push({ path: "kv/" + k, data: { v, u }, done: (mm) => { mm.sent[k] = Math.max(mm.sent[k] || 0, u); if (mm.kv[k] === 1) mm.kv[k] = u; } });
  }
  // RPH history: one document per RPH
  const h = loadHist(), ids = new Set();
  for (const it of h) {
    if (!it?.id) continue;
    ids.add(it.id);
    const hs = hash(JSON.stringify(it)), path = "rph/" + it.id;
    if (m.h[it.id] === hs || inflight.has(path)) continue;
    const j = packItem(it);
    if (j.length > MAX_DOC) { skipped.push("RPH " + (it.f?.topik || it.id)); continue; }
    writes.push({ path, data: { j, u: now }, done: (mm) => { mm.h[it.id] = hs; mm.ru[it.id] = now; } });
  }
  for (const id of Object.keys(m.h)) {
    const path = "rph/" + id;
    if (ids.has(id) || inflight.has(path)) continue;
    writes.push({ path, data: { del: true, u: now }, done: (mm) => { delete mm.h[id]; mm.ru[id] = now; } });
  }
  if (!writes.length) return setStatus(skipped.length ? "warn" : "ok", skipped.length ? `Terlalu besar untuk awan: ${skipped.join(", ")}` : "");
  setStatus("syncing");
  // Firestore batches hold up to 500 writes and 10 MiB; keep them small.
  const groups = [];
  let g = [], size = 0;
  for (const w of writes) {
    const sz = (w.data.j || w.data.v || "").length;
    if (g.length && (g.length >= 400 || size + sz > 8e6)) { groups.push(g); g = []; size = 0; }
    g.push(w); size += sz;
  }
  if (g.length) groups.push(g);
  try {
    for (const grp of groups) {
      const b = writeBatch(db);
      for (const w of grp) { b.set(doc(db, base, w.path), w.data); inflight.set(w.path, w.data.u); }
      await b.commit();
      const mm = meta();
      if (mm.uid !== user?.uid) return;
      for (const w of grp) { w.done(mm); inflight.delete(w.path); }
      saveMeta(mm);
    }
    setStatus(skipped.length ? "warn" : "ok", skipped.length ? `Terlalu besar untuk awan: ${skipped.join(", ")}` : "");
    // Changes made while we were writing
    schedule(300);
  } catch (e) {
    console.error(e);
    inflight.clear();
    setStatus("error", errMsg(e));
    timer = setTimeout(push, 30000);
  }
}

export function syncNow() { if (user && ready) push(); }

function errMsg(e) {
  const c = e?.code || "";
  const M = {
    "auth/invalid-email": "Format emel tidak betul.",
    "app/bad-username": "Username mesti 3 hingga 30 aksara: huruf kecil, nombor, titik, sengkang atau garis bawah, tanpa jarak.",
    "auth/missing-password": "Sila isi password.",
    "auth/weak-password": "Password terlalu pendek (sekurang-kurangnya 6 aksara).",
    "auth/email-already-in-use": "Emel atau username ini sudah didaftarkan. Sila log masuk, atau pilih nama lain.",
    "auth/invalid-credential": "Emel/username atau password salah.",
    "auth/wrong-password": "Emel atau password salah.",
    "auth/user-not-found": "Akaun dengan emel ini tidak dijumpai.",
    "auth/too-many-requests": "Terlalu banyak cubaan. Cuba lagi selepas beberapa minit.",
    "auth/network-request-failed": "Tiada sambungan internet.",
    "auth/popup-blocked": "Tetingkap Google disekat oleh pelayar. Benarkan pop-up atau guna emel.",
    "auth/popup-closed-by-user": "Log masuk Google dibatalkan.",
    "auth/cancelled-popup-request": "Log masuk Google dibatalkan.",
    "auth/unauthorized-domain": "Domain apps ini belum dibenarkan dalam Firebase (Authentication → Settings → Authorized domains).",
    "auth/operation-not-allowed": "Kaedah log masuk ini belum dihidupkan dalam Firebase.",
    "auth/requires-recent-login": "Sila log keluar dan log masuk semula, kemudian cuba lagi.",
    "permission-denied": "Akses awan ditolak. Semak peraturan Firestore.",
    "unavailable": "Tiada sambungan internet. Data akan sync bila talian kembali.",
    "resource-exhausted": "Had percuma Firebase hari ini telah dicapai. Cuba esok.",
  };
  return M[c] || M[c.replace(/^firestore\//, "")] || (e?.message || String(e));
}

// A plain username (no "@") is stored as a made-up address so Firebase can use it.
export const USER_DOMAIN = "pengguna.apps-praktikum.example.com";
function toEmail(id) {
  id = id.trim().toLowerCase();
  if (id.includes("@")) return id;
  if (!/^[a-z0-9._-]{3,30}$/.test(id)) throw { code: "app/bad-username" };
  return `${id}@${USER_DOMAIN}`;
}
export const displayId = (u) => (u?.email || "").endsWith("@" + USER_DOMAIN) ? u.email.split("@")[0] : u?.email || u?.displayName || "";

const wrap = (p) => p.then(() => ({ ok: true })).catch((e) => ({ ok: false, msg: errMsg(e) }));
const tryWrap = (f) => { try { return wrap(f()); } catch (e) { return Promise.resolve({ ok: false, msg: errMsg(e) }); } };
export const loginEmail = (id, pass) => tryWrap(() => signInWithEmailAndPassword(auth, toEmail(id), pass));
export const registerEmail = (id, pass) => tryWrap(() => createUserWithEmailAndPassword(auth, toEmail(id), pass));
export const loginGoogle = () => wrap(signInWithPopup(auth, new GoogleAuthProvider()));
export const resetPassword = (id) => id.includes("@") ? wrap(sendPasswordResetEmail(auth, id.trim())) : Promise.resolve({ ok: false, msg: "Akaun username tidak boleh tukar password melalui emel. Jika terlupa, daftar akaun baharu (atau guna emel lain kali)." });
export async function logout() {
  if (user && ready) { try { await push(); } catch {} }
  const r = await wrap(signOut(auth));
  if (r.ok && restricted()) {
    // Shared devices: the data is in the cloud, so leave nothing behind for the next person.
    [opts.histKey, ...opts.kvKeys, "rph_access"].forEach((k) => lsSet(k, null));
    opts.onWipe?.();
    const m = meta(); saveMeta({ uid: m.uid });
    opts.onRemote?.();
  }
  return r;
}

export async function changePassword(oldPass, newPass) {
  try {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, oldPass));
    await updatePassword(user, newPass);
    return { ok: true };
  } catch (e) { return { ok: false, msg: errMsg(e) }; }
}

// ---------- Storage limit per student ----------
// Photos and files count; typed text (RPH, journals, lists) does not. The same limit is enforced by
// firestore.rules, which checks that every photo/file write also updates users/{uid}/usage/files by the
// right amount. If QUOTA changes here, change limit() there too.
export const QUOTA = 30 * 1024 * 1024;
const BLOBS = ["evi", "rphc", "stp"], UCACHE = "rph_ruang";
let usage = null, usageJob = null;
const reserved = new Map(); // id -> bytes saved on this device but not uploaded yet
const refused = new Set();  // ids the limit kept out of the cloud
const readUsageCache = (uid) => { try { const c = JSON.parse(lsGet(UCACHE)); return c?.uid === uid ? c.n : null; } catch { return null; } };
function setUsage(n) { usage = n; if (user) lsSet(UCACHE, JSON.stringify({ uid: user.uid, n })); opts.onUsage?.(); }
function quotaError() {
  const en = lsGet("rph_ui_lang") === "en";
  return Object.assign(new Error(en ? "Your 30 MB storage is full. Delete some old photos or files first, then try again. Everything already saved is safe."
    : "Ruang simpanan 30 MB anda sudah penuh. Padam beberapa gambar atau fail lama dahulu, kemudian cuba lagi. Semua yang telah disimpan masih selamat."), { code: "app/quota" });
}
const reservedSum = () => [...reserved.values()].reduce((a, b) => a + b, 0);
// null until it is known (never been online with this version).
export const storage = () => (!user || usage == null ? null : { used: Math.max(0, usage + reservedSum()), limit: isAdmin() ? null : QUOTA, refused: refused.size });
export function setRefused(id, on) { if (on === refused.has(id)) return; on ? refused.add(id) : refused.delete(id); opts.onUsage?.(); }
// Called before a photo/file is saved on the device: throws when it does not fit.
export function reserve(id, bytes, oldBytes = 0) {
  if (!user) return;
  const add = bytes - oldBytes;
  if (!isAdmin() && usage != null && add > 0 && usage + reservedSum() + add > QUOTA) throw quotaError();
  reserved.set(id, add);
  opts.onUsage?.();
}
// Accounts from before the limit: add up what is already stored, once.
function ensureUsage() {
  return (usageJob ||= (async () => {
    const u = user, base = `users/${u.uid}`, ref = doc(db, base, "usage", "files");
    const have = await getDoc(ref);
    if (have.exists()) return;
    let n = 0;
    for (const col of BLOBS) {
      for (let last = null; ;) {
        const s = await getDocs(query(collection(db, base, col), orderBy(documentId()), ...(last ? [startAfter(last)] : []), limit(20)));
        if (s.metadata.fromCache) throw new Error("offline");
        for (const d of s.docs) n += (d.data().d || "").length;
        if (s.docs.length < 20) break;
        last = s.docs[s.docs.length - 1];
      }
    }
    await runTransaction(db, async (tx) => {
      if (!(await tx.get(ref)).exists()) tx.set(ref, { n, k: "", id: "", e: (u.email || "").toLowerCase(), u: Date.now() });
    });
  })().catch((e) => { usageJob = null; throw e; }));
}
// Write (or with data = null delete) one photo/file piece together with the space counter.
async function blobWrite(col, id, data, also) {
  await ensureUsage();
  const base = `users/${user.uid}`, uref = doc(db, base, "usage", "files"), ref = doc(db, base, col, id);
  const n = await runTransaction(db, async (tx) => {
    const us = await tx.get(uref), old = await tx.get(ref);
    const before = us.data().n, after = Math.max(0, before + (data?.d || "").length - (old.exists() ? (old.data().d || "").length : 0));
    if (!isAdmin() && after > QUOTA && after > before) throw quotaError();
    tx.set(uref, { n: after, k: col, id, e: (user.email || "").toLowerCase(), u: Date.now() });
    data ? tx.set(ref, data) : tx.delete(ref);
    also?.(tx);
    return after;
  });
  if (col !== "rphc") reserved.delete(id);
  else { // a file goes up in pieces: its reservation shrinks with each one
    const f = id.replace(/_\d+$/, "");
    if (reserved.has(f)) reserved.set(f, Math.max(0, reserved.get(f) - (data?.d || "").length));
  }
  setUsage(n);
}
// Admin: [{ e: email, n: bytes }] of every account that has opened this version.
export async function listUsage() { return (await getDocs(collectionGroup(db, "usage"))).docs.map((d) => d.data()); }

// ---------- Evidence photos ----------
const evReady = () => !!user && !!db;
export const evOnline = evReady;
export async function evPut(id, meta, dataUrl) {
  if (!evReady()) return false;
  const base = `users/${user.uid}`;
  if (dataUrl) await blobWrite("evi", id, { d: dataUrl }, (tx) => tx.set(doc(db, base, "evm", id), meta));
  else await setDoc(doc(db, base, "evm", id), meta);
  return true;
}
export async function evDelete(id, u) {
  if (!evReady()) return false;
  const base = `users/${user.uid}`;
  await blobWrite("evi", id, null, (tx) => tx.set(doc(db, base, "evm", id), { del: true, u }));
  return true;
}
export async function evImage(id) {
  if (!evReady()) return null;
  const d = await getDoc(doc(db, `users/${user.uid}`, "evi", id));
  return d.exists() ? d.data().d : null;
}

// ---------- Small single-document records (pupils' photos) ----------
export async function blobPut(col, id, data) { if (!evReady()) throw new Error("offline"); await blobWrite(col, id, data); return true; }
export async function blobGet(col, id) { if (!evReady()) return null; const d = await getDoc(doc(db, `users/${user.uid}`, col, id)); return d.exists() ? d.data() : null; }
export async function blobDel(col, id) { if (!evReady()) throw new Error("offline"); await blobWrite(col, id, null); return true; }

// ---------- Own lesson plan files (split into pieces under the 1 MiB document limit) ----------
const PIECE = 700 * 1024;
function b64(u8) { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
function unb64(s) { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
export const fileUpload = (id, meta, bytes) => textUpload(id, meta, b64(bytes));
// s must be plain ASCII. Uploading the same id again replaces it.
export async function textUpload(id, meta, s) {
  if (!evReady()) throw new Error("offline");
  const base = `users/${user.uid}`, n = Math.ceil(s.length / PIECE) || 1;
  // Check the whole file first, so that a file that does not fit leaves no pieces behind.
  await ensureUsage();
  const was = (await getDoc(doc(db, base, "rphf", id))).data();
  if (!isAdmin() && was?.len && s.length > was.len && (usage || 0) + s.length - was.len > QUOTA) throw quotaError();
  if (!isAdmin() && !was?.len && !(await getDoc(doc(db, base, "rphc", `${id}_0`))).exists() && (usage || 0) + s.length > QUOTA) throw quotaError();
  for (let i = 0; i < n; i++) await blobWrite("rphc", `${id}_${i}`, { d: s.slice(i * PIECE, (i + 1) * PIECE) });
  reserved.delete(id);
  await setDoc(doc(db, base, "rphf", id), { ...meta, n, len: s.length, u: Date.now() });
  for (let i = (was?.n || 0) - 1; i >= n; i--) await blobWrite("rphc", `${id}_${i}`, null); // it was longer before
}
export async function fileDownload(id) { const r = await textDownload(id); return r && { meta: r.meta, bytes: unb64(r.text) }; }
export async function textDownload(id) {
  if (!evReady()) return null;
  const base = `users/${user.uid}`;
  const m = await getDoc(doc(db, base, "rphf", id));
  if (!m.exists()) return null;
  const { n, len, ...meta } = m.data();
  let s = "";
  for (let i = 0; i < n; i++) { const c = await getDoc(doc(db, base, "rphc", `${id}_${i}`)); if (!c.exists()) return null; s += c.data().d; }
  return { meta, text: s };
}
export async function fileDelete(id) {
  if (!evReady()) throw new Error("offline");
  const base = `users/${user.uid}`;
  const m = await getDoc(doc(db, base, "rphf", id));
  let n = m.exists() ? m.data().n || 0 : 0;
  // An upload that stopped halfway has pieces but no details yet.
  if (!m.exists()) while ((await getDoc(doc(db, base, "rphc", `${id}_${n}`))).exists()) n++;
  // Last piece first and the details at the end, so that an interrupted deletion can be finished later.
  for (let i = n - 1; i >= 0; i--) await blobWrite("rphc", `${id}_${i}`, null);
  await deleteDoc(doc(db, base, "rphf", id));
  reserved.delete(id);
}

// ---------- Consent to the terms ----------
// users/{uid}/consent/v{n} -> { email, username, v, lang, at }: who agreed to which version, and when (server time).
export async function hasConsent(v) {
  const d = await getDoc(doc(db, `users/${user.uid}/consent/v${v}`));
  if (!d.exists() && d.metadata.fromCache) throw new Error("offline");
  return d.exists();
}
export async function saveConsent(v, lang) {
  const w = setDoc(doc(db, `users/${user.uid}/consent/v${v}`), { email: user.email.toLowerCase(), username: displayId(user), v, lang, at: serverTimestamp() });
  // Offline writes never settle, so give up after a while instead of leaving the button stuck.
  try { await Promise.race([w, new Promise((_, no) => setTimeout(() => no(new Error("timeout")), 15000))]); return { ok: true }; }
  catch (e) { return { ok: false, msg: errMsg(e) }; }
}
// Admin: { email: millis of the latest agreement }
export async function listConsents() {
  const out = {};
  for (const d of (await getDocs(collectionGroup(db, "consent"))).docs) {
    const x = d.data(), t = x.at?.toMillis?.() || 0;
    if (x.email && t >= (out[x.email] || 0)) out[x.email] = t;
  }
  return out;
}

// ---------- Admin: student accounts ----------
let adminAuth = null;
function secondaryAuth() {
  // A second Firebase app so creating a student does not sign the admin out.
  if (!adminAuth) {
    const { adminEmail, ...fbConfig } = CONFIG;
    adminAuth = getAuth(initializeApp(fbConfig, "pentadbir"));
    if (emu) connectAuthEmulator(adminAuth, "http://127.0.0.1:9099", { disableWarnings: true });
  }
  return adminAuth;
}
export async function listStudents() {
  const s = await getDocs(collection(db, "allowed"));
  return s.docs.map((d) => ({ email: d.id, ...d.data() })).sort((a, b) => (a.username || a.email).localeCompare(b.username || b.email));
}
export async function createStudent(id, pass, name) {
  if (!isAdmin()) return { ok: false, msg: "Hanya pentadbir boleh mencipta akaun." };
  let email;
  try { email = toEmail(id); } catch (e) { return { ok: false, msg: errMsg(e) }; }
  const a = secondaryAuth();
  let existed = false;
  try { await createUserWithEmailAndPassword(a, email, pass); }
  catch (e) {
    if (e?.code !== "auth/email-already-in-use") return { ok: false, msg: errMsg(e) };
    existed = true;
  } finally { try { await signOut(a); } catch {} }
  try {
    await setDoc(doc(db, "allowed", email), existed ? { username: displayId({ email }), name: (name || "").trim(), active: true, at: Date.now() } : { username: displayId({ email }), name: (name || "").trim(), active: true, at: Date.now(), pw: pass });
  } catch (e) { return { ok: false, msg: errMsg(e) }; }
  return { ok: true, existed };
}
export async function setStudentActive(email, active) {
  try { await updateDoc(doc(db, "allowed", email), { active }); return { ok: true }; }
  catch (e) { return { ok: false, msg: errMsg(e) }; }
}

// exp: millis of the last day, or 0 for no limit.
// sem2: remember that this is the semester 2 date, so the buyer script can move it if that date changes.
export async function setStudentExpiry(email, exp, sem2) {
  try { await updateDoc(doc(db, "allowed", email), { exp, expSem2: sem2 ? exp : 0 }); return { ok: true }; }
  catch (e) { return { ok: false, msg: errMsg(e) }; }
}

// Remove a student. With the saved password the login itself is deleted too,
// so the same username can be created again with a new password.
export async function deleteStudent(email) {
  if (!isAdmin()) return { ok: false, msg: "Hanya pentadbir boleh memadam akaun." };
  let full = false;
  try {
    const d = await getDoc(doc(db, "allowed", email));
    const pw = d.exists() ? d.data().pw : null;
    if (pw) {
      const a = secondaryAuth();
      try { const c = await signInWithEmailAndPassword(a, email, pw); await deleteUser(c.user); full = true; }
      catch (e) { if (e?.code === "auth/user-not-found" || e?.code === "auth/invalid-credential") full = true; }
      finally { try { await signOut(a); } catch {} }
    }
    await deleteDoc(doc(db, "allowed", email));
    return { ok: true, full };
  } catch (e) { return { ok: false, msg: errMsg(e) }; }
}

// The password the lecturer issued (students cannot change it), for the profile page.
export async function myIssuedPassword() {
  if (!user || !restricted() || isAdmin()) return null;
  try { const d = await getDoc(doc(db, "allowed", (user.email || "").toLowerCase())); return d.exists() ? d.data().pw || null : null; }
  catch { return null; }
}

// ---------- Announcements (notis/{id}: { t, at }) ----------
// Every allowed user can read; only the admin can write (see firestore.rules).
export async function listNotis() {
  if (!user || !db) return null;
  try { const s = await getDocs(collection(db, "notis")); return s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.at || 0) - (a.at || 0)); }
  catch { return null; }
}
export async function addNotis(t) {
  if (!isAdmin()) return { ok: false, msg: "Hanya pentadbir boleh menghantar notis." };
  try { const id = Date.now().toString(36); await setDoc(doc(db, "notis", id), { t: String(t).slice(0, 2000), at: Date.now() }); return { ok: true }; }
  catch (e) { return { ok: false, msg: errMsg(e) }; }
}
export async function delNotis(id) {
  if (!isAdmin()) return { ok: false, msg: "Hanya pentadbir boleh memadam notis." };
  try { await deleteDoc(doc(db, "notis", id)); return { ok: true }; }
  catch (e) { return { ok: false, msg: errMsg(e) }; }
}
