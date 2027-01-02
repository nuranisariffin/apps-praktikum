// Jadual Kelas (class timetable) and Kenali Kelas Saya (class lists with pupils' photos).
// Timetable: localStorage "rph_jadual"; class lists: "rph_kelas" (both synced as settings).
// Pupils' photos: kelas.js (IndexedDB + cloud users/{uid}/stp).
import html2pdf from "html2pdf.js";
import { uiLang } from "./i18n.js";
import { logAct } from "./activity-log.js";
import { feedbackDocx } from "./forms.js";
import { squarePhoto, fitPhoto, photoAll, photoPut, photoDel, photoClear, photoFetch, photoFlush, photoPending } from "./kelas.js";

export const TKEY = "rph_jadual", KKEY = "rph_kelas";
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const en = () => uiLang() === "en";
const loadJ = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const saveJ = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { alert("Storan pelayar penuh."); return false; } };
const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const DAYS_MS = ["Ahad", "Isnin", "Selasa", "Rabu", "Khamis", "Jumaat", "Sabtu"];
const DAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const dayName = (d, short) => { const n = (en() ? DAYS_EN : DAYS_MS)[d]; return short && en() ? n.slice(0, 3) : n; };
const toMin = (t) => { const [h, m] = (t || "0:0").split(":").map(Number); return h * 60 + m; };
const toT = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const t12 = (t) => { const m = toMin(t), h = Math.floor(m / 60), mm = String(m % 60).padStart(2, "0"); return `${h > 12 ? h - 12 : h || 12}:${mm}`; };
let go = () => {};

// ---------- Timetable ----------
function genSlots(start, len, n, after, brk, old = []) {
  const oldTeach = old.filter((s) => !s.brk);
  const out = [];
  let t = toMin(start), ti = 0;
  for (let i = 1; i <= n; i++) {
    out.push({ k: oldTeach[ti++]?.k || rid(), s: toT(t), e: toT(t + len) });
    t += len;
    if (i === after && brk > 0 && i < n) { out.push({ k: old.find((s) => s.brk)?.k || rid(), s: toT(t), e: toT(t + brk), brk: true }); t += brk; }
  }
  return out;
}
const loadTT = () => {
  const t = loadJ(TKEY, null);
  if (t && Array.isArray(t.slots)) return { days: [1, 2, 3, 4, 5], cells: {}, title: "", ...t };
  return (DEF ||= { days: [1, 2, 3, 4, 5], slots: genSlots("07:30", 30, 10, 5, 20), cells: {}, title: "" });
};
let DEF = null; // default timetable kept until first saved (so period keys stay the same)
let TT = null, ttEditing = false, ttSel = null;
const saveTT = (k = "tt") => { TT.u = Date.now(); if (saveJ(TKEY, TT) && k) logAct(k); };
const PALETTE = [["#fde2b8", "#8a5a12"], ["#cfe8c9", "#2f6b4f"], ["#cde6f5", "#1f5f86"], ["#f7d0da", "#93324d"], ["#e3d7f5", "#5b3d8f"], ["#fff1a8", "#7a6400"], ["#d3efe8", "#1d6b5a"], ["#f9d9c4", "#8f4520"], ["#dde3ea", "#3b4a5a"], ["#e9f1c2", "#566b12"]];
const liveCells = () => { const ks = new Set(TT.slots.filter((s) => !s.brk).map((s) => s.k)); return Object.entries(TT.cells).filter(([key]) => { const [d, k] = key.split("_"); return TT.days.includes(Number(d)) && ks.has(k); }).map(([, c]) => c); };
function subjColors() {
  const subs = [...new Set(liveCells().map((c) => (c.mp || "").trim()).filter(Boolean).map((x) => x.toLowerCase()))].sort();
  return Object.fromEntries(subs.map((s, i) => [s, PALETTE[i % PALETTE.length]]));
}
const cellOf = (d, k) => TT.cells[`${d}_${k}`];
const same = (a, b) => a && b && (a.mp || "") === (b.mp || "") && (a.kls || "") === (b.kls || "") && (a.note || "") === (b.note || "") && (a.s || "") === (b.s || "") && (a.e || "") === (b.e || "");
const filled = (c) => c && (c.mp || c.kls || c.note);

// One lesson can cover several periods: every period it covers holds the same details, and back-to-back equal periods show as one box.
// A lesson whose time does not follow the period columns, or that goes across the break, also holds its own time (s, e).
// runOf gives the first and last slot index of the box that slot i belongs to (it never crosses a break).
function runOf(d, i) {
  const c = cellOf(d, TT.slots[i].k), eq = (j) => TT.slots[j] && !TT.slots[j].brk && same(c, cellOf(d, TT.slots[j].k));
  let a = i, b = i;
  if (filled(c)) { while (eq(a - 1)) a--; while (eq(b + 1)) b++; }
  return [a, b];
}
const boxTime = (d, a, b) => { const c = cellOf(d, TT.slots[a].k); return c?.s && c.e ? [c.s, c.e] : [TT.slots[a].s, TT.slots[b].e]; };
// Periods (slot indexes) that a time covers: at least half of the period, or else the one it overlaps most
function covers(s, e) {
  const ov = TT.slots.map((x) => (x.brk ? 0 : Math.max(0, Math.min(toMin(e), toMin(x.e)) - Math.max(toMin(s), toMin(x.s)))));
  const out = ov.flatMap((o, i) => (o > 0 && o * 2 >= toMin(TT.slots[i].e) - toMin(TT.slots[i].s) ? [i] : []));
  const top = Math.max(0, ...ov);
  return out.length || !top ? out : [ov.indexOf(top)];
}
const durText = (m) => { const h = Math.floor(m / 60), r = m % 60; return [h ? `${h} ${en() ? "h" : "jam"}` : "", r || !h ? `${r} min` : ""].filter(Boolean).join(" "); };

const sortedDays = () => [...TT.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
function tableHtml(editing, col) {
  const days = sortedDays(), now = new Date(), today = now.getDay(), nowM = now.getHours() * 60 + now.getMinutes();
  const head = `<tr><th class="day">${en() ? "Day" : "Hari"}</th>${TT.slots.map((s, i) => `<th>${s.brk ? (en() ? "Break" : "Rehat") : `${TT.slots.slice(0, i + 1).filter((x) => !x.brk).length}`}<small>${t12(s.s)}–${t12(s.e)}</small></th>`).join("")}</tr>`;
  const rows = days.map((d, ri) => {
    let tds = "";
    for (let i = 0; i < TT.slots.length; i++) {
      const s = TT.slots[i];
      if (s.brk) { if (ri === 0) tds += `<td class="brk" rowspan="${days.length}">${en() ? "BREAK" : "REHAT"}</td>`; continue; }
      const c = cellOf(d, s.k);
      const span = runOf(d, i)[1] - i + 1;
      const [bs, be] = boxTime(d, i, i + span - 1);
      const isNow = d === today && nowM >= toMin(bs) && nowM < toMin(be);
      const cl = filled(c) ? col[(c.mp || "").trim().toLowerCase()] : null;
      const st = cl ? ` style="background:${cl[0]};color:${cl[1]}"` : "";
      const sel = ttSel && ttSel.d === d && covers(ttSel.s, ttSel.e).some((x) => x >= i && x < i + span) ? " sel" : "";
      tds += `<td data-d="${d}" data-k="${s.k}"${span > 1 ? ` colspan="${span}"` : ""} class="${filled(c) ? "" : "tt-e"}${isNow ? " now" : ""}${sel}"${st}>${filled(c) ? `<b>${esc(c.mp)}</b><span>${esc(c.kls)}</span>${c.note ? `<i>${esc(c.note)}</i>` : ""}${span > 1 || c.s ? `<small>${t12(bs)}–${t12(be)}</small>` : ""}` : editing ? "+" : ""}</td>`;
      i += span - 1;
    }
    return `<tr class="${d === today ? "today" : ""}"><th class="day">${dayName(d)}</th>${tds}</tr>`;
  }).join("");
  return `<thead>${head}</thead><tbody>${rows}</tbody>`;
}
// Show the whole timetable in one box (like the downloaded picture): lay it out 1060 px wide and scale it down.
const FIT_W = 1060;
const fitH = () => 70 + sortedDays().length * 105;
export function fitAll() {
  for (const w of document.querySelectorAll(".tt-fit")) {
    const inner = w.firstElementChild; if (!inner || !w.clientWidth) continue;
    const sc = Math.min(1, w.clientWidth / FIT_W);
    inner.style.transform = `scale(${sc})`;
    w.style.height = Math.ceil(inner.offsetHeight * sc) + 2 + "px";
  }
}
addEventListener("resize", () => { clearTimeout(fitAll.t); fitAll.t = setTimeout(fitAll, 120); });
function renderTT() {
  TT = loadTT();
  // the periods changed (settings or another device) while a box was open: its slot indexes no longer hold
  if (ttSel && ttSel.sig !== slotSig()) { ttSel = null; $("#ttCellEd").hidden = true; }
  const days = sortedDays(), col = subjColors();
  $("#ttTitle").textContent = TT.title || "";
  const tb = $("#ttTable");
  tb.innerHTML = tableHtml(ttEditing, col);
  tb.classList.toggle("editing", ttEditing);
  const wrap = $("#ttWrap"), fin = $("#ttFitIn");
  wrap.classList.toggle("tt-fit", !ttEditing); fin.classList.toggle("tt-pdf", !ttEditing);
  if (ttEditing) { fin.style.transform = ""; wrap.style.height = ""; tb.style.height = ""; }
  else { tb.style.height = fitH() + "px"; requestAnimationFrame(fitAll); }
  $("#ttLegend").innerHTML = Object.entries(col).map(([s, c]) => {
    const its = days.flatMap(todayItems).filter((x) => (x.c.mp || "").trim().toLowerCase() === s), n = its.length;
    const mins = its.reduce((a, x) => a + toMin(x.e) - toMin(x.s), 0);
    const label = liveCells().find((x) => (x.mp || "").trim().toLowerCase() === s)?.mp.trim();
    return `<span style="background:${c[0]};color:${c[1]}">${esc(label)} · ${n} ${en() ? (n === 1 ? "period" : "periods") : "waktu"} (${durText(mins)})</span>`;
  }).join("");
  renderToday(col, $("#ttToday"));
  if (ttEditing) renderTTSettings();
  renderImgBox();
}
function todayItems(d) {
  const out = [];
  for (let i = 0; i < TT.slots.length; i++) {
    const s = TT.slots[i]; if (s.brk) continue;
    const c = cellOf(d, s.k); if (!filled(c)) continue;
    const j = runOf(d, i)[1];
    const [bs, be] = boxTime(d, i, j), last = out[out.length - 1];
    if (!(c.s && last && same(last.c, c))) out.push({ c, s: bs, e: be }); // the part after the break is the same lesson
    i = j;
  }
  return out;
}
function renderToday(col, box) {
  const now = new Date(), d = now.getDay(), m = now.getHours() * 60 + now.getMinutes();
  if (!TT.days.includes(d)) { box.innerHTML = ""; return; }
  const items = todayItems(d);
  if (!items.length) { box.innerHTML = ""; return; }
  const nextI = items.findIndex((x) => m < toMin(x.e));
  box.innerHTML = `<span class="tdh">${en() ? "Today" : "Hari ini"}</span>` + items.map((x, i) => {
    const cl = col[(x.c.mp || "").trim().toLowerCase()] || PALETTE[8];
    const tag = i === nextI ? (m >= toMin(x.s) ? (en() ? " · now" : " · sekarang") : (en() ? " · next" : " · seterusnya")) : "";
    return `<div class="tdc${i === nextI ? " now" : ""}" data-kls="${esc(x.c.kls || "")}" style="background:${cl[0]};color:${cl[1]}"><small>${t12(x.s)}–${t12(x.e)}${tag}</small><b>${esc(x.c.mp)}</b>${esc(x.c.kls || "")}</div>`;
  }).join("");
}
function renderTTSettings() {
  $("#tt_title").value = TT.title || "";
  $("#tt_days").innerHTML = [1, 2, 3, 4, 5, 6, 0].map((d) => `<label class="chk"><input type="checkbox" data-ttday="${d}" ${TT.days.includes(d) ? "checked" : ""}> ${dayName(d)}</label>`).join("");
  let n = 0;
  $("#tt_slots").innerHTML = TT.slots.map((s, i) => `<div class="tt-slot" data-i="${i}"><span class="n">${s.brk ? (en() ? "Break" : "Rehat") : `${en() ? "Period" : "Waktu"} ${++n}`}</span><input type="time" data-f="s" value="${s.s}"> – <input type="time" data-f="e" value="${s.e}"><label class="chk"><input type="checkbox" data-f="brk" ${s.brk ? "checked" : ""}> ${en() ? "Break" : "Rehat"}</label><button type="button" data-slotdel="${i}" title="Buang">🗑</button></div>`).join("");
}
// ---------- Uploaded timetable picture + home page box ----------
const IMG_ID = "jadual_img";
const ttImg = () => (TT.img && PH[IMG_ID] ? PH[IMG_ID].img : null);
function wantImg() {
  if (!TT.img || (PH[IMG_ID] && (PH[IMG_ID].u || 0) >= TT.img) || asked.has(IMG_ID + TT.img)) return;
  asked.add(IMG_ID + TT.img);
  photoFetch(IMG_ID, TT.img).then((r) => { if (r) { PH[IMG_ID] = r; renderHomeTT(); if (location.hash === "#timetable") renderImgBox(); } });
}
const hasTable = () => liveCells().some(filled);
function renderImgBox() {
  const img = ttImg();
  $("#ttImgPrev").innerHTML = img ? `<img src="${img}" alt="Jadual">` : "";
  $("#ttImgDel").hidden = !TT.img;
  $("#ttHomeOpt").hidden = !(TT.img && hasTable());
  for (const r of document.querySelectorAll('input[name="tthome"]')) r.checked = r.value === (TT.home || "img");
  if (TT.img && !ttEditing) $("#ttImgBox").open = $("#ttImgBox").open || false;
  wantImg();
}
export function renderHomeTT() {
  const box = $("#homeTT"); if (!box) return;
  TT = loadTT();
  const img = ttImg(), table = hasTable();
  const useImg = TT.img && (!table || (TT.home || "img") === "img");
  const head = (btns) => `<div class="hh"><h2>🗓 ${esc(TT.title) || (en() ? "My class timetable" : "Jadual Kelas Saya")}</h2>${btns}</div>`;
  if (useImg) {
    box.innerHTML = head(`<button type="button" class="sun" data-go="timetable">${en() ? "Edit" : "Ubah"}</button>`) + `<div class="tt-img">${img ? `<img src="${img}" alt="Jadual" data-zoom="1">` : `<div class="empty">${en() ? "Loading timetable picture…" : "Memuatkan gambar jadual…"}</div>`}</div>`;
    wantImg();
  } else if (table) {
    const col = subjColors();
    box.innerHTML = head(`<button type="button" class="sun" data-go="timetable">${en() ? "Edit" : "Ubah"}</button>`) + `<div class="tt-today" id="homeToday"></div><div class="tt-wrap tt-fit"><div class="tt-fit-in tt-pdf"><table class="tt" style="height:${fitH()}px">${tableHtml(false, col)}</table></div></div>`;
    renderToday(col, $("#homeToday"));
    fitAll();
  } else {
    box.innerHTML = head("") + `<div class="empty">${en() ? "Your class timetable will appear here." : "Jadual kelas anda akan dipaparkan di sini."}<div class="row" style="justify-content:center;margin-top:10px"><button type="button" class="primary" data-go="timetable" data-ttedit="1">✏️ ${en() ? "Fill in timetable" : "Isi jadual"}</button><button type="button" class="sun" data-ttup="1">📤 ${en() ? "Upload timetable" : "Muat naik jadual"}</button></div></div>`;
  }
}
let pdfjsP = null;
function pdfjsLib() {
  return (pdfjsP ||= new Promise((res, rej) => {
    if (window.pdfjsLib) return res(window.pdfjsLib);
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js";
    s.onload = () => { const L = window.pdfjsLib; L.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js"; res(L); };
    s.onerror = () => { pdfjsP = null; rej(new Error("Pembaca PDF tidak dapat dimuatkan (perlu internet).")); };
    document.head.appendChild(s);
  }));
}
async function pdfFirstPage(file) {
  const L = await pdfjsLib();
  const pdf = await L.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pg = await pdf.getPage(1), vp0 = pg.getViewport({ scale: 1 });
  const vp = pg.getViewport({ scale: Math.min(3, 2200 / Math.max(vp0.width, vp0.height)) });
  const c = document.createElement("canvas"); c.width = vp.width; c.height = vp.height;
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  await pg.render({ canvasContext: g, viewport: vp }).promise;
  return new Promise((res) => c.toBlob(res, "image/png"));
}
async function uploadImg(file) {
  const msg = $("#ttImgMsg");
  msg.textContent = "⏳…";
  try {
    const blob = /pdf$/i.test(file.type) || /\.pdf$/i.test(file.name) ? await pdfFirstPage(file) : file;
    const img = await fitPhoto(blob);
    const u = await photoPut(IMG_ID, img);
    PH[IMG_ID] = { id: IMG_ID, img, u };
    TT = loadTT(); TT.img = u; TT.home = "img"; saveTT("ttimg");
    msg.textContent = en() ? "Saved ✓ It now shows on the Home page." : "Disimpan ✓ Kini dipaparkan di halaman Utama.";
  } catch (e) { console.error(e); msg.textContent = e.message || (en() ? "Could not read this file." : "Fail ini tidak dapat dibaca."); }
  if (location.hash === "#timetable") renderTT();
  renderHomeTT();
}
function zoomImg(src) {
  const o = document.createElement("div");
  o.className = "kl-ed"; o.style.cursor = "zoom-out";
  o.innerHTML = `<img src="${src}" alt="" style="max-width:100%;max-height:100%;border-radius:12px;background:#fff">`;
  o.onclick = () => o.remove();
  document.body.appendChild(o);
}

const slotSig = () => TT.slots.map((s) => s.k + (s.brk ? "-" : "")).join();
// ttSel: day d, periods the open lesson holds now (keys), and the time typed in the editor (s, e)
function openCell(d, k) {
  const [a, b] = runOf(d, TT.slots.findIndex((x) => x.k === k)), c = cellOf(d, k) || {}, [s, e] = boxTime(d, a, b);
  const keys = TT.slots.filter((x, i) => (i >= a && i <= b) || (c.s && !x.brk && same(c, cellOf(d, x.k)))).map((x) => x.k);
  ttSel = { d, keys, s, e, sig: slotSig() };
  $("#tce_from").value = s; $("#tce_to").value = e;
  $("#tce_mp").value = c.mp || ""; $("#tce_kls").value = c.kls || ""; $("#tce_note").value = c.note || "";
  const mps = [...new Set(Object.values(TT.cells).map((x) => x.mp).filter(Boolean))];
  const kls = [...new Set([...loadKL().classes.map((x) => x.name), ...Object.values(TT.cells).map((x) => x.kls).filter(Boolean)])];
  $("#tt_mpList").innerHTML = mps.map((x) => `<option value="${esc(x)}">`).join("");
  $("#tt_klsList").innerHTML = kls.map((x) => `<option value="${esc(x)}">`).join("");
  $("#ttCellEd").hidden = false;
  renderSel();
  renderTT();
  $("#tce_mp").focus({ preventScroll: true });
}
// Heading and notes for the typed time. Returns the periods it covers, or null when it cannot be saved.
function renderSel() {
  const { d, keys, s, e } = ttSel, S = TT.slots, msg = [];
  const ok = s && e && toMin(e) > toMin(s), cov = ok ? covers(s, e) : [];
  $("#tce_h").textContent = `${dayName(d)}${ok ? ` · ${t12(s)}–${t12(e)} (${durText(toMin(e) - toMin(s))})` : ""}`;
  if (!ok) msg.push(en() ? "⚠️ The end time must be after the start time." : "⚠️ Masa tamat mesti selepas masa mula.");
  else if (!cov.length) msg.push(en() ? "⚠️ The timetable has no period at this time. Add one in ⚙️ Days & periods first." : "⚠️ Jadual belum ada waktu pada masa ini. Tambah dahulu di ⚙️ Hari & waktu.");
  const lost = [];
  for (let x = 0; x < cov.length; x++) {
    const i = cov[x], c = cellOf(d, S[i].k);
    if (keys.includes(S[i].k) || !filled(c)) continue;
    let j = i; while (cov[x + 1] === j + 1 && same(c, cellOf(d, S[j + 1].k))) { j++; x++; }
    lost.push(`${[c.mp, c.kls].filter(Boolean).join(" ") || c.note} (${t12(S[i].s)}–${t12(S[j].e)})`);
  }
  if (lost.length) msg.push((en() ? "⚠️ Saving will replace: " : "⚠️ Bila disimpan, ini akan diganti: ") + lost.join(", "));
  $("#tce_msg").innerHTML = msg.map((x) => `<div>${esc(x)}</div>`).join("");
  return cov.length ? cov : null;
}
function closeCell() { ttSel = null; $("#ttCellEd").hidden = true; renderTT(); }
function saveCell(clear) {
  if (!ttSel) return;
  const { d, keys, s, e } = ttSel, S = TT.slots, id = (i) => `${d}_${S[i].k}`;
  const v = { mp: $("#tce_mp").value.trim(), kls: $("#tce_kls").value.trim(), note: $("#tce_note").value.trim() };
  const cov = renderSel();
  if (!clear && !cov) return;
  for (const k of keys) delete TT.cells[`${d}_${k}`];
  if (!clear && filled(v)) {
    const a = cov[0], b = cov[cov.length - 1];
    if (S[a].s !== s || S[b].e !== e || S.slice(a, b + 1).some((x) => x.brk)) Object.assign(v, { s, e });
    for (const i of cov) {
      // another lesson that loses a period here goes back to the times of the periods it still has
      const o = cellOf(d, S[i].k);
      if (o?.s) S.forEach((x, j) => { if (same(o, cellOf(d, x.k)) && !cov.includes(j)) { const { s: _s, e: _e, ...rest } = o; TT.cells[id(j)] = rest; } });
      TT.cells[id(i)] = { ...v };
    }
  }
  saveTT();
  // move on to the next period of the same day so a whole day can be filled quickly
  const next = !clear && S.find((x, i) => i > cov[cov.length - 1] && !x.brk);
  if (next) openCell(d, next.k); else closeCell();
}
function setMode(edit) {
  ttEditing = edit;
  $("#ttEditBtn").classList.toggle("on", edit); $("#ttViewBtn").classList.toggle("on", !edit);
  $("#ttEdit").hidden = !edit;
  if (!edit) { ttSel = null; $("#ttCellEd").hidden = true; }
  renderTT();
}
function pruneCells() { const ks = new Set(TT.slots.filter((s) => !s.brk).map((s) => s.k)); for (const key of Object.keys(TT.cells)) if (!ks.has(key.split("_")[1])) delete TT.cells[key]; }
function landscapePrint(cls) {
  const st = document.createElement("style");
  st.textContent = cls === "pr-tt" ? "@page{size:A4 landscape;margin:1cm}" : "@page{size:A4;margin:1.2cm}";
  document.head.appendChild(st);
  document.body.classList.add(cls);
  const done = () => { document.body.classList.remove(cls); st.remove(); removeEventListener("afterprint", done); };
  addEventListener("afterprint", done);
  try { window.print(); } catch { alert("Cetakan disekat di sini. Guna butang Muat turun PDF."); }
  setTimeout(() => { if (!matchMedia("print").matches) done(); }, 1500);
}
async function ttPdf() {
  const was = ttEditing; if (was) setMode(false);
  const src = $("#ttPaper"), holder = document.createElement("div");
  // Fill one A4 landscape page (297 x 210 mm less 8 mm margins = 281 x 194 mm).
  // html2pdf lays the page out at 96 dpi: 281 mm = 1062 px, 194 mm = 733 px
  const W = 1060, H = 728;
  holder.style.cssText = `position:absolute;left:-10000px;top:0;width:${W}px;background:#fff`;
  holder.innerHTML = `<div class="tt-pdf" style="box-sizing:border-box;width:${W}px;height:${H}px;padding:6px;background:#fff;display:flex;flex-direction:column">${src.innerHTML}</div>`;
  const wrap = holder.querySelector(".tt-wrap");
  wrap.classList.remove("tt-fit"); wrap.style.cssText = "overflow:visible;flex:1;display:flex;min-height:0";
  const fin = holder.querySelector(".tt-fit-in"); fin.className = ""; fin.style.cssText = "width:100%";
  const tbl = holder.querySelector("table.tt");
  tbl.removeAttribute("id"); tbl.style.cssText = "width:100%;min-width:0;table-layout:fixed";
  holder.querySelectorAll("tr.today").forEach((x) => x.classList.remove("today"));
  holder.querySelectorAll("td.now").forEach((x) => x.classList.remove("now"));
  holder.querySelectorAll("th.day").forEach((x) => (x.style.position = "static"));
  holder.querySelectorAll("td.brk").forEach((x) => { x.style.writingMode = "horizontal-tb"; x.style.transform = "none"; x.style.letterSpacing = "0"; x.textContent = en() ? "BREAK" : "REHAT"; });
  document.body.appendChild(holder);
  // stretch the rows so the timetable fills the page
  const box = holder.firstElementChild, free = H - 12 - [...box.children].filter((x) => x !== wrap).reduce((a, x) => a + x.offsetHeight + 10, 0);
  tbl.style.height = Math.max(tbl.offsetHeight, free) + "px";
  try {
    await html2pdf().set({ margin: 8, filename: `Jadual_Kelas.pdf`, image: { type: "jpeg", quality: 0.96 }, html2canvas: { scale: 2, backgroundColor: "#ffffff", windowWidth: 1100 }, jsPDF: { unit: "mm", format: "a4", orientation: "landscape" }, pagebreak: { mode: ["avoid-all"] } }).from(holder.firstElementChild).save();
  } finally { holder.remove(); if (was) setMode(true); }
}
function initTT() {
  $("#ttViewBtn").onclick = () => setMode(false);
  $("#ttEditBtn").onclick = () => setMode(true);
  $("#ttPrint").onclick = () => { if (ttEditing) setMode(false); landscapePrint("pr-tt"); };
  $("#ttPdf").onclick = ttPdf;
  $("#ttTable").addEventListener("click", (e) => {
    const td = e.target.closest("td[data-k]"); if (!td) return;
    const d = Number(td.dataset.d), k = td.dataset.k;
    if (ttEditing) return openCell(d, k);
    const c = cellOf(d, k);
    if (c?.kls && openClassByName(c.kls)) return;
    setMode(true); openCell(d, k);
  });
  $("#ttToday").addEventListener("click", (e) => { const c = e.target.closest("[data-kls]"); if (c?.dataset.kls) openClassByName(c.dataset.kls); });
  // a new start time keeps the length of the lesson
  $("#tce_from").onchange = (e) => {
    const len = toMin(ttSel.e) - toMin(ttSel.s), s = e.target.value;
    if (s && ttSel.s && ttSel.e && len > 0 && toMin(s) + len < 1440) $("#tce_to").value = ttSel.e = toT(toMin(s) + len);
    ttSel.s = s; renderSel(); renderTT();
  };
  $("#tce_to").onchange = (e) => { ttSel.e = e.target.value; renderSel(); renderTT(); };
  $("#tce_save").onclick = () => saveCell(false);
  $("#tce_clear").onclick = () => saveCell(true);
  $("#tce_close").onclick = closeCell;
  for (const id of ["#tce_mp", "#tce_kls", "#tce_note"]) $(id).addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); saveCell(false); } });
  $("#tt_title").onchange = () => { TT.title = $("#tt_title").value.trim(); saveTT(); renderTT(); };
  $("#tt_days").onchange = (e) => {
    const d = Number(e.target.dataset.ttday);
    TT.days = e.target.checked ? [...new Set([...TT.days, d])] : TT.days.filter((x) => x !== d);
    saveTT(); renderTT();
  };
  $("#tt_gen").onclick = () => {
    TT.slots = genSlots($("#tt_g_start").value || "07:30", Number($("#tt_g_len").value) || 30, Math.min(16, Number($("#tt_g_n").value) || 10), Number($("#tt_g_after").value) || 0, Number($("#tt_g_brk").value) || 0, TT.slots);
    pruneCells(); saveTT(); renderTT();
  };
  $("#tt_slots").addEventListener("change", (e) => {
    const row = e.target.closest("[data-i]"); if (!row) return;
    const s = TT.slots[Number(row.dataset.i)], f = e.target.dataset.f;
    if (f === "brk") s.brk = e.target.checked; else s[f] = e.target.value;
    if (f === "s" || f === "e") TT.slots.sort((a, b) => toMin(a.s) - toMin(b.s));
    pruneCells(); saveTT(); renderTT();
  });
  $("#tt_slots").addEventListener("click", (e) => {
    const b = e.target.closest("[data-slotdel]"); if (!b) return;
    TT.slots.splice(Number(b.dataset.slotdel), 1); pruneCells(); saveTT(); renderTT();
  });
  $("#ttImgUp").onclick = () => $("#ttImgIn").click();
  $("#ttImgCam").onclick = () => $("#ttImgCamIn").click();
  for (const id of ["#ttImgIn", "#ttImgCamIn"]) $(id).onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) uploadImg(f); };
  $("#ttImgDel").onclick = async () => { TT = loadTT(); delete TT.img; delete TT.home; saveTT(null); delete PH[IMG_ID]; await photoDel(IMG_ID); $("#ttImgMsg").textContent = ""; renderTT(); renderHomeTT(); };
  $("#ttHomeOpt").onchange = (e) => { if (e.target.name === "tthome") { TT.home = e.target.value; saveTT(null); renderHomeTT(); } };
  const home = $("#homeTT");
  home.addEventListener("click", (e) => {
    if (e.target.closest("[data-ttup]")) { $("#ttImgIn").click(); return; }
    if (e.target.closest("[data-ttedit]")) { setTimeout(() => setMode(true)); return; }
    const z = e.target.closest("[data-zoom]"); if (z) { zoomImg(z.src); return; }
    const k = e.target.closest("[data-kls]"); if (k?.dataset.kls) { openClassByName(k.dataset.kls); return; }
    const td = e.target.closest("td[data-k]");
    if (td) { const c = cellOf(Number(td.dataset.d), td.dataset.k); if (!(c?.kls && openClassByName(c.kls))) go("timetable"); }
  });
  $("#ttImgPrev").addEventListener("click", (e) => { const i = e.target.closest("img"); if (i) zoomImg(i.src); });
  $("#tt_addSlot").onclick = () => {
    const last = TT.slots[TT.slots.length - 1], len = last ? toMin(last.e) - toMin(last.s) : 30, st = last ? last.e : "07:30";
    TT.slots.push({ k: rid(), s: st, e: toT(toMin(st) + (last?.brk ? 30 : len)) }); saveTT(); renderTT();
  };
}

// ---------- Kenali Kelas Saya ----------
const loadKL = () => { const k = loadJ(KKEY, null); return k && Array.isArray(k.classes) ? k : { classes: [] }; };
let KL = { classes: [] }, PH = {}, curId = null, quiz = false, edId = null, camFor = null;
const asked = new Set();
const saveKL = () => { KL.u = Date.now(); saveJ(KKEY, KL); };
const cur = () => KL.classes.find((c) => c.id === curId);
// history shows the class only, never a pupil's name
const logKL = (k, n = 0, t = "") => { const c = cur(); if (c) logAct(k, c.id + (t && ":" + t), c.name + (t && " · " + t), n); };
const SKIP = new Set(["bin", "binti", "bt", "b.", "a/l", "a/p", "al", "ap", "@"]);
const initials = (n) => (n || "?").split(/\s+/).filter((w) => w && !SKIP.has(w.toLowerCase())).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
const photoOf = (p) => (p.ph && PH[p.id] ? PH[p.id].img : null);
const avatar = (p, extra = "") => { const img = photoOf(p); return `<div class="av${img ? "" : " none"}${extra}">${img ? `<img src="${img}" alt="">` : esc(initials(p.name))}</div>`; };
function wantPhotos(list) {
  const need = list.filter((p) => p.ph && (!PH[p.id] || (PH[p.id].u || 0) < p.ph) && !asked.has(p.id + ":" + p.ph));
  if (!need.length) return;
  Promise.all(need.map(async (p) => { asked.add(p.id + ":" + p.ph); const r = await photoFetch(p.id, p.ph); if (r) PH[p.id] = r; return r; }))
    .then((rs) => { if (rs.some(Boolean) && location.hash === "#classes") renderKL(); });
}
// ---------- Pupil profile: marks -> PBD Tahap Penguasaan (TP1–TP6) -> group ----------
// The % -> TP bands are a common school conversion (PBD itself judges TP from the DSKP descriptors);
// the teacher can always set the TP herself.
const TP_CUT = [20, 40, 60, 80, 90];
const tpOf = (pct) => 1 + TP_CUT.filter((c) => pct >= c).length;
const catOf = (tp) => (!tp ? "n" : tp >= 5 ? "m" : tp >= 3 ? "s" : "b");
const CAT = { m: ["Menguasai", "Mastered"], s: ["Sederhana", "Developing"], b: ["Perlu Bimbingan", "Needs guidance"], n: ["Belum dinilai", "Not assessed"] };
const catName = (c) => CAT[c][en() ? 1 : 0];
const TP_DESC = { 1: ["Tahu", "Knows"], 2: ["Tahu dan faham", "Knows and understands"], 3: ["Tahu, faham dan boleh buat", "Knows, understands and can do"], 4: ["Boleh buat dengan beradab", "Can do it properly"], 5: ["Boleh buat dengan beradab terpuji", "Can do it commendably"], 6: ["Boleh buat dengan beradab mithali", "Can do it exemplarily"] };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const dmy = (s) => (s ? s.split("-").reverse().join("/") : "");
function stats(p) {
  const ms = [...(p.marks || [])].filter((x) => x.f > 0).sort((a, b) => ((a.d || "") < (b.d || "") ? -1 : 1));
  const pcts = ms.map((x) => (100 * x.m) / x.f);
  const avg = pcts.length ? pcts.reduce((a, b) => a + b, 0) / pcts.length : null;
  const auto = avg == null ? null : tpOf(avg);
  const tp = p.tp || auto;
  let trend = null;
  if (pcts.length >= 2) { const half = Math.ceil(pcts.length / 2), a = pcts.slice(0, pcts.length - half), b = pcts.slice(pcts.length - half); const d = b.reduce((x, y) => x + y, 0) / b.length - a.reduce((x, y) => x + y, 0) / a.length; trend = d >= 5 ? "up" : d <= -5 ? "down" : "flat"; }
  const low = ms.length ? ms.reduce((a, x) => (x.m / x.f < a.m / a.f ? x : a)) : null;
  return { ms, avg, auto, tp, cat: catOf(tp), trend, low };
}
const lvBadge = (st) => `<span class="lv ${st.cat}">${st.tp ? `TP${st.tp} · ` : ""}${esc(catName(st.cat))}</span>`;
function comment(p, st) {
  const E = en(), first = (p.name || "").split(/\s+/)[0];
  if (!st.tp) return E ? "Add at least one mark to get an assessment." : "Masukkan sekurang-kurangnya satu markah untuk mendapat penilaian.";
  const bits = [];
  bits.push(E ? `${first} is at TP${st.tp} (${TP_DESC[st.tp][1].toLowerCase()}) and is in the “${catName(st.cat)}” group${st.avg != null ? `, with an average of ${Math.round(st.avg)}% over ${st.ms.length} assessment(s)` : ""}.`
    : `${first} berada di TP${st.tp} (${TP_DESC[st.tp][0].toLowerCase()}) dan dalam kumpulan “${catName(st.cat)}”${st.avg != null ? `, dengan purata ${Math.round(st.avg)}% bagi ${st.ms.length} pentaksiran` : ""}.`);
  if (p.tp && st.auto && p.tp !== st.auto) bits.push(E ? `(Set by the teacher; the marks alone suggest TP${st.auto}.)` : `(Ditetapkan oleh guru; markah sahaja menunjukkan TP${st.auto}.)`);
  if (st.trend) bits.push({ up: E ? "Recent marks are improving." : "Markah terkini menunjukkan peningkatan.", down: E ? "Recent marks have dropped; check what changed." : "Markah terkini menurun; kenal pasti puncanya.", flat: E ? "Marks are steady." : "Prestasi stabil." }[st.trend]);
  if (st.low && st.ms.length > 1) bits.push(E ? `Lowest: ${st.low.t} (${Math.round((100 * st.low.m) / st.low.f)}%).` : `Paling rendah: ${st.low.t} (${Math.round((100 * st.low.m) / st.low.f)}%).`);
  bits.push({
    m: E ? "Suggestion: enrichment tasks, higher-order (KBAT) questions, and a role as peer tutor." : "Cadangan: aktiviti pengayaan, soalan KBAT, dan jadikan rakan pembimbing dalam kumpulan.",
    s: E ? "Suggestion: reinforcement practice, guided small-group work and frequent feedback." : "Cadangan: latihan pengukuhan, bimbingan dalam kumpulan kecil dan maklum balas yang kerap.",
    b: E ? "Suggestion: remedial activities in small steps, one-to-one guidance, concrete materials and praise for each step." : "Cadangan: aktiviti pemulihan secara ansur maju, bimbingan individu, bahan konkrit dan pujian bagi setiap kemajuan.",
  }[st.cat]);
  return bits.join(" ");
}
let lvFilter = "all";
function renderSum(c) {
  const counts = { m: 0, s: 0, b: 0, n: 0 };
  for (const p of c.students) counts[stats(p).cat]++;
  const chip = (k, label, n, cls) => `<button type="button" data-lv="${k}" class="lv ${cls}${lvFilter === k ? " on" : ""}">${label} · ${n}</button>`;
  $("#klSum").innerHTML = c.students.length ? chip("all", en() ? "All" : "Semua", c.students.length, "n") + ["m", "s", "b", "n"].filter((k) => k !== "n" || counts.n).map((k) => chip(k, catName(k), counts[k], k)).join("")
    + `<span class="tip">${en() ? "Level from marks: TP1–2 Needs guidance · TP3–4 Developing · TP5–6 Mastered. Tap a group to see those pupils." : "Tahap ikut markah: TP1–2 Perlu Bimbingan · TP3–4 Sederhana · TP5–6 Menguasai. Tekan kumpulan untuk tapis murid."}</span>` : "";
}
function renderKmList(c) {
  const list = [...c.students].sort((a, b) => (a.no || 999) - (b.no || 999));
  $("#km_list").innerHTML = list.map((p) => `<label class="km-row"><span>${p.no ? p.no + ". " : ""}${esc(p.name)}</span><input type="number" min="0" data-km="${p.id}" inputmode="decimal"></label>`).join("");
}
function renderPf() {
  const p = cur()?.students.find((x) => x.id === edId); if (!p) return;
  const st = stats(p);
  $("#kle_level").innerHTML = `<div class="pf-card ${st.cat}"><div class="big">${st.tp ? `TP${st.tp} · ` : ""}${esc(catName(st.cat))}</div>${st.tp ? `<small class="note">${esc(TP_DESC[st.tp][en() ? 1 : 0])}</small>` : ""}<p>🤖 ${esc(comment(p, st))}</p></div>`;
  $("#kle_marks").innerHTML = st.ms.length ? `<table class="pf-marks"><tr><th>${en() ? "Assessment" : "Pentaksiran"}</th><th>${en() ? "Date" : "Tarikh"}</th><th>${en() ? "Mark" : "Markah"}</th><th>%</th><th></th></tr>${st.ms.map((x) => `<tr><td>${esc(x.t)}</td><td>${dmy(x.d)}</td><td>${x.m}/${x.f}</td><td>${Math.round((100 * x.m) / x.f)}</td><td><button type="button" data-mdel="${x.id}">🗑</button></td></tr>`).join("")}</table>` : "";
  $("#kle_tp").value = p.tp || "";
  const fb = p.fb || [];
  $("#kle_fb").innerHTML = fb.length ? fb.map((f) => `<figure data-fbz="${f.id}">${PH[f.id] ? `<img src="${PH[f.id].img}" alt="">` : `<span class="note">⏳</span>`}<button type="button" data-fbdel="${f.id}">✕</button><figcaption>${dmy(f.d)}</figcaption></figure>`).join("") : `<span class="note">${en() ? "No feedback form uploaded yet." : "Belum ada borang dimuat naik."}</span>`;
  const need = fb.filter((f) => !PH[f.id] && !asked.has(f.id));
  if (need.length) Promise.all(need.map(async (f) => { asked.add(f.id); const r = await photoFetch(f.id, f.u); if (r) PH[f.id] = r; return r; })).then((rs) => { if (rs.some(Boolean) && edId === p.id) renderPf(); });
}
const editPupil = (fn) => { KL = loadKL(); const p = cur()?.students.find((x) => x.id === edId); if (!p) return; fn(p); saveKL(); renderPf(); renderKL(); };
async function addFeedback(files) {
  const pid = edId; if (!pid) return;
  const msg = $("#kle_fbMsg"); let ok = 0, full = "";
  for (const file of files) {
    msg.textContent = `⏳ ${ok + 1}/${files.length}…`;
    try {
      const blob = /pdf$/i.test(file.type) || /\.pdf$/i.test(file.name) ? await pdfFirstPage(file) : file;
      const img = await fitPhoto(blob, 1400), id = "fb_" + rid();
      const u = await photoPut(id, img);
      PH[id] = { id, img, u };
      KL = loadKL(); const p = cur()?.students.find((x) => x.id === pid);
      if (p) { (p.fb ||= []).push({ id, u, d: today() }); saveKL(); ok++; logKL("borang", 1); }
    } catch (e) { console.error(e); msg.textContent = e.message || "Fail tidak dapat dibaca."; if (e.code === "app/quota") { full = e.message; break; } }
  }
  if (full) msg.textContent = full; else if (ok) msg.textContent = en() ? `${ok} saved ✓` : `${ok} disimpan ✓`;
  if (edId === pid) renderPf();
}
const dropPupilFiles = (p) => { if (p.ph) { photoDel(p.id); delete PH[p.id]; } for (const f of p.fb || []) { photoDel(f.id); delete PH[f.id]; } };
function classCsv(c) {
  const list = [...c.students].sort((a, b) => (a.no || 999) - (b.no || 999));
  const cols = []; const seen = new Set();
  for (const p of list) for (const x of p.marks || []) { const k = `${x.t}|${x.d || ""}`; if (!seen.has(k)) { seen.add(k); cols.push({ k, t: x.t, d: x.d, f: x.f }); } }
  cols.sort((a, b) => ((a.d || "") < (b.d || "") ? -1 : 1));
  const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = [["No", en() ? "Name" : "Nama", ...cols.map((x) => `${x.t}${x.d ? " (" + dmy(x.d) + ")" : ""} /${x.f}`), en() ? "Average %" : "Purata %", "TP", en() ? "Group" : "Kategori", en() ? "Note" : "Catatan"]];
  for (const p of list) {
    const st = stats(p), by = Object.fromEntries((p.marks || []).map((x) => [`${x.t}|${x.d || ""}`, x.m]));
    rows.push([p.no || "", p.name, ...cols.map((x) => by[x.k] ?? ""), st.avg == null ? "" : Math.round(st.avg), st.tp ? "TP" + st.tp : "", catName(st.cat), p.note || ""]);
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + rows.map((r) => r.map(q).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
  a.download = `Markah_${c.name.replace(/\W+/g, "_")}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function dlFeedback(lang) {
  try {
    const b = await feedbackDocx(lang), a = document.createElement("a");
    a.href = URL.createObjectURL(b); a.download = lang === "ms" ? "Borang_Maklum_Balas_Murid.docx" : "Student_Feedback_Form.docx"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } catch (e) { console.error(e); alert("Fail Word gagal dijana."); }
}

function renderKL() {
  KL = loadKL();
  if (curId && !cur()) curId = null;
  $("#klHome").hidden = !!curId; $("#klOne").hidden = !curId;
  if (!curId) {
    $("#klList").innerHTML = KL.classes.length ? KL.classes.map((c) => {
      const withPh = c.students.filter((p) => photoOf(p)).length;
      return `<div class="kl-card" role="button" tabindex="0" data-cls="${c.id}"><b>${esc(c.name)}</b><span class="note">${c.students.length} ${en() ? "pupils" : "murid"} · ${withPh} ${en() ? "with photo" : "bergambar"}</span><div class="faces">${c.students.slice(0, 7).map((p) => avatar(p)).join("")}</div></div>`;
    }).join("") : `<div class="empty">${en() ? "No classes yet. Add your first class above." : "Belum ada kelas. Tambah kelas pertama anda di atas."}</div>`;
    wantPhotos(KL.classes.flatMap((c) => c.students.slice(0, 7)));
    return;
  }
  const c = cur();
  $("#kl_title").textContent = c.name;
  $("#kl_rename").value = c.name;
  const withPh = c.students.filter((p) => photoOf(p)).length;
  $("#kl_stat").textContent = en() ? `${c.students.length} pupils · ${withPh} with photo` : `${c.students.length} murid · ${withPh} ada gambar`;
  const q = $("#kl_search").value.trim().toLowerCase();
  renderSum(c);
  if (!$("#km_list").children.length || $("#km_list").dataset.cls !== c.id + c.students.length) { renderKmList(c); $("#km_list").dataset.cls = c.id + c.students.length; }
  let list = c.students.filter((p) => (!q || p.name.toLowerCase().includes(q)) && (lvFilter === "all" || stats(p).cat === lvFilter));
  list = [...list].sort($("#kl_sort").value === "az" ? (a, b) => a.name.localeCompare(b.name) : (a, b) => (a.no || 999) - (b.no || 999));
  const g = $("#klGrid");
  g.classList.toggle("quiz", quiz);
  $("#kl_quiz").textContent = quiz ? (en() ? "👀 Show names" : "👀 Tunjuk nama") : (en() ? "🙈 Name practice" : "🙈 Mod hafal nama");
  g.innerHTML = list.length ? list.map((p) => `<div class="kl-pupil" data-pid="${p.id}">${p.no ? `<span class="no">${p.no}</span>` : ""}${avatar(p)}<button type="button" class="cam" data-cam="${p.id}" title="${en() ? "Take photo" : "Ambil gambar"}">📷</button><div class="nm">${esc(p.name)}</div>${p.note ? `<div class="nt">${esc(p.note)}</div>` : ""}${(p.marks || []).length || p.tp ? lvBadge(stats(p)) : ""}</div>`).join("")
    : `<div class="empty" style="grid-column:1/-1">${c.students.length ? (en() ? "No match." : "Tiada padanan.") : (en() ? "No pupils yet. Use “+ Add pupils” above." : "Belum ada murid. Tekan “+ Tambah murid” di atas.")}</div>`;
  if (!c.students.length) $("#kl_addBox").open = true;
  wantPhotos(c.students);
}
export function openClassById(id) { const c = loadKL().classes.find((x) => x.id === id); if (c) { curId = c.id; quiz = false; go("classes"); } }
export function openClassByName(name) {
  const n = name.trim().toLowerCase(), c = loadKL().classes.find((x) => x.name.trim().toLowerCase() === n);
  if (!c) return false;
  curId = c.id; quiz = false; go("classes");
  return true;
}
function openEd(pid) {
  const p = cur()?.students.find((x) => x.id === pid); if (!p) return;
  edId = pid;
  $("#kle_ph").innerHTML = avatar(p);
  $("#kle_no").value = p.no || ""; $("#kle_name").value = p.name; $("#kle_note").value = p.note || "";
  $("#kle_rmph").hidden = !p.ph;
  const del = $("#kle_del"); delete del.dataset.confirm; del.textContent = en() ? "🗑 Delete pupil" : "🗑 Padam murid";
  $("#kle_mt").value = ""; $("#kle_mm").value = ""; $("#kle_md").value = today(); $("#kle_fbMsg").textContent = "";
  renderPf();
  $("#klEd").hidden = false;
}
const closeEd = () => { edId = null; $("#klEd").hidden = true; };
async function setPhoto(pid, file) {
  const c = cur(), p = c?.students.find((x) => x.id === pid); if (!p) return;
  try {
    const img = await squarePhoto(file);
    const u = await photoPut(pid, img);
    PH[pid] = { id: pid, img, u };
    KL = loadKL(); const p2 = KL.classes.find((x) => x.id === curId)?.students.find((x) => x.id === pid);
    if (p2) { p2.ph = u; saveKL(); logKL("gmurid", 1); }
  } catch (e) { console.error(e); alert(e.code === "app/quota" ? e.message : en() ? "Could not read this photo." : "Gambar ini tidak dapat dibaca."); }
  renderKL();
  if (edId === pid) openEd(pid);
}
function initKL() {
  document.body.appendChild($("#klEd")); // out of the animated view so it sits above the bottom bar
  $("#kl_add").onclick = () => {
    const name = $("#kl_newName").value.trim(); if (!name) { $("#kl_newName").focus(); return; }
    KL = loadKL();
    const ex = KL.classes.find((c) => c.name.trim().toLowerCase() === name.toLowerCase());
    if (ex) curId = ex.id; else { const c = { id: rid(), name, students: [] }; KL.classes.push(c); saveKL(); curId = c.id; logKL("kls"); }
    $("#kl_newName").value = ""; renderKL(); scrollTo({ top: 0 });
  };
  $("#kl_newName").addEventListener("keydown", (e) => { if (e.key === "Enter") $("#kl_add").click(); });
  $("#klList").addEventListener("click", (e) => { const c = e.target.closest("[data-cls]"); if (c) { curId = c.dataset.cls; quiz = false; $("#kl_search").value = ""; renderKL(); scrollTo({ top: 0 }); } });
  $("#klList").addEventListener("keydown", (e) => { if (e.key === "Enter") e.target.closest("[data-cls]")?.click(); });
  $("#kl_back").onclick = () => { curId = null; lvFilter = "all"; renderKL(); };
  $("#kl_search").oninput = renderKL;
  $("#kl_sort").onchange = renderKL;
  $("#kl_quiz").onclick = () => { quiz = !quiz; renderKL(); };
  $("#kl_print").onclick = () => { quiz = false; renderKL(); landscapePrint("pr-kl"); };
  $("#kl_addNames").onclick = () => {
    KL = loadKL(); const c = cur(); if (!c) return;
    const names = $("#kl_names").value.split(/\r?\n/).map((x) => x.replace(/^\s*\d+[.)\-\s]+/, "").replace(/\t.*/, "").trim()).filter(Boolean);
    if (!names.length) { $("#kl_msg").textContent = en() ? "Type at least one name." : "Taip sekurang-kurangnya satu nama."; return; }
    let no = c.students.reduce((m, p) => Math.max(m, p.no || 0), 0);
    for (const n of names) c.students.push({ id: rid(), name: n, no: ++no, note: "", ph: 0 });
    saveKL(); logKL("murid", names.length); $("#kl_names").value = "";
    $("#kl_msg").textContent = en() ? `${names.length} pupil(s) added ✓` : `${names.length} murid ditambah ✓`;
    $("#kl_addBox").open = false;
    renderKL();
  };
  $("#kl_renameBtn").onclick = () => { const n = $("#kl_rename").value.trim(); if (!n) return; KL = loadKL(); cur().name = n; saveKL(); renderKL(); };
  $("#kl_del").onclick = async (e) => {
    const b = e.currentTarget;
    if (!b.dataset.confirm) { b.dataset.confirm = "1"; b.textContent = en() ? "Delete this class and all its pupils?" : "Padam kelas ini dan semua muridnya?"; setTimeout(() => { delete b.dataset.confirm; b.textContent = en() ? "🗑 Delete class" : "🗑 Padam kelas"; }, 4000); return; }
    KL = loadKL(); const c = cur();
    for (const p of c.students) dropPupilFiles(p);
    KL.classes = KL.classes.filter((x) => x.id !== curId); saveKL(); curId = null; renderKL();
  };
  $("#klGrid").addEventListener("click", (e) => {
    const cam = e.target.closest("[data-cam]");
    if (cam) { camFor = cam.dataset.cam; $("#kl_cam").click(); return; }
    const card = e.target.closest("[data-pid]"); if (!card) return;
    if (quiz) { card.classList.toggle("show"); return; }
    openEd(card.dataset.pid);
  });
  for (const id of ["#kl_cam", "#kl_gal"]) $(id).onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f && camFor) setPhoto(camFor, f); };
  $("#kle_cam").onclick = () => { camFor = edId; $("#kl_cam").click(); };
  $("#kle_gal").onclick = () => { camFor = edId; $("#kl_gal").click(); };
  $("#kle_rmph").onclick = async () => {
    KL = loadKL(); const p = cur()?.students.find((x) => x.id === edId); if (!p) return;
    p.ph = 0; saveKL(); delete PH[p.id]; await photoDel(p.id); renderKL(); openEd(p.id);
  };
  $("#kle_save").onclick = () => {
    KL = loadKL(); const p = cur()?.students.find((x) => x.id === edId); if (!p) return closeEd();
    p.name = $("#kle_name").value.trim() || p.name; p.no = Number($("#kle_no").value) || null; p.note = $("#kle_note").value.trim();
    saveKL(); logKL("pmurid"); closeEd(); renderKL();
  };
  $("#kle_close").onclick = closeEd;
  $("#kle_madd").onclick = () => {
    const t = $("#kle_mt").value.trim() || (en() ? "Assessment" : "Pentaksiran"), m = Number($("#kle_mm").value), f = Number($("#kle_mf").value) || 100;
    if ($("#kle_mm").value === "" || m < 0) { $("#kle_mm").focus(); return; }
    editPupil((p) => (p.marks ||= []).push({ id: rid(), t, d: $("#kle_md").value || today(), m, f }));
    logKL("markah", 1, t);
    $("#kle_mt").value = ""; $("#kle_mm").value = "";
  };
  $("#kle_mm").addEventListener("keydown", (e) => { if (e.key === "Enter") $("#kle_madd").click(); });
  $("#kle_marks").addEventListener("click", (e) => { const b = e.target.closest("[data-mdel]"); if (b) editPupil((p) => (p.marks = (p.marks || []).filter((x) => x.id !== b.dataset.mdel))); });
  $("#kle_tp").onchange = () => { editPupil((p) => (p.tp = Number($("#kle_tp").value) || null)); logKL("pmurid"); };
  $("#kle_fbUp").onclick = () => $("#kl_fbIn").click();
  $("#kle_fbCam").onclick = () => $("#kl_fbCamIn").click();
  for (const id of ["#kl_fbIn", "#kl_fbCamIn"]) $(id).onchange = (e) => { const fs = [...e.target.files]; e.target.value = ""; if (fs.length) addFeedback(fs); };
  $("#kle_fb").addEventListener("click", async (e) => {
    const d = e.target.closest("[data-fbdel]");
    if (d) { e.stopPropagation(); if (!d.dataset.confirm) { d.dataset.confirm = "1"; d.textContent = en() ? "Delete?" : "Padam?"; return; } const id = d.dataset.fbdel; await photoDel(id); delete PH[id]; editPupil((p) => (p.fb = (p.fb || []).filter((x) => x.id !== id))); return; }
    const z = e.target.closest("[data-fbz]"); if (z && PH[z.dataset.fbz]) zoomImg(PH[z.dataset.fbz].img);
  });
  $("#klSum").addEventListener("click", (e) => { const b = e.target.closest("[data-lv]"); if (b) { lvFilter = b.dataset.lv; renderKL(); } });
  $("#km_d").value = today();
  $("#km_save").onclick = () => {
    const t = $("#km_t").value.trim(), f = Number($("#km_f").value) || 100, d = $("#km_d").value || today();
    if (!t) { $("#km_t").focus(); $("#km_msg").textContent = en() ? "Enter the assessment title." : "Isi tajuk pentaksiran."; return; }
    KL = loadKL(); const c = cur(); let n = 0;
    for (const inp of document.querySelectorAll("#km_list [data-km]")) {
      if (inp.value === "") continue;
      const p = c.students.find((x) => x.id === inp.dataset.km); if (!p) continue;
      (p.marks ||= []).push({ id: rid(), t, d, m: Number(inp.value), f }); n++;
    }
    if (!n) { $("#km_msg").textContent = en() ? "Enter at least one mark." : "Isi sekurang-kurangnya satu markah."; return; }
    saveKL(); logKL("markah", n, t); $("#km_t").value = ""; document.querySelectorAll("#km_list [data-km]").forEach((x) => (x.value = ""));
    $("#km_msg").textContent = en() ? `Marks saved for ${n} pupils ✓` : `Markah ${n} murid disimpan ✓`;
    renderKL();
  };
  $("#kl_fbMs").onclick = () => dlFeedback("ms");
  $("#kl_fbEn").onclick = () => dlFeedback("en");
  $("#kl_csv").onclick = () => { const c = cur(); if (c) classCsv(c); };
  $("#klEd").addEventListener("click", (e) => { if (e.target.id === "klEd") closeEd(); });
  $("#kle_del").onclick = (e) => {
    const b = e.currentTarget;
    if (!b.dataset.confirm) { b.dataset.confirm = "1"; b.textContent = en() ? "Delete?" : "Padam?"; return; }
    KL = loadKL(); const c = cur();
    const p = c.students.find((x) => x.id === edId);
    if (p) dropPupilFiles(p);
    c.students = c.students.filter((x) => x.id !== edId); saveKL(); closeEd(); renderKL();
  };
}

export async function initClassroom(goFn) {
  go = goFn;
  initTT(); initKL();
  try { PH = await photoAll(); } catch (e) { console.error(e); PH = {}; }
  if (location.hash === "#classes") renderKL();
  renderHomeTT();
}
export function showTimetable() { renderTT(); }
export function showClasses() { closeEd(); renderKL(); }
export const classroomReady = () => photoFlush();
export const classroomPending = () => photoPending();
export const classroomWipe = () => { PH = {}; DEF = null; curId = null; return photoClear().catch(() => {}); };
