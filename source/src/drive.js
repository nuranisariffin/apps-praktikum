// Save the student's work to their own Google Drive.
// Google Identity Services token flow, scope drive.file only: the app sees just the files and
// folders it created. Creates "Apps Praktikum" with one subfolder per kind of document, and copies
// every Word/PDF the app downloads into the right subfolder (or saves it there instead of downloading).
import CFG from "./drive-config.js";
import { uiLang } from "./i18n.js";

const SCOPE = "https://www.googleapis.com/auth/drive.file";
const FOLDER = "application/vnd.google-apps.folder";
const ROOT = "Apps Praktikum";
const KEY = "rph_drive", TOK = "rph_drive_tok";
// [category key, folder name BM, label EN]
export const CATS = [
  ["rph", "RPH", "Lesson plans"],
  ["rpt", "RPT", "Yearly plans"],
  ["jurnal", "Jurnal Harian", "Daily reflective journals"],
  ["mingguan", "Jurnal Mingguan", "Weekly journals"],
  ["hadir", "Kehadiran", "Attendance"],
  ["portfolio", "e-Portfolio", "e-Portfolio"],
  ["evidens", "Evidens & Gambar", "Evidence & photos"],
  ["jadual", "Jadual Kelas", "Timetable"],
  ["lain", "Lain-lain", "Others"],
];
const catName = (c) => (CATS.find((x) => x[0] === c) || CATS[CATS.length - 1])[1];

export function catOf(name) {
  if (/^(RPH|LessonPlan)_/i.test(name)) return "rph";
  if (/^RPT_/i.test(name)) return "rpt";
  if (/^Jurnal_Harian/i.test(name)) return "jurnal";
  if (/^Jurnal_Mingguan/i.test(name)) return "mingguan";
  if (/^Kehadiran/i.test(name)) return "hadir";
  if (/^e-Portfolio/i.test(name)) return "portfolio";
  if (/^Jadual/i.test(name)) return "jadual";
  if (/^sandaran/i.test(name)) return null; // app backups stay on the device
  if (/^(Senarai|Kelas)/i.test(name)) return "lain";
  return "lain";
}

export const configured = () => !!(CFG && CFG.clientId);
const st = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const setSt = (p) => { const s = { ...st(), ...p }; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} emit(); return s; };
const tok = () => { try { const t = JSON.parse(localStorage.getItem(TOK)); return t && t.exp > Date.now() + 60000 ? t.t : null; } catch { return null; } };
export const connected = () => configured() && !!st().email;
export const state = () => st();

let listeners = [];
export const onChange = (fn) => listeners.push(fn);
function emit() { listeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } }); }

// ---------- Google Identity Services ----------
let gisP = null;
function loadGis() {
  return (gisP ||= new Promise((res, rej) => {
    if (window.google?.accounts?.oauth2) return res();
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client"; s.async = true;
    s.onload = () => res(); s.onerror = () => { gisP = null; rej(new Error(uiLang() === "en" ? "Could not reach Google. Check your internet connection." : "Tidak dapat menghubungi Google. Semak sambungan internet.")); };
    document.head.appendChild(s);
  }));
}
// Must run from a click (Google opens a pop-up).
async function getToken(consent) {
  const t = tok(); if (t && !consent) return t;
  await loadGis();
  return new Promise((res, rej) => {
    const c = google.accounts.oauth2.initTokenClient({
      client_id: CFG.clientId, scope: SCOPE,
      hint: st().email || undefined,
      callback: (r) => {
        if (r.error || !r.access_token) return rej(new Error(r.error_description || r.error || "Google"));
        if (!google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) return rej(new Error(uiLang() === "en" ? "Please tick the box that allows the app to save files in your Drive." : "Sila tandakan kotak yang membenarkan apps menyimpan fail dalam Drive anda."));
        try { localStorage.setItem(TOK, JSON.stringify({ t: r.access_token, exp: Date.now() + (Number(r.expires_in) || 3600) * 1000 })); } catch {}
        res(r.access_token);
      },
      error_callback: (e) => rej(new Error(e?.type === "popup_closed" ? (uiLang() === "en" ? "The Google window was closed." : "Tetingkap Google ditutup.") : e?.type === "popup_failed_to_open" ? (uiLang() === "en" ? "The browser blocked the Google pop-up. Allow pop-ups for this site and try again." : "Pelayar menyekat tetingkap Google. Benarkan pop-up untuk laman ini dan cuba lagi.") : (e?.message || "Google"))),
    });
    c.requestAccessToken({ prompt: consent ? "consent" : "" });
  });
}

// ---------- Drive REST ----------
async function api(path, opt = {}, t) {
  const r = await fetch((path.startsWith("http") ? "" : "https://www.googleapis.com/drive/v3/") + path, {
    ...opt, headers: { Authorization: "Bearer " + t, ...(opt.headers || {}) },
  });
  if (r.status === 401) { localStorage.removeItem(TOK); const e = new Error("auth"); e.auth = true; throw e; }
  if (!r.ok) { let m = r.status + ""; try { m = (await r.json()).error.message; } catch {} const e = new Error(m); e.status = r.status; throw e; }
  return r.status === 204 ? null : r.json();
}
const q = (s) => s.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
async function findOne(t, name, parent, folder) {
  const query = `name='${q(name)}' and '${parent}' in parents and trashed=false` + (folder ? ` and mimeType='${FOLDER}'` : ` and mimeType!='${FOLDER}'`);
  const r = await api(`files?q=${encodeURIComponent(query)}&fields=files(id,name,webViewLink)&spaces=drive&pageSize=10`, {}, t);
  return r.files[0] || null;
}
async function ensureFolder(t, name, parent) {
  const f = await findOne(t, name, parent, true);
  if (f) return f.id;
  const c = await api("files?fields=id", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, mimeType: FOLDER, parents: [parent] }) }, t);
  return c.id;
}
async function folders(t, fresh) {
  const s = st();
  if (!fresh && s.root && s.sub && CATS.every(([k]) => s.sub[k])) return s;
  const root = await ensureFolder(t, ROOT, "root");
  const sub = {};
  for (const [k, name] of CATS) sub[k] = await ensureFolder(t, name, root);
  return setSt({ root, sub });
}
async function uploadTo(t, parent, blob, name) {
  const type = blob.type || (/\.pdf$/i.test(name) ? "application/pdf" : /\.docx$/i.test(name) ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "application/octet-stream");
  const old = await findOne(t, name, parent, false); // same name in the same folder: replace it (Drive keeps the old version)
  const b = "apb" + Math.random().toString(36).slice(2);
  const meta = old ? {} : { name, parents: [parent] };
  const body = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${type}\r\n\r\n`, blob, `\r\n--${b}--`]);
  const url = "https://www.googleapis.com/upload/drive/v3/files" + (old ? "/" + old.id : "") + "?uploadType=multipart&fields=id,name,webViewLink";
  return api(url, { method: old ? "PATCH" : "POST", headers: { "Content-Type": "multipart/related; boundary=" + b }, body }, t);
}

// ---------- public ----------
export async function connect() {
  const t = await getToken(true);
  const me = await api("about?fields=user(emailAddress,displayName)", {}, t);
  const prev = st();
  if (prev.email && prev.email !== me.user.emailAddress) setSt({ root: null, sub: null, log: [] });
  setSt({ email: me.user.emailAddress, who: me.user.displayName || "", auto: prev.auto ?? true, only: prev.only ?? false });
  await folders(t, true);
  flushQueue();
  return st();
}
export function disconnect() {
  const t = tok();
  try { if (t && window.google?.accounts?.oauth2) google.accounts.oauth2.revoke(t, () => {}); } catch {}
  localStorage.removeItem(TOK); localStorage.removeItem(KEY);
  queue.length = 0;
  emit();
}
export const setPref = (p) => setSt(p);
export const folderUrl = (cat) => { const s = st(); const id = cat ? s.sub?.[cat] : s.root; return id ? "https://drive.google.com/drive/folders/" + id : null; };
export const queued = () => queue.length;

const queue = []; // files waiting for the student to reconnect (the hour-long Google pass ran out)
let busy = false;
async function doSave(blob, name, cat) {
  const t = tok(); if (!t) { const e = new Error("auth"); e.auth = true; throw e; }
  let s = await folders(t);
  let r;
  try { r = await uploadTo(t, s.sub[cat], blob, name); }
  catch (e) { if (e.status !== 404) throw e; s = await folders(t, true); r = await uploadTo(t, s.sub[cat], blob, name); } // folder was deleted in Drive
  const log = [{ n: name, c: cat, l: r.webViewLink, at: Date.now() }, ...(st().log || []).filter((x) => !(x.n === name && x.c === cat))].slice(0, 15);
  setSt({ log });
  return r;
}
export async function save(blob, name, cat = catOf(name)) {
  if (!connected()) return null;
  toast(uiLang() === "en" ? `Saving to Google Drive › ${catName(cat)}…` : `Menyimpan ke Google Drive › ${catName(cat)}…`);
  try {
    const r = await doSave(blob, name, cat);
    toast((uiLang() === "en" ? "✓ Saved to Google Drive › " : "✓ Disimpan ke Google Drive › ") + catName(cat), r.webViewLink);
    return r;
  } catch (e) {
    if (e.auth) { queue.push({ blob, name, cat }); askReconnect(); return null; }
    console.error(e);
    toast((uiLang() === "en" ? "⚠ Not saved to Drive: " : "⚠ Gagal simpan ke Drive: ") + (e.message || e), null, 7000, true);
    return null;
  }
}
function askReconnect() {
  const en = uiLang() === "en";
  toast(en ? `${queue.length} file(s) waiting. Google needs you to confirm again.` : `${queue.length} fail menunggu. Google perlu pengesahan semula.`, null, 0, false,
    [en ? "Save to Drive" : "Simpan ke Drive", async () => { try { await getToken(false); flushQueue(); } catch (e) { toast("⚠ " + e.message, null, 6000, true); } }]);
}
async function flushQueue() {
  if (busy || !queue.length) return;
  busy = true;
  try { while (queue.length) { const x = queue.shift(); const r = await save(x.blob, x.name, x.cat); if (!r) break; } }
  finally { busy = false; emit(); }
}
// Ask Google again (from a click) before a batch of saves.
export const refresh = () => getToken(false);

// ---------- catch downloads ----------
// Every Word/PDF/backup the app makes ends in a click on a temporary <a download href="blob:…">
// (our own code, html2pdf/jsPDF's FileSaver). Remember each blob URL's Blob so it can be copied to Drive.
export function hookDownloads() {
  if (!configured() || URL.__drv) return;
  URL.__drv = true;
  const blobs = new Map();
  const mk = URL.createObjectURL.bind(URL), rv = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = (o) => { const u = mk(o); if (o instanceof Blob) blobs.set(u, o); return u; };
  URL.revokeObjectURL = (u) => { setTimeout(() => blobs.delete(u), 60000); return rv(u); };
  const A = HTMLAnchorElement.prototype, click = A.click, disp = EventTarget.prototype.dispatchEvent;
  const take = (a) => {
    if (a.__drv || !a.download || !a.href.startsWith("blob:") || !blobs.has(a.href) || !connected()) return false;
    const s = st(), cat = a.dataset.drive || catOf(a.download);
    if (!s.auto || !cat) return false;
    a.__drv = true;
    save(blobs.get(a.href), a.download, cat);
    return !!s.only; // true: Drive only, skip the download
  };
  A.click = function () { if (take(this)) return; return click.call(this); };
  EventTarget.prototype.dispatchEvent = function (ev) {
    if (this instanceof HTMLAnchorElement && ev?.type === "click" && take(this)) return true;
    return disp.call(this, ev);
  };
}

// ---------- toast ----------
let tEl, tTimer;
function toast(text, link, ms = 4500, err, action) {
  if (!tEl) {
    tEl = document.createElement("div"); tEl.className = "dtoast no-print"; tEl.setAttribute("role", "status");
    document.body.appendChild(tEl);
  }
  clearTimeout(tTimer);
  tEl.className = "dtoast no-print" + (err ? " err" : "");
  tEl.innerHTML = "";
  const s = document.createElement("span"); s.textContent = text; tEl.appendChild(s);
  if (link) { const a = document.createElement("a"); a.href = link; a.target = "_blank"; a.rel = "noopener"; a.textContent = uiLang() === "en" ? "Open" : "Buka"; tEl.appendChild(a); }
  if (action) { const b = document.createElement("button"); b.type = "button"; b.textContent = action[0]; b.onclick = action[1]; tEl.appendChild(b); }
  const x = document.createElement("button"); x.type = "button"; x.className = "x"; x.textContent = "×"; x.onclick = () => (tEl.hidden = true); tEl.appendChild(x);
  tEl.hidden = false;
  if (ms) tTimer = setTimeout(() => (tEl.hidden = true), ms);
}
