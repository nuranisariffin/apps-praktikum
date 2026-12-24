// Game PdP: (1) pick a DSKP topic, (2) pick the game types, (3) free-AI prompt whose JSON answer becomes cards,
// (4) check / edit the cards and play on the projector. The game itself is game-player.html, filled with one JSON block,
// so the same file runs inside the app (iframe) and as a downloaded offline HTML file.
import { jsonrepair } from "jsonrepair";
import DSKP from "./dskp.json";
import DSKP_EN from "./dskp_en.json";
import CONTOH from "./game-contoh.json";
import PLAYER from "./game-player.html";
import { KKEY } from "./classroom.js";
import { addDict, uiLang } from "./i18n.js";

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const titleCase = (s) => s.toLowerCase().replace(/(^|[\s(\-/])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const KEY = "rph_game", MAIN = "rph_game_main"; // form draft; scoreboard settings kept by the player
const FIELDS = ["gm_mp", "gm_tahun", "gm_topik", "gm_sksp", "gm_lang", "gm_lvl", "gm_extra"];
const MODES = [["match", "🔗", "Padankan", "Murid memadankan kad di atas dengan pasangannya di bawah."],
  ["quiz", "🃏", "Pilih kad gambar", "Soalan dipaparkan dan murid memilih satu daripada empat kad."],
  ["roda", "🎡", "Roda berputar", "Roda memilih kumpulan atau murid, kemudian soalan dibuka."]];

addDict({
  "Game PdP": "Classroom Games", "Bina game untuk skrin projektor dalam 4 langkah. Pilih DSKP, pilih jenis game, dapatkan soalan daripada AI percuma, kemudian main bersama kelas.": "Make games for the projector screen in 4 steps. Pick the DSKP, pick the game types, get questions from a free AI, then play with your class.",
  "Cuba game contoh": "Try the sample game", "Pilih topik": "Choose the topic", "Pilih jenis game": "Choose the game types", "Dapatkan soalan": "Get the questions", "Semak kad dan main": "Check the cards and play",
  "Pilih dari DSKP": "Pick from the DSKP", "Bahasa game": "Game language", "Aras soalan": "Question level", "Mudah": "Easy", "Sederhana": "Medium", "Mencabar (KBAT)": "Challenging (HOTS)",
  "Salin prompt game": "Copy game prompt", "Tampal jawapan AI di sini": "Paste the AI answer here", "Jadikan game": "Make the game",
  "▶ Main sekarang": "▶ Play now", "💾 Simpan": "💾 Save", "⬇ Muat turun untuk guna tanpa internet": "⬇ Download to use offline",
  "Tajuk game": "Game title", "Nama murid untuk roda (pilihan)": "Pupil names for the wheel (optional)", "Tiada, isi kemudian": "None, fill in later",
  "Kad padanan": "Matching cards", "Soalan kad gambar": "Picture card questions", "+ Tambah pasangan": "+ Add a pair", "+ Tambah soalan": "+ Add a question",
  "Game saya": "My games", "Main": "Play", "Buka": "Open", "Padam": "Delete", "Padam?": "Delete?", "Belum ada game disimpan.": "No saved games yet.",
  "Murid memadankan kad di atas dengan pasangannya di bawah.": "Pupils match each card on top with its partner below.", "Soalan dipaparkan dan murid memilih satu daripada empat kad.": "A question is shown and pupils pick one of four cards.",
  "Roda memilih kumpulan atau murid, kemudian soalan dibuka.": "The wheel picks a group or a pupil, then a question opens.", "Padankan": "Match", "Pilih kad gambar": "Pick a picture card", "Roda berputar": "Spinning wheel",
  "Prompt disalin. Tampal dalam chat baharu di Claude, ChatGPT atau Gemini, kemudian salin keseluruhan jawapannya.": "Prompt copied. Paste it in a new chat in Claude, ChatGPT or Gemini, then copy the whole answer.",
  "Tekan gambar kecil untuk menukar emoji atau memuat naik gambar sendiri. Semak fakta dan jawapan sebelum bermain di kelas.": "Tap a small picture to change the emoji or upload your own. Check the facts and answers before playing in class.",
  "Bulatan hijau menandakan jawapan yang betul.": "The green circle marks the correct answer.", "Masukkan ke borang": "Fill the form",
  "Game disimpan dalam peranti ini.": "Game saved on this device.", "Game dimuat turun. Buka fail itu dalam Chrome atau Edge.": "Game downloaded. Open the file in Chrome or Edge.",
  "Game disimpan dalam pelayar peranti ini sahaja. Muat turun fail game untuk guna di komputer lain.": "Games are kept in this device's browser only. Download the game file to use it on another computer.",
  "Isi sekurang-kurangnya Topik.": "Fill in at least the Topic.", "Pilih sekurang-kurangnya satu jenis game.": "Pick at least one game type.",
  "Kotak jawapan masih kosong. Tampal jawapan AI dahulu.": "The answer box is empty. Paste the AI answer first.", "Tiada JSON dijumpai. Pastikan anda menyalin jawapan AI, bukan prompt.": "No JSON found. Make sure you copied the AI's answer, not the prompt.",
  "Jawapan AI rosak. Buka chat baharu, tampal prompt semula dan cuba sekali lagi.": "The AI answer is broken. Open a new chat, paste the prompt again and retry.", "Tiada kad atau soalan dijumpai dalam jawapan AI. Buka chat baharu dan tampal prompt semula.": "No cards or questions found in the AI answer. Open a new chat and paste the prompt again.",
  "Tidak dapat menyalin secara automatik. Salin teks dalam kotak di bawah.": "Could not copy automatically. Copy the text in the box below.", "Belum cukup kad untuk jenis game yang dipilih.": "Not enough cards for the chosen game types.",
  "Game tidak dapat disimpan. Storan pelayar mungkin penuh.": "The game could not be saved. Browser storage may be full.", "Fail ini bukan gambar yang boleh dibaca.": "This file is not a readable picture.", "Muat naik gambar": "Upload a picture", "Buang gambar": "Remove picture", "Siap": "Done", "Tukar gambar kad": "Change card picture",
  "Taip atau tampal satu emoji": "Type or paste one emoji",
});

// ---------- saved games + current draft: IndexedDB (pictures would fill localStorage, which holds the RPH) ----------
let dbp = null;
const idb = () => (dbp ||= new Promise((res, rej) => {
  const q = indexedDB.open("apps-praktikum-game", 1);
  q.onupgradeneeded = () => q.result.createObjectStore("g", { keyPath: "id" });
  q.onsuccess = () => res(q.result); q.onerror = () => { dbp = null; rej(q.error); };
}));
const run = async (mode, fn) => { const d = await idb(); return new Promise((res, rej) => { const t = d.transaction("g", mode), r = fn(t.objectStore("g")); t.oncomplete = () => res(r.result); t.onerror = t.onabort = () => rej(t.error); }); };
const put = (o) => run("readwrite", (s) => s.put(o));
const all = async () => ((await run("readonly", (s) => s.getAll())) || []);

const say = (ms, en) => (uiLang() === "en" ? en : ms);
const S = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } };
const save = (o) => { try { localStorage.setItem(KEY, JSON.stringify({ ...S(), ...o })); } catch {} };
const modes = () => { const m = S().modes; return Array.isArray(m) ? m : MODES.map((x) => x[0]); };
const readForm = () => Object.fromEntries(FIELDS.map((id) => [id, ($("#" + id)?.value || "").trim()]));
function setMsg(id, t, cls = "ok") { const e = $(id); if (e) { e.textContent = t; e.className = "status " + (t ? cls : ""); } }

// ---------- prompt ----------
function prompt(f) {
  const en = f.gm_lang === "en";
  const ex = { tajuk: "...", arahan: "...", padanan: [{ kiri: "...", emoji_kiri: "🌞", kanan: "...", emoji_kanan: "🌱", fakta: "..." }], soalan: [{ soalan: "...", emoji: "🌧️", pilihan: [{ teks: "...", emoji: "💧" }, { teks: "...", emoji: "🔥" }, { teks: "...", emoji: "🪨" }, { teks: "...", emoji: "🌬️" }], betul: "teks pilihan yang betul, disalin tepat", sebab: "..." }] };
  return `Anda guru berpengalaman di Malaysia. Sediakan kandungan game kelas yang dipaparkan pada skrin projektor dan dimainkan secara berkumpulan.

MAKLUMAT
- Mata pelajaran: ${f.gm_mp || "-"}
- Tahun / Tingkatan: ${f.gm_tahun || "-"}
- Topik: ${f.gm_topik}
${f.gm_sksp ? `- Standard Kandungan / Standard Pembelajaran (ikut tepat, jangan keluar daripada skop ini):\n${f.gm_sksp.split("\n").map((l) => "  " + l).join("\n")}\n` : ""}- Aras soalan: ${f.gm_lvl || "Sederhana"}
- Bahasa: ${en ? "English. Write every value in the JSON in simple English suited to the pupils' level." : "Bahasa Melayu baku yang mudah. Jika mata pelajaran ialah bahasa lain, kandungan yang dipelajari boleh dalam bahasa itu."}
${f.gm_extra ? `- Maklumat tambahan daripada guru: ${f.gm_extra}\n` : ""}
KANDUNGAN YANG DIPERLUKAN
1. "padanan": 8 pasangan kad. Empat yang pertama untuk pusingan 1 dan empat lagi untuk pusingan 2 yang lebih mencabar.
   - "kiri" dan "kanan" pendek, maksimum 6 patah perkataan.
   - Dalam setiap pusingan, setiap "kiri" mesti berbeza dan hanya ada SATU "kanan" yang betul untuknya.
   - "fakta": satu ayat pendek yang menerangkan mengapa pasangan itu betul.
2. "soalan": 10 soalan aneka pilihan. Setiap soalan ada 4 pilihan dan hanya SATU jawapan yang betul.
   - Soalan maksimum 18 patah perkataan. Pilihan maksimum 6 patah perkataan.
   - "sebab": satu ayat pendek yang menerangkan jawapan.
3. "tajuk": nama game, maksimum 5 patah perkataan. "arahan": satu ayat arahan untuk game padanan.

EMOJI
- Setiap kad perlukan SATU emoji yang paling hampir dengan maksudnya, kerana emoji itu menjadi gambar pada kad.
- Emoji yang berbeza untuk setiap pilihan dalam satu soalan. Emoji pada soalan tidak boleh membocorkan jawapan; jika tiada yang sesuai, biarkan "".

Semak semula setiap fakta dan jawapan sebelum membalas. Jangan reka fakta.

Balas dengan SATU blok kod JSON sahaja, tanpa penerangan lain dan tanpa Canvas, fail atau Artifact. Ikut nama medan ini dengan tepat:
${JSON.stringify(ex, null, 1)}

Jangan guna tanda petikan berganda (") di dalam teks; guna petikan tunggal (') jika perlu. Pastikan JSON lengkap hingga kurungan } terakhir.`;
}

// ---------- AI answer → draft { title, arahan, pairs:[{a,b,f}], qs:[{q,e,i,opt:[{t,e,i}],ok,say}] } ----------
const str = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const emo = (v) => { const s = str(v, 24); return /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/u.test(s) ? [...new Intl.Segmenter().segment(s)].slice(0, 2).map((x) => x.segment).join("") : ""; };
export function parseGame(text) {
  let t = String(text || "").replace(/```(?:json)?/gi, "").replace(/[\u201C\u201D\u201E]/g, '"').replace(/\u00A0/g, " ");
  if (!t.trim()) throw new Error("Kotak jawapan masih kosong. Tampal jawapan AI dahulu.");
  const k = Math.max(t.lastIndexOf('"tajuk"'), 0), a = k ? t.lastIndexOf("{", k) : t.indexOf("{");
  if (a < 0) throw new Error("Tiada JSON dijumpai. Pastikan anda menyalin jawapan AI, bukan prompt.");
  t = t.slice(a);
  let d = null;
  for (const s of [t.slice(0, t.lastIndexOf("}") + 1), t]) { try { d = JSON.parse(s); break; } catch {} try { d = JSON.parse(jsonrepair(s)); break; } catch {} }
  if (!d || typeof d !== "object") throw new Error("Jawapan AI rosak. Buka chat baharu, tampal prompt semula dan cuba sekali lagi.");
  const pairs = (Array.isArray(d.padanan) ? d.padanan : []).map((p) => ({ a: { t: str(p?.kiri, 80), e: emo(p?.emoji_kiri) }, b: { t: str(p?.kanan, 80), e: emo(p?.emoji_kanan) }, f: str(p?.fakta, 200) })).filter((p) => p.a.t && p.b.t && p.a.t !== "...");
  let drop = 0;
  const qs = (Array.isArray(d.soalan) ? d.soalan : []).map((q) => {
    const opt = (Array.isArray(q?.pilihan) ? q.pilihan : []).map((o) => (typeof o === "string" ? { t: str(o, 80), e: "" } : { t: str(o?.teks, 80), e: emo(o?.emoji) })).filter((o) => o.t).slice(0, 4);
    const n = (s) => str(s, 80).toLowerCase().replace(/[.!]+$/, "");
    const ok = typeof q?.betul === "number" ? -1 : opt.findIndex((o) => n(o.t) === n(q?.betul));
    return { q: str(q?.soalan, 200), e: emo(q?.emoji), opt, ok, say: str(q?.sebab, 240) };
  }).filter((q) => { const good = q.q && q.q !== "..." && q.opt.length >= 2 && q.ok >= 0; if (!good) drop++; return good; });
  if (!pairs.length && !qs.length) throw new Error("Tiada kad atau soalan dijumpai dalam jawapan AI. Buka chat baharu dan tampal prompt semula.");
  return { title: str(d.tajuk, 60), arahan: str(d.arahan, 120), pairs, qs, drop };
}

// ---------- draft → player data ----------
function toPlayer(d, extra = {}) {
  const cards = {}; let n = 0;
  const add = (c) => { const id = "k" + n++; cards[id] = { l: c.t, ...(c.i ? { i: c.i } : { e: c.e }) }; return id; };
  const ps = d.pairs.filter((p) => p.a.t && p.b.t), rounds = [], say = {};
  // Rounds of 4; a last round with a single pair would be no game, so it joins the one before it.
  const size = []; for (let left = ps.length; left > 0;) { const k = left === 5 ? 5 : Math.min(4, left); size.push(k); left -= k; }
  let i = 0;
  for (const k of size) {
    const p = {};
    for (const x of ps.slice(i, i + k)) { const a = add(x.a), b = add(x.b); p[a] = b; if (x.f) say[b] = x.f; }
    rounds.push({ t: d.arahan || "", p }); i += k;
  }
  const qs = d.qs.map((q) => {
    const o = q.opt.map((c, j) => ({ c, j })).filter((x) => x.c.t);
    if (!q.q || o.length < 2 || !o.some((x) => x.j === q.ok)) return null;
    const ids = o.map((x) => [x.j, add(x.c)]);
    const r = { q: q.q, opt: ids.map((x) => x[1]), ans: ids.find((x) => x[0] === q.ok)[1], say: q.say };
    if (q.e || q.i) r.pic = add({ t: "", e: q.e, i: q.i });
    return r;
  }).filter(Boolean);
  const ok = { match: rounds.length && ps.length > 1, quiz: qs.length, roda: qs.length };
  return { title: d.title || "Game PdP", sub: d.sub || "", lang: d.lang || "ms", modes: (d.modes?.length ? d.modes : MODES.map((x) => x[0])).filter((m) => ok[m]), cards, rounds, say, qs, ...extra };
}
const html = (data) => PLAYER.replace("/*TITLE*/", () => esc(data.title)).replace("/*DATA*/", () => JSON.stringify(data).replace(/</g, "\\u003c"));

function play(data) {
  if (!data.modes?.length && data.modes) { setMsg("#gm_msg4", "Belum cukup kad untuk jenis game yang dipilih.", "err"); return; }
  closePlayer();
  const box = document.createElement("div"); box.id = "gmPlay"; box.className = "gm-play";
  const f = document.createElement("iframe"); f.title = data.title; f.allow = "fullscreen; autoplay"; f.srcdoc = html({ ...data, app: true });
  box.append(f); document.body.append(box); document.documentElement.style.overflow = "hidden"; f.onload = () => f.focus();
}
function closePlayer() { const b = $("#gmPlay"); if (b) { b.remove(); document.documentElement.style.overflow = ""; } }
window.addEventListener("message", (e) => { const f = $("#gmPlay iframe"); if (f && e.source === f.contentWindow && e.data === "game-tutup") closePlayer(); });
window.addEventListener("popstate", closePlayer);

// ---------- editor ----------
let D = null, timer = 0;
const keep = () => { clearTimeout(timer); timer = setTimeout(() => { if (D) put({ ...D, id: "draf" }).catch(() => {}); }, 400); };
const card = (c, path) => `<span class="gm-c"><button type="button" class="gm-p" data-pic="${path}" aria-label="Tukar gambar kad">${c.i ? `<img src="${esc(c.i)}" alt="">` : esc(c.e || "➕")}</button><input data-t="${path}" value="${esc(c.t)}" maxlength="80"></span>`;
const at = (path) => { const [k, i, s] = path.split("."); return k === "p" ? D.pairs[i][s] : s === "q" ? D.qs[i] : D.qs[i].opt[s]; };
function renderEd() {
  const v = $("#gm_step4"); if (!v) return;
  v.hidden = !D; if (!D) return;
  $("#gm_title").value = D.title;
  $("#gm_pairs").innerHTML = D.pairs.map((p, i) => `<div class="gm-row">${card(p.a, `p.${i}.a`)}<b aria-hidden="true">↔</b>${card(p.b, `p.${i}.b`)}<button type="button" class="gm-x" data-x="p.${i}" aria-label="Buang">✕</button></div>`).join("");
  $("#gm_qs").innerHTML = D.qs.map((q, i) => `<div class="gm-q"><div class="gm-row"><button type="button" class="gm-p" data-pic="q.${i}.q" aria-label="Tukar gambar kad">${q.i ? `<img src="${esc(q.i)}" alt="">` : esc(q.e || "➕")}</button><input data-q="${i}" value="${esc(q.q)}" maxlength="200" aria-label="Soalan ${i + 1}"><button type="button" class="gm-x" data-x="q.${i}" aria-label="Buang">✕</button></div>
    <div class="gm-o">${q.opt.map((o, j) => `<label><input type="radio" name="gmq${i}" data-ok="${i}.${j}"${j === q.ok ? " checked" : ""} aria-label="Jawapan betul">${card(o, `q.${i}.${j}`)}</label>`).join("")}</div></div>`).join("");
  let ks = []; try { ks = (JSON.parse(localStorage.getItem(KKEY) || "{}").classes || []).filter((c) => c.students?.length); } catch {}
  const cur = $("#gm_kelas").value;
  $("#gm_kelas").innerHTML = `<option value="">Tiada, isi kemudian</option>` + ks.map((c) => `<option value="${esc(c.id)}">${esc(c.name)} (${c.students.length})</option>`).join("");
  if (ks.some((c) => c.id === cur)) $("#gm_kelas").value = cur;
}
const classNames = () => { const id = $("#gm_kelas").value; if (!id) return []; try { return JSON.parse(localStorage.getItem(KKEY)).classes.find((c) => c.id === id).students.map((s) => s.name).filter(Boolean); } catch { return []; } };
const withModes = () => ({ ...D, modes: modes() });

function shrink(file) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, 560 / Math.max(img.width, img.height)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", 0.8)); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("bad image")); };
    img.src = url;
  });
}

async function renderSaved() {
  const box = $("#gm_list"); if (!box) return;
  let a = []; try { a = (await all()).filter((x) => x.id !== "draf").sort((x, y) => y.at - x.at); } catch {}
  box.innerHTML = a.length ? a.map((g) => `<div class="gm-s" data-id="${esc(g.id)}"><b>${esc(g.title)}</b><small>${esc(g.sub || "")}</small><span><button type="button" class="primary" data-act="main">Main</button><button type="button" data-act="buka">Buka</button><button type="button" class="pink" data-act="padam">Padam</button></span></div>`).join("") : `<p class="note">Belum ada game disimpan.</p>`;
}

function initPicker() {
  const [mp, th, tp, sk] = ["gmk_mp", "gmk_th", "gmk_tp", "gmk_sk"].map((x) => $("#" + x)), sp = $("#gm_sp"), btn = $("#gmk_isi");
  const opt = (v, t) => `<option value="${esc(v)}">${esc(t)}</option>`;
  const src = () => ($("#gm_lang").value === "en" ? { ...DSKP, ...DSKP_EN } : DSKP);
  // English DSKP covers fewer years; the Malay one fills the gaps.
  const doc = () => src()[mp.value]?.[th.value] || DSKP[mp.value]?.[th.value];
  const topic = () => (doc()?.t || [])[tp.value], skO = () => (topic()?.[2] || [])[sk.value];
  const reset = (...els) => { els.forEach((e) => { e.innerHTML = ""; e.disabled = true; }); sp.innerHTML = ""; btn.disabled = true; };
  mp.innerHTML = opt("", "— pilih —") + Object.keys(DSKP).map((s) => opt(s, s)).join("");
  mp.onchange = () => { reset(th, tp, sk); if (!DSKP[mp.value]) return; th.innerHTML = opt("", "— pilih —") + Object.keys(DSKP[mp.value]).map((l) => opt(l, l)).join(""); th.disabled = false; };
  th.onchange = () => { reset(tp, sk); const d = doc(); if (!d) return; [tp, sk].forEach((e) => (e.dir = d.rtl ? "rtl" : ""));
    tp.innerHTML = opt("", "— pilih —") + d.t.map((t, i) => opt(i, `${t[0]}.0 ${t[1] ? titleCase(t[1]) : "Tajuk " + t[0]}${t[3] ? ` (${t[3]})` : ""}`)).join(""); tp.disabled = false; };
  const showSp = () => { const s = skO(); sp.innerHTML = ""; btn.disabled = !s; if (!s) return; sp.classList.toggle("rtl", !!doc()?.rtl);
    sp.innerHTML = s[2].map(([n, t, r], i) => `<label><input type="checkbox" value="${i}"${i === 0 ? " checked" : ""}><span><b>${esc(n)}</b> ${esc(t)}${r ? `<small class="dk-rumi" dir="ltr">${esc(r)}</small>` : ""}</span></label>`).join(""); };
  tp.onchange = () => { reset(sk); const t = topic(); if (!t) return; sk.innerHTML = t[2].map((s, i) => opt(i, `${s[0]} ${s[1]}`)).join(""); sk.disabled = false; showSp(); };
  sk.onchange = showSp;
  btn.onclick = () => {
    const t = topic(), s = skO(); if (!t || !s) return;
    const both = (j, r) => (r ? `${j} (${r})` : j), picked = [...sp.querySelectorAll("input:checked")].map((c) => s[2][+c.value]);
    $("#gm_mp").value = mp.value; $("#gm_tahun").value = th.value; $("#gm_topik").value = both(s[1], s[3]);
    $("#gm_sksp").value = [`SK ${both(`${s[0]} ${s[1]}`, s[3])}`, ...picked.map(([n, x, r]) => `SP ${both(`${n} ${x}`, r)}`)].join("\n");
    save(readForm()); setMsg("#gm_msg1", say(`SK ${s[0]} dan ${picked.length} SP dimasukkan.`, `Standard ${s[0]} and ${picked.length} learning standard(s) added.`));
  };
  $("#gm_lang").addEventListener("change", () => { if (th.value) th.onchange(); });
}

const renderModes = () => { const m = modes(); $("#gm_modes").innerHTML = MODES.map(([k, e, n, d]) => `<button type="button" class="gm-m" data-m="${k}" aria-pressed="${m.includes(k)}"><i aria-hidden="true">${e}</i><b>${n}</b><small>${d}</small></button>`).join(""); };
export function renderGame() { renderModes(); renderEd(); renderSaved(); }
export async function gameWipe() { D = null; closePlayer(); try { localStorage.removeItem(KEY); localStorage.removeItem(MAIN); } catch {} for (const id of FIELDS) { const e = $("#" + id); if (e) e.tagName === "SELECT" ? (e.selectedIndex = 0) : (e.value = ""); } $("#gm_ans").value = ""; try { await run("readwrite", (s) => s.clear()); } catch {} renderGame(); }

export function initGame() {
  const v = $("#v-game"); if (!v) return;
  const st = S(); for (const id of FIELDS) if (st[id] != null) $("#" + id).value = st[id];
  if (!$("#gm_lvl").value) $("#gm_lvl").value = "Sederhana";
  initPicker(); renderGame();
  all().then((a) => { const d = a.find((x) => x.id === "draf"); if (d && !D) { D = d; renderEd(); } }).catch(() => {});
  v.addEventListener("input", (e) => {
    const x = e.target, ds = x.dataset;
    if (FIELDS.includes(x.id)) return save(readForm());
    if (!D) return;
    if (x.id === "gm_title") D.title = x.value.trim();
    else if (ds.t) at(ds.t).t = x.value.trim();
    else if (ds.q) D.qs[ds.q].q = x.value.trim();
    else if (ds.ok) { const [i, j] = ds.ok.split("."); D.qs[i].ok = +j; }
    else return;
    keep();
  });
  $("#gm_demo").onclick = () => play(CONTOH);
  $("#gm_modes").onclick = (e) => { const k = e.target.closest("[data-m]")?.dataset.m; if (!k) return; const m = modes(); save({ modes: MODES.map((x) => x[0]).filter((x) => (x === k ? !m.includes(x) : m.includes(x))) }); renderModes(); };
  $("#gm_copy").onclick = async () => {
    const f = readForm();
    if (!f.gm_topik) { setMsg("#gm_msg3", "Isi sekurang-kurangnya Topik.", "err"); $("#gm_topik").focus(); return; }
    if (!modes().length) { setMsg("#gm_msg3", "Pilih sekurang-kurangnya satu jenis game.", "err"); return; }
    const t = prompt(f), box = $("#gm_promptBox"); box.value = t;
    try { await navigator.clipboard.writeText(t); box.hidden = true; setMsg("#gm_msg3", "Prompt disalin. Tampal dalam chat baharu di Claude, ChatGPT atau Gemini, kemudian salin keseluruhan jawapannya."); }
    catch { setMsg("#gm_msg3", "Tidak dapat menyalin secara automatik. Salin teks dalam kotak di bawah.", "err"); box.hidden = false; box.focus(); box.select(); }
  };
  $("#gm_make").onclick = () => {
    try {
      const g = parseGame($("#gm_ans").value), f = readForm();
      D = { title: g.title || f.gm_topik, arahan: g.arahan, pairs: g.pairs, qs: g.qs, sub: [f.gm_mp, f.gm_tahun, f.gm_topik].filter(Boolean).join(" · "), lang: f.gm_lang || "ms" };
      keep(); renderEd(); $("#gm_ans").value = "";
      setMsg("#gm_msg3", say(`${g.pairs.length} pasangan kad dan ${g.qs.length} soalan dimasukkan.${g.drop ? ` ${g.drop} soalan ditinggalkan kerana jawapannya tidak jelas.` : ""}`,
        `${g.pairs.length} card pairs and ${g.qs.length} questions added.${g.drop ? ` ${g.drop} question(s) left out because the answer was unclear.` : ""}`));
      $("#gm_step4").scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (e) { setMsg("#gm_msg3", e.message, "err"); }
  };
  $("#gm_play").onclick = () => { if (!modes().length) return setMsg("#gm_msg4", "Pilih sekurang-kurangnya satu jenis game.", "err"); setMsg("#gm_msg4", ""); const n = classNames(); play(toPlayer(withModes(), n.length ? { names: n } : {})); };
  $("#gm_save").onclick = async () => {
    D.gid ||= rid();
    try { await put({ ...withModes(), id: D.gid, at: Date.now() }); keep(); setMsg("#gm_msg4", "Game disimpan dalam peranti ini."); renderSaved(); } catch { setMsg("#gm_msg4", "Game tidak dapat disimpan. Storan pelayar mungkin penuh.", "err"); }
  };
  $("#gm_dl").onclick = () => {
    const data = toPlayer(withModes()); if (!data.modes.length) return setMsg("#gm_msg4", "Belum cukup kad untuk jenis game yang dipilih.", "err");
    // Pupil names are left out on purpose: the file may be shared.
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([html(data)], { type: "text/html" })); a.download = `Game_${data.title.replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_|_$/g, "")}.html`;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); setMsg("#gm_msg4", "Game dimuat turun. Buka fail itu dalam Chrome atau Edge.");
  };
  $("#gm_addP").onclick = () => { D.pairs.push({ a: { t: "", e: "" }, b: { t: "", e: "" }, f: "" }); keep(); renderEd(); };
  $("#gm_addQ").onclick = () => { D.qs.push({ q: "", e: "", opt: [0, 1, 2, 3].map(() => ({ t: "", e: "" })), ok: 0, say: "" }); keep(); renderEd(); };
  // picture chooser
  const dlg = $("#gm_dlg"); let cur = null;
  const done = () => { keep(); renderEd(); };
  v.addEventListener("click", (e) => {
    const p = e.target.closest("[data-pic]"), x = e.target.closest("[data-x]");
    if (p) { cur = at(p.dataset.pic); $("#gm_emo").value = cur.e || ""; $("#gm_noimg").hidden = !cur.i; setMsg("#gm_dmsg", ""); dlg.showModal(); }
    if (x) { const [k, i] = x.dataset.x.split("."); (k === "p" ? D.pairs : D.qs).splice(+i, 1); done(); }
  });
  $("#gm_file").onchange = async (e) => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; try { cur.i = await shrink(f); dlg.close(); done(); } catch { setMsg("#gm_dmsg", "Fail ini bukan gambar yang boleh dibaca.", "err"); } };
  $("#gm_noimg").onclick = () => { delete cur.i; dlg.close(); done(); };
  $("#gm_emoOk").onclick = () => { const v2 = $("#gm_emo").value.trim(), g = emo(v2); if (v2 && !g) return setMsg("#gm_dmsg", "Taip atau tampal satu emoji", "err"); if (g !== (cur.e || "")) { cur.e = g; delete cur.i; } dlg.close(); done(); };
  $("#gm_list").onclick = async (e) => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const id = b.closest("[data-id]").dataset.id, g = (await all()).find((x) => x.id === id); if (!g) return renderSaved();
    if (b.dataset.act === "main") { const n = classNames(); play(toPlayer(g, n.length ? { names: n } : {})); }
    else if (b.dataset.act === "buka") { D = { ...g, gid: id }; if (g.modes) save({ modes: g.modes }); keep(); renderModes(); renderEd(); $("#gm_step4").scrollIntoView({ behavior: "smooth", block: "start" }); }
    else if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Padam?"; setTimeout(() => { delete b.dataset.sure; b.textContent = "Padam"; }, 3000); }
    else { await run("readwrite", (s) => s.delete(id)); if (D?.gid === id) delete D.gid; renderSaved(); }
  };
}
