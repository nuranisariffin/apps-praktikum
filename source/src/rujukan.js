// 📚 Bahan Rujukan: searchable list of practicum reference material.
// Built-in items only LINK to the owner's Google Drive (OUM material is not copied into this public repo).
// Users can add their own links (localStorage "rph_rujukan", synced as a kv key + in backup).
import { addDict, uiLang } from "./i18n.js";

export const RKEY = "rph_rujukan";
const FOLDER = "https://drive.google.com/drive/folders/14453oDrsmoJH4lC1AXqghmk2NyXsZ-3t";
const f = (id) => `https://drive.google.com/file/d/${id}/view`;

// cat: modul | rubrik | templat | contoh | saya
const CATS = [["all", "Semua", "All"], ["modul", "📘 Modul & Panduan", "📘 Modules & Guides"], ["rubrik", "📊 Rubrik", "📊 Rubrics"], ["templat", "📄 Templat & Borang", "📄 Templates & Forms"], ["contoh", "📝 Contoh", "📝 Examples"], ["saya", "⭐ Pautan saya", "⭐ My links"]];

export const BUILTIN = [
  { id: "guideline", cat: "modul", ty: "PDF", url: f("1cdFdyG9pxz92sjrlxeh5ExUN_Kd0miBG"),
    t: "Modul Praktikum HPGD4606 (Garis Panduan Praktikum Berasaskan Sekolah, Mei 2025)", te: "HPGD4606 School Based Practicum Guideline (May 2025)",
    d: "Rujukan utama praktikum: tempoh, jam, tugasan, peranan penyelia dan guru pembimbing, penilaian dan e-Portfolio.",
    de: "Main practicum reference: duration, hours, tasks, supervisor and co-teacher roles, assessment and e-Portfolio.",
    k: "modul module garis panduan guideline praktikum practicum 12 minggu weeks 240 jam hours 50 jam mengajar teaching 190 aktiviti activities SOP orientasi orientation penyelia supervisor guru pembimbing co-teacher penilaian assessment markah marks tugasan tasks etika ethics kehadiran attendance jurnal journal portfolio pemerhatian observation" },
  { id: "rubrik_bi", cat: "rubrik", ty: "PDF", lang: "BI", url: f("1TEIg72_QPEpYYg-a2j-YvMhXBO-MkwPQ"),
    t: "Rubrik Penilaian Portfolio HPGD4606 (English, asal)", te: "HPGD4606 Portfolio Evaluation Rubrics (English, original)",
    d: "4 bidang fokus: SOP (4%), Pengajaran & Pembelajaran (16%), Jurnal Reflektif (20%), Persembahan Portfolio & Dokumen Sokongan (10%). Jumlah 50%: Penyelia 30, Guru Pembimbing 20.",
    de: "4 focus areas: SOP (4%), Teaching & Learning (16%), Reflective Journal (20%), Portfolio Presentation & Supporting Documents (10%). Total 50%: Supervisor 30, Co-teacher 20.",
    k: "rubrik rubric rubrics penilaian evaluation portfolio markah marks cemerlang excellent asas basic tidak memuaskan unsatisfactory lemah poor gagal fail bidang fokus focus area SOP pengajaran pembelajaran teaching learning jurnal reflektif reflective journal dokumen sokongan supporting documents penyelia supervisor guru pembimbing co-teacher CLO pemberatan weighting" },
  { id: "rubrik_bm", cat: "rubrik", ty: "PDF", lang: "BM", url: f("1tkPiaHGFc3q7HHUQGkL32JUVump-8G6o"),
    t: "Rubrik Penilaian Portfolio HPGD4606 (Bahasa Melayu)", te: "HPGD4606 Portfolio Evaluation Rubrics (Bahasa Melayu)",
    d: "Terjemahan BM rubrik portfolio, susun atur sama dengan versi asal. Rujuk versi English sebagai dokumen rasmi.",
    de: "Malay translation of the portfolio rubrics, same layout as the original. The English version is the official document.",
    k: "rubrik rubric terjemahan translation melayu malay penilaian portfolio markah cemerlang asas tidak memuaskan lemah gagal bidang fokus jurnal reflektif dokumen sokongan" },
  { id: "eport", cat: "templat", ty: "Word", url: f("1224EVHe2mTBZQsNNxKd7nofhVj7z2K_D"), t: "1. Templat e-Portfolio", te: "1. e-Portfolio template",
    d: "Muka depan, senarai semak 14 item dan susunan e-Portfolio.", de: "Cover, 14-item checklist and e-Portfolio order.", k: "eportfolio portfolio templat template senarai semak checklist muka depan cover" },
  { id: "attend", cat: "templat", ty: "Word", url: f("1WbXBcrlcN_64C-Gp7YTVRn-rYVkG0MSN"), t: "2. Templat Borang Kehadiran", te: "2. Attendance sheet template",
    d: "Rekod masa masuk/keluar mingguan.", de: "Weekly time in/out record.", k: "kehadiran attendance jam hours masa masuk keluar time in out borang form" },
  { id: "signoff", cat: "templat", ty: "Word", url: f("1yNeHn9FuoqLVnJjiKaJ5Jiqw9GVO-1ID"), t: "3. Templat Borang Pengesahan Praktikum (Sign-off)", te: "3. Practicum sign-off form template",
    d: "Pengesahan tamat praktikum oleh pihak sekolah.", de: "School confirmation that the practicum is completed.", k: "signoff sign-off pengesahan confirmation tandatangan signature borang form" },
  { id: "lpv2", cat: "templat", ty: "Word", url: f("1Cyl_0ZgSDUx6n6xSWlhHWWOj3kgk_iSg"), t: "4. Templat Lesson Plan V2 (2026)", te: "4. Lesson Plan V2 template (2026)",
    d: "Format RPH OUM V2 (English).", de: "OUM V2 lesson plan format (English).", k: "rph lesson plan rancangan pengajaran harian templat template v2 format" },
  { id: "daily", cat: "templat", ty: "Word", url: f("1heysF3H0QsJVIXVb_iOyMyGqjuwFImvY"), t: "5. Templat Jurnal Harian", te: "5. Daily journal template",
    d: "Refleksi selepas setiap PdP.", de: "Reflection after each lesson.", k: "jurnal harian daily journal refleksi reflection pemerhatian observation penilaian evaluation tindakan action" },
  { id: "weekly", cat: "templat", ty: "Word", url: f("1p3NtczQq04GJ1LbBs8VpATTYKgfFyd3G"), t: "6. Templat Jurnal Mingguan", te: "6. Weekly journal template",
    d: "Satu jurnal refleksi setiap minggu.", de: "One reflective journal per week.", k: "jurnal mingguan weekly journal refleksi reflection minggu week" },
  { id: "feedback", cat: "templat", ty: "Word", url: f("1jA61RvCHOFK-Otb1iOWn-xTedgsEnSmv"), t: "7. Templat Borang Maklum Balas Murid", te: "7. Student feedback form template",
    d: "Maklum balas murid tentang PdP.", de: "Pupils' feedback on lessons.", k: "maklum balas feedback murid student pupil borang form" },
  { id: "coteacher", cat: "templat", ty: "Word", url: f("1VW5uSgzKwhU6X_0_3SBHTvdEn4aKSg8T"), t: "8. Borang Maklumat Guru Pembimbing", te: "8. Co-teacher information form",
    d: "Maklumat guru pembimbing di sekolah.", de: "Details of the school co-teacher.", k: "guru pembimbing co-teacher mentor maklumat information borang form" },
  { id: "exlp", cat: "contoh", ty: "PDF", url: f("1VSYvVdp3unWTiwRx11VV9_voMsKrnRIv"), t: "Contoh RPH Mingguan", te: "Example weekly lesson plan",
    d: "Contoh rancangan pengajaran mingguan.", de: "Sample weekly lesson plan.", k: "contoh example sample rph lesson plan mingguan weekly" },
];

const DICT = {
  "Bahan Rujukan": "Reference Materials", "📚 Bahan Rujukan": "📚 Reference Materials",
  "Semua modul, rubrik, templat dan contoh praktikum di satu tempat. Taip untuk mencari.": "All practicum modules, rubrics, templates and examples in one place. Type to search.",
  "📂 Buka folder File Praktikum": "📂 Open the Practicum Files folder", "Buka ↗": "Open ↗", "Akan datang": "Coming soon",
  "Tiada bahan sepadan. Cuba kata kunci lain.": "No matching material. Try another keyword.",
  "+ Tambah pautan saya": "+ Add my link", "Tajuk": "Title", "Pautan (URL)": "Link (URL)", "Catatan / kata kunci (pilihan)": "Notes / keywords (optional)",
  "Simpan pautan": "Save link", "Batal": "Cancel", "Padam": "Delete", "Tekan lagi untuk padam": "Tap again to delete",
  "Pautan mesti bermula dengan https://": "The link must start with https://", "Isi tajuk dan pautan.": "Fill in the title and link.",
  "🔒 Fail dibuka dari Google Drive. Bahan OUM untuk kegunaan pelajar sahaja, jangan diedarkan semula.": "🔒 Files open from Google Drive. OUM material is for students' own use only, do not redistribute.",
  "Cari: rubrik, jurnal, SOP, 240 jam, guru pembimbing…": "Search: rubric, journal, SOP, 240 hours, co-teacher…",
  "Pautan saya disimpan dalam akaun anda sahaja.": "My links are saved in your account only.",
  ...Object.fromEntries(CATS.map(([, m, e]) => [m, e])),
  ...Object.fromEntries(BUILTIN.flatMap((x) => [[x.t, x.te], [x.d, x.de]])),
};
addDict(DICT);

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const mine = () => { try { return JSON.parse(localStorage.getItem(RKEY) || "[]"); } catch { return []; } };
const saveMine = (a) => localStorage.setItem(RKEY, JSON.stringify(a));
let cat = "all", delT = null;

function items() {
  return [...BUILTIN, ...mine().map((m) => ({ id: m.id, cat: "saya", ty: "Pautan", url: m.url, t: m.t, d: m.d || "", k: "", own: 1 }))];
}
function matches(x, q) {
  if (!q) return true;
  const hay = norm([x.t, x.te, x.d, x.de, x.k, x.ty, x.lang].join(" "));
  return norm(q).split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}
function hl(text, q) {
  let h = esc(text);
  for (const w of norm(q).split(/\s+/).filter((w) => w.length > 1)) {
    h = h.replace(new RegExp("(" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "gi"), "<mark>$1</mark>");
  }
  return h;
}

export function renderRujukan() {
  const box = $("#rjList"); if (!box) return;
  const q = $("#rjQ").value.trim();
  $("#rjCats").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.cat === cat));
  const list = items().filter((x) => (cat === "all" || x.cat === cat) && matches(x, q));
  const en = uiLang() === "en";
  box.innerHTML = list.length ? list.map((x) => {
    const icon = { modul: "📘", rubrik: "📊", templat: "📄", contoh: "📝", saya: "⭐" }[x.cat];
    const title = q && en && x.te ? x.te : x.t, desc = q && en && x.de ? x.de : x.d;
    const open = x.url ? `<a class="rj-btn rj-open" href="${esc(x.url)}" target="_blank" rel="noopener">Buka ↗</a>` : `<span class="rj-soon">Akan datang</span>`;
    const del = x.own ? `<button type="button" class="ghost rj-del" data-del="${esc(x.id)}">Padam</button>` : "";
    return `<article class="rj-card rj-${x.cat}"><div class="rj-ic">${icon}</div><div class="rj-body"><h3>${q ? hl(title, q) : esc(title)}</h3>${desc ? `<p>${q ? hl(desc, q) : esc(desc)}</p>` : ""}<div class="rj-meta"><span>${esc(x.ty)}</span>${x.lang ? `<span>${esc(x.lang)}</span>` : ""}</div></div><div class="rj-act">${open}${del}</div></article>`;
  }).join("") : `<p class="note">Tiada bahan sepadan. Cuba kata kunci lain.</p>`;
}

export function initRujukan() {
  const v = $("#v-rujukan"); if (!v) return;
  $("#rjFolder").href = FOLDER;
  $("#rjCats").innerHTML = CATS.map(([id, m]) => `<button type="button" data-cat="${id}">${m}</button>`).join("");
  $("#rjCats").addEventListener("click", (e) => { const b = e.target.closest("[data-cat]"); if (b) { cat = b.dataset.cat; renderRujukan(); } });
  $("#rjQ").addEventListener("input", renderRujukan);
  $("#rjAddBtn").addEventListener("click", () => { $("#rjAdd").hidden = !$("#rjAdd").hidden; $("#rjMsg").textContent = ""; if (!$("#rjAdd").hidden) $("#rjT").focus(); });
  $("#rjCancel").addEventListener("click", () => { $("#rjAdd").hidden = true; });
  $("#rjSave").addEventListener("click", () => {
    const t = $("#rjT").value.trim(), url = $("#rjU").value.trim(), d = $("#rjD").value.trim();
    if (!t || !url) { $("#rjMsg").textContent = "Isi tajuk dan pautan."; return; }
    if (!/^https:\/\//i.test(url)) { $("#rjMsg").textContent = "Pautan mesti bermula dengan https://"; return; }
    const a = mine(); a.unshift({ id: "u" + Date.now().toString(36), t, url, d }); saveMine(a);
    $("#rjT").value = $("#rjU").value = $("#rjD").value = ""; $("#rjAdd").hidden = true; cat = "saya"; renderRujukan();
  });
  $("#rjList").addEventListener("click", (e) => {
    const b = e.target.closest("[data-del]"); if (!b) return;
    if (delT !== b.dataset.del) { delT = b.dataset.del; b.textContent = "Tekan lagi untuk padam"; setTimeout(() => { if (delT === b.dataset.del) { delT = null; b.textContent = "Padam"; } }, 3000); return; }
    saveMine(mine().filter((m) => m.id !== delT)); delT = null; renderRujukan();
  });
}
