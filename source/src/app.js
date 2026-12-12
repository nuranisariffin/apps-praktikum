import Anthropic from "@anthropic-ai/sdk";
import html2pdf from "html2pdf.js";
import DSKP from "./dskp.json";

const $ = (s) => document.querySelector(s);
const LS = {
  key: "rph_api_key",
  model: "rph_model",
  logo: "rph_logo",
  last: "rph_last",
  kod: "rph_kod",
};

const STEPS = [
  { key: "set_induksi", label: "Set Induksi", langkah: "", minit: 3 },
  { key: "ulangkaji", label: "Ulangkaji Pembelajaran Lepas (Recall)", langkah: "Langkah 1:", minit: 2 },
  { key: "hasil_pembelajaran", label: "Hasil Pembelajaran", langkah: "Langkah 2:", minit: 5 },
  { key: "aktiviti_pembelajaran", label: "Aktiviti Pembelajaran", langkah: "Langkah 3:", minit: 15 },
  { key: "kolaboratif", label: "Aktiviti Kolaboratif/ Koperatif", langkah: "Langkah 4:", minit: 10 },
  { key: "pentaksiran", label: "Pentaksiran", langkah: "Langkah 5:", minit: 20 },
  { key: "penutup", label: "Penutup", langkah: "Langkah 6:", minit: 5 },
];

// OUM Lesson Plan V2 (2026), English template (PGDT HPGD4606_APPENDIX 1_V2(2026))
const STEPS_EN = ["Set Induction", "Step 1:|Recap of Previous Learning (Recall)", "Step 2:|Learning Outcomes", "Step 3:|Learning Activity", "Step 4:|Collaborative/ Cooperative Activity", "Step 5:|Assessment", "Step 6:|Conclusion"];
// "Generic Skills According to Subject" attachment of the V2 (2026) template
const GS_EN = `Early Childhood: communication, social interaction, fine motor skills, creativity and imagination, emotional regulation, problem-solving, listening and attention.
Language (English/BM/Mother Tongue): communication, critical thinking, reading comprehension, writing, listening and speaking, creativity, collaboration.
Mathematics: problem-solving, logical thinking, critical thinking, decision-making, accuracy and precision, collaboration, persistence/resilience.
Science: critical thinking, inquiry skills, problem-solving, observation skills, data interpretation, collaboration, communication of ideas.
Social Studies/History/Geography: critical thinking, communication, decision-making, ethical reasoning, collaboration, information literacy, civic awareness.
ICT/Technology: digital literacy, problem-solving, critical thinking, creativity, collaboration, communication, self-directed learning.
Art/Music/Creative: creativity and innovation, self-expression, fine motor skills, communication, collaboration, emotional intelligence, aesthetic appreciation.
Higher Education: critical thinking, reflective thinking, communication, collaboration, problem-solving, digital literacy, professional ethics, lifelong learning.`;
const isV3 = (f) => f?.format === "v3";

const strArr = { type: "array", items: { type: "string" } };
const stepSchema = {
  type: "object",
  additionalProperties: false,
  required: ["aktiviti_guru", "aktiviti_murid", "bahan", "organisasi"],
  properties: {
    aktiviti_guru: strArr,
    aktiviti_murid: strArr,
    bahan: strArr,
    organisasi: { type: "string" },
  },
};
const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "standard_kandungan", "standard_pembelajaran", "objektif_pembelajaran",
    "hasil_kognitif", "hasil_psikomotor", "hasil_afektif",
    "kemahiran_generik", "pengetahuan_sedia_ada", "langkah", "jurnal",
  ],
  properties: {
    standard_kandungan: { type: "string" },
    standard_pembelajaran: { type: "string" },
    objektif_pembelajaran: strArr,
    hasil_kognitif: strArr,
    hasil_psikomotor: strArr,
    hasil_afektif: strArr,
    kemahiran_generik: { type: "string" },
    pengetahuan_sedia_ada: { type: "string" },
    langkah: {
      type: "object",
      additionalProperties: false,
      required: STEPS.map((s) => s.key),
      properties: Object.fromEntries(STEPS.map((s) => [s.key, stepSchema])),
    },
    jurnal: {
      type: "object",
      additionalProperties: false,
      required: ["pemerhatian", "penilaian", "jangka_pendek", "jangka_panjang"],
      properties: {
        pemerhatian: { type: "string" },
        penilaian: { type: "string" },
        jangka_pendek: { type: "string" },
        jangka_panjang: { type: "string" },
      },
    },
  },
};

const SYSTEM = `Anda ialah pensyarah pendidikan berpengalaman di Malaysia yang membimbing guru pelatih praktikum (OUM, KPM) menulis Rancangan Pengajaran Harian (RPH) berdasarkan DSKP KSSR/KSSM.

Tulis kandungan RPH yang realistik, praktikal dan boleh terus digunakan di bilik darjah:
- Objektif dan hasil pembelajaran mesti boleh diukur, bermula dengan "Pada akhir PdP, murid dapat ..." dan menggunakan kata kerja Taksonomi Bloom (kognitif), Simpson/Dave (psikomotor) dan Krathwohl (afektif).
- Aktiviti guru dan aktiviti murid ditulis sebagai langkah bernombor yang ringkas, sepadan antara satu sama lain, dan muat dalam masa yang diberi untuk setiap peringkat.
- Set induksi menarik minat; ulangkaji menghubungkan pengetahuan sedia ada; aktiviti kolaboratif/koperatif menggunakan strategi PAK21 yang dinamakan (cth. Think-Pair-Share, Gallery Walk, Round Robin); pentaksiran menyatakan kaedah dan instrumen (cth. lembaran kerja, kuiz, pemerhatian); penutup merumus dan menerapkan nilai.
- "bahan" ialah Bahan Pengajaran & Pembelajaran (BBM) yang spesifik. "organisasi" ialah organisasi kelas (Kelas, Kumpulan, Berpasangan, Individu).
- Jika pengguna memberi Standard Kandungan/Standard Pembelajaran, gunakan teks itu tepat-tepat. Jika tidak, cadangkan SK/SP yang paling sesuai dari DSKP dan tambah "(cadangan, sila semak DSKP)" di hujungnya.
- Jurnal harian (refleksi) diisi selepas mengajar. Jika pengguna minta draf refleksi, tulis draf ringkas sebagai contoh; jika tidak, kembalikan string kosong untuk keempat-empat medan jurnal.
- Jangan masukkan nombor langkah atau tanda bullet dalam teks setiap item senarai; aplikasi akan menomborkannya.`;

const FIELDS = ["format", "bahasa", "mp", "tahun", "topik", "tajuk", "tarikh", "hari", "masa", "tempoh", "murid", "sk", "sp", "kg", "nota", "gaya"];

function getForm() {
  const f = {};
  for (const id of FIELDS) f[id] = ($("#" + id)?.value || "").trim();
  f.refleksi = $("#refleksi").checked;
  f.minit = STEPS.map((s) => Number($("#min_" + s.key).value) || s.minit);
  return f;
}

function userPrompt(f) {
  const lines = [
    `Mata pelajaran: ${f.mp}`,
    `Tahun/Tingkatan: ${f.tahun}`,
    `Topik: ${f.topik}`,
    f.tajuk && `Tajuk/Subtopik: ${f.tajuk}`,
    `Tempoh: ${f.tempoh || "60 minit"}`,
    f.murid && `Bilangan murid: ${f.murid}`,
    f.sk && `Standard Kandungan (guna tepat): ${f.sk}`,
    f.sp && `Standard Pembelajaran (guna tepat): ${f.sp}`,
    f.kg && `Kemahiran generik yang diingini: ${f.kg}`,
    `Peruntukan masa: ` + STEPS.map((s, i) => `${s.label} ${f.minit[i]} minit`).join("; "),
    f.nota && `Maklumat tambahan daripada guru: ${f.nota}`,
    `Draf refleksi/jurnal harian: ${f.refleksi ? "Ya, tuliskan draf" : "Tidak, biarkan kosong"}`,
    `Bahasa penulisan RPH: ${f.bahasa === "en" || isV3(f) ? "English (the whole lesson plan content in English)" : "Bahasa Melayu"}`,
    isV3(f) && `Format: OUM Practicum Lesson Plan V2 (2026). Write ALL content in English. Learning outcomes start with "By the end of the lesson, pupils will be able to ...". Put all measurable learning outcomes in hasil_kognitif/hasil_psikomotor/hasil_afektif (they are shown together as one "Learning Outcomes" list). Organisation values: Whole class, Groups, Pairs, Individual. kemahiran_generik: choose 2-4 skills that fit the subject from this OUM list:\n${GS_EN}`,
  ].filter(Boolean);
  const gaya = f.gaya
    ? `\n\nHasilkan mengikut gaya saya. Ikut nada, pilihan perkataan dan struktur ayat dalam contoh tulisan saya berikut (kekalkan format dan kandungan RPH yang diminta):\n"""\n${f.gaya}\n"""`
    : "";
  return "Sediakan kandungan RPH berdasarkan maklumat berikut:\n\n" + lines.join("\n") + gaya;
}

async function generate(f) {
  const apiKey = localStorage.getItem(LS.key);
  if (!apiKey) throw new Error("Sila masukkan kunci API Anthropic dalam Tetapan dahulu.");
  const model = localStorage.getItem(LS.model) || "claude-opus-5-5";
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });

  const params = {
    model,
    max_tokens: 16000,
    system: SYSTEM,
    messages: [{ role: "user", content: userPrompt(f) }],
    output_config: { format: { type: "json_schema", schema: SCHEMA }, effort: "medium" },
  };
  // Opus 5.5 / Sonnet 5.5: if a safety classifier declines, retry on a fallback model server-side.
  if (!model.startsWith("claude-haiku")) {
    params.betas = ["server-side-fallback-2026-07-01"];
    params.fallbacks = "default";
  }

  const stream = client.beta.messages.stream(params);
  let chars = 0;
  stream.on("text", (t) => {
    chars += t.length;
    setStatus(`AI sedang menulis RPH… (${chars} aksara)`);
  });
  const msg = await stream.finalMessage();

  if (msg.stop_reason === "refusal") throw new Error("AI menolak permintaan ini. Cuba ubah maklumat topik.");
  if (msg.stop_reason === "max_tokens") throw new Error("Jawapan AI terpotong. Cuba lagi atau kurangkan maklumat tambahan.");
  const text = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  return JSON.parse(text);
}

// ---------- Free mode: copy prompt to a free AI chat ----------
function exampleJson() {
  const st = { aktiviti_guru: ["..."], aktiviti_murid: ["..."], bahan: ["..."], organisasi: "Kelas" };
  return JSON.stringify({
    standard_kandungan: "...", standard_pembelajaran: "...", objektif_pembelajaran: ["..."],
    hasil_kognitif: ["..."], hasil_psikomotor: ["..."], hasil_afektif: ["..."],
    kemahiran_generik: "...", pengetahuan_sedia_ada: "...",
    langkah: Object.fromEntries(STEPS.map((x) => [x.key, st])),
    jurnal: { pemerhatian: "", penilaian: "", jangka_pendek: "", jangka_panjang: "" },
  }, null, 2);
}
function freePrompt(f) {
  return `${SYSTEM}

${userPrompt(f)}

PENTING: Balas dengan SATU blok JSON sahaja (tiada penerangan lain), ikut struktur dan nama medan tepat seperti contoh di bawah. Setiap senarai ("[...]") boleh ada beberapa item. Kunci dalam "langkah": set_induksi, ulangkaji, hasil_pembelajaran, aktiviti_pembelajaran, kolaboratif, pentaksiran, penutup.

${exampleJson()}`;
}
function parsePasted(text) {
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("Tiada JSON dijumpai. Pastikan anda menampal keseluruhan jawapan AI.");
  let d;
  try { d = JSON.parse(text.slice(a, b + 1)); }
  catch { throw new Error("Jawapan AI tidak lengkap atau rosak. Minta AI: \"Ulang jawapan dalam JSON yang sah sahaja\"."); }
  if (!d.langkah) throw new Error("Format jawapan tidak sepadan. Cuba salin prompt semula dan tanya AI sekali lagi.");
  return d;
}

// ---------- Rendering ----------
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const list = (arr) =>
  !arr || !arr.length ? "" : arr.length === 1 ? esc(arr[0]) : "<ol>" + arr.map((x) => `<li>${esc(x)}</li>`).join("") + "</ol>";
const ulist = (arr) => (!arr || !arr.length ? "" : "<ul>" + arr.map((x) => `<li>${esc(x)}</li>`).join("") + "</ul>");

// Logo size matches the OUM templates (Format 1 ≈ 7.9 cm wide, Format 2 ≈ 5.3 cm wide).
// width/height are set as attributes and inline style, since Word ignores stylesheet sizes.
let logoAR = Number(localStorage.getItem("rph_logo_ar")) || 0;
function measureLogo(src) {
  const im = new Image();
  im.onload = () => { logoAR = im.naturalWidth / im.naturalHeight || 3; try { localStorage.setItem("rph_logo_ar", logoAR); } catch {} };
  im.src = src;
}
function logoHtml(format) {
  const logo = localStorage.getItem(LS.logo);
  if (!logo) return "";
  const ar = logoAR || 3;
  let w = format === "v1" ? 300 : format === "v3" ? 150 : 200; // px at 96 dpi
  let h = Math.round(w / ar);
  const maxH = format === "v1" ? 100 : format === "v3" ? 60 : 80;
  if (h > maxH) { h = maxH; w = Math.round(h * ar); }
  return `<div class="r-logo" align="center" style="text-align:center"><img src="${logo}" alt="logo" width="${w}" height="${h}" style="width:${w}px;height:${h}px"></div>`;
}

function stepsTable(d, f, showMinit) {
  const rows = STEPS.map((s, i) => {
    const st = d.langkah?.[s.key] || {};
    const minit = showMinit ? f.minit[i] : "…";
    return `<tr>
      <td class="r-peringkat"><b>${s.langkah ? s.langkah + "<br>" : ""}${esc(s.label)}</b><br>(${minit} minit)</td>
      <td>${list(st.aktiviti_guru)}</td>
      <td>${list(st.aktiviti_murid)}</td>
      <td>${ulist(st.bahan)}</td>
      <td>${esc(st.organisasi)}</td></tr>`;
  }).join("");
  const j = d.jurnal || {};
  return `<table class="r-steps">
    <thead><tr><th>Peringkat</th><th>Aktiviti Guru</th><th>Aktiviti Murid</th><th>Bahan Pengajaran &amp; Pembelajaran</th><th>Organisasi Kelas</th></tr></thead>
    <tbody>${rows}
    <tr><td class="r-peringkat"><b>Langkah 7:<br>Jurnal Harian:</b></td><td colspan="4">
      <p><b>Pemerhatian:</b> ${esc(j.pemerhatian)}</p>
      <p><b>Penilaian:</b> ${esc(j.penilaian)}</p>
      <p><b>Tindakan Jangka Pendek:</b> ${esc(j.jangka_pendek)}</p>
      <p><b>Tindakan Jangka Panjang:</b> ${esc(j.jangka_panjang)}</p>
    </td></tr></tbody></table>`;
}

function renderFormat1(d, f) {
  const kod = localStorage.getItem(LS.kod) ?? "PGDT HPGD4606_APPENDIX 1_V2(2026)";
  return `${kod ? `<div class="r-kod">${esc(kod)}</div>` : ""}${logoHtml("v1")}
  <div class="r-title">RANCANGAN PENGAJARAN PRAKTIKUM</div>
  <table class="r-head">
    <tr><td class="lbl">Tahun</td><td class="c">:</td><td>${esc(f.tahun)}</td>
        <td class="lbl">Mata Pelajaran</td><td class="c">:</td><td>${esc(f.mp)}</td></tr>
    <tr><td></td><td></td><td></td>
        <td class="lbl">Topik<br>Tajuk</td><td class="c">:</td><td>${esc(f.topik)}${f.tajuk ? "<br>" + esc(f.tajuk) : ""}</td></tr>
    <tr><td class="lbl">Tarikh<br>Hari<br>Masa</td><td class="c">:<br>:<br>:</td><td>${esc(f.tarikh)}<br>${esc(f.hari)}<br>${esc(f.masa)}</td>
        <td class="lbl">Kemahiran Generik</td><td class="c">:</td><td>${esc(d.kemahiran_generik)}</td></tr>
    <tr><td></td><td></td><td></td><td class="lbl">Standard Kandungan</td><td class="c">:</td><td>${esc(d.standard_kandungan)}</td></tr>
    <tr><td></td><td></td><td></td><td class="lbl">Standard Pembelajaran</td><td class="c">:</td><td>${esc(d.standard_pembelajaran)}</td></tr>
    <tr><td class="lbl">Tempoh Masa</td><td class="c">:</td><td>${esc(f.tempoh || "60 Minit")}</td>
        <td class="lbl">Bilangan Murid</td><td class="c">:</td><td>${esc(f.murid)}</td></tr>
  </table>
  <p class="r-sub"><b>Hasil Pembelajaran:</b></p>
  <table class="r-hp"><thead><tr><th>Kognitif</th><th>Psikomotor</th><th>Afektif</th></tr></thead>
    <tbody><tr><td>${list(d.hasil_kognitif)}</td><td>${list(d.hasil_psikomotor)}</td><td>${list(d.hasil_afektif)}</td></tr></tbody></table>
  <p class="r-sub"><b>Pengetahuan Sedia Ada:</b> ${esc(d.pengetahuan_sedia_ada)}</p>
  ${stepsTable(d, f, true)}`;
}

function renderFormat2(d, f) {
  const hp = [...(d.hasil_kognitif || []), ...(d.hasil_psikomotor || []), ...(d.hasil_afektif || [])];
  const row = (a, b) => `<tr><td class="lbl">${a}</td><td class="c">:</td><td>${b}</td></tr>`;
  return `${logoHtml("v2")}
  <div class="r-title plain">RANCANGAN PENGAJARAN HARIAN</div>
  <div class="r-title">RANCANGAN PENGAJARAN PRAKTIKUM</div>
  <table class="r-head bare">
    <tr><td class="lbl">Tahap/Gred/Tahun</td><td class="c">:</td><td>${esc(f.tahun)}</td>
        <td class="lbl">Mata Pelajaran/Kursus/Subtopik</td><td class="c">:</td><td>${esc(f.mp)}<br>${esc(f.topik)}${f.tajuk ? " / " + esc(f.tajuk) : ""}</td></tr>
    <tr><td class="lbl">Tarikh dan Masa</td><td class="c">:</td><td>${esc([f.hari, f.tarikh, f.masa].filter(Boolean).join(", "))}</td>
        <td class="lbl">Kemahiran Generik</td><td class="c">:</td><td>${esc(d.kemahiran_generik)}</td></tr>
    <tr><td class="lbl">Tempoh Masa</td><td class="c">:</td><td>${esc(f.tempoh || "60 minit")}</td>
        <td class="lbl">Bilangan Murid</td><td class="c">:</td><td>${esc(f.murid)}</td></tr>
  </table>
  <table class="r-head bare">
    ${row("Standard Kandungan", esc(d.standard_kandungan))}
    ${row("Standard Pengajaran", esc(d.standard_pembelajaran))}
    ${row("Objektif Pembelajaran", list(d.objektif_pembelajaran))}
    ${row("Hasil Pembelajaran", list(hp))}
    ${row("Pengetahuan Sedia Ada", esc(d.pengetahuan_sedia_ada))}
  </table>
  ${stepsTable(d, f, true)}`;
}

function renderFormat3(d, f) {
  const kod = localStorage.getItem(LS.kod) ?? "PGDT HPGD4606_APPENDIX 1_V2(2026)";
  const lo = [...(d.hasil_kognitif || []), ...(d.hasil_psikomotor || []), ...(d.hasil_afektif || [])];
  const rows = STEPS.map((s, i) => {
    const st = d.langkah?.[s.key] || {};
    const [a, b] = STEPS_EN[i].includes("|") ? STEPS_EN[i].split("|") : ["", STEPS_EN[i]];
    return `<tr>
      <td class="r-peringkat"><b>${a ? a + "<br>" : ""}${esc(b)}</b><br>(${f.minit[i]} minutes)</td>
      <td>${list(st.aktiviti_guru)}</td>
      <td>${list(st.aktiviti_murid)}</td>
      <td>${ulist(st.bahan)}</td>
      <td>${esc(st.organisasi)}</td></tr>`;
  }).join("");
  const j = d.jurnal || {};
  const subj = [f.mp, [f.topik, f.tajuk].filter(Boolean).join(" / ")].filter(Boolean).map(esc).join("<br>");
  return `${kod ? `<div class="r-kod">${esc(kod)}</div>` : ""}${logoHtml("v3")}
  <div class="r-title plain">LESSON PLAN FORMAT</div>
  <div class="r-title">Practicum Lesson Plan (To be filled by student-teacher)</div>
  <table class="r-head line">
    <tr><td class="lbl">Level/Grade/Year</td><td class="c">:</td><td class="v">${esc(f.tahun)}</td>
        <td class="lbl">Subject/Course/ Subtopics</td><td class="c">:</td><td class="v">${subj}</td></tr>
    <tr><td class="lbl">Date and Time</td><td class="c">:</td><td class="v">${esc([f.hari, f.tarikh, f.masa].filter(Boolean).join(", "))}</td>
        <td class="lbl">Generic Skills</td><td class="c">:</td><td class="v">${esc(d.kemahiran_generik)}</td></tr>
    <tr><td class="lbl">Duration</td><td class="c">:</td><td class="v">${esc((f.tempoh || "60 minutes").replace(/minit/i, "minutes"))}</td>
        <td class="lbl">Number of Students</td><td class="c">:</td><td class="v">${esc(f.murid)}</td></tr>
  </table>
  <table class="r-lo">
    ${d.standard_kandungan ? `<tr><td class="lbl">Content Standard</td><td class="c">:</td><td>${esc(d.standard_kandungan)}</td></tr>` : ""}
    ${d.standard_pembelajaran ? `<tr><td class="lbl">Learning Standard</td><td class="c">:</td><td>${esc(d.standard_pembelajaran)}</td></tr>` : ""}
    <tr><td class="lbl">Learning Outcomes</td><td class="c">:</td><td>${list(lo)}</td></tr>
    <tr><td class="lbl">Previous/ Prior Knowledge</td><td class="c">:</td><td>${esc(d.pengetahuan_sedia_ada)}</td></tr>
  </table>
  <table class="r-steps">
    <thead><tr><th>Stage</th><th>Teacher Activities</th><th>Student Activities</th><th>Teaching &amp; Learning Materials</th><th>Class Organisation</th></tr></thead>
    <tbody>${rows}
    <tr><td class="r-peringkat"><b>Step 7:<br>Daily Reflective Journal:</b></td><td colspan="4">${jurnalCell(j, f)}</td></tr></tbody></table>`;
}

function render(d, f, scroll = true) {
  const html = isV3(f) ? renderFormat3(d, f) : f.format === "v2" ? renderFormat2(d, f) : renderFormat1(d, f);
  $("#doc").innerHTML = html;
  show("result");
}

// ---------- Export ----------
function docCss() {
  return [...document.querySelectorAll("style")].map((s) => s.textContent).join("\n").match(/\/\*DOC\*\/([\s\S]*?)\/\*ENDDOC\*\//)[1];
}
function fileName(ext) {
  const f = getForm();
  return `${isV3(f) ? "LessonPlan" : "RPH"}_${(f.mp || "subjek").replace(/\W+/g, "_")}_${(f.tarikh || "").replace(/\W+/g, "-")}.${ext}`.replace(/_\./, ".");
}
function fixImgSizes(root) {
  // Word ignores CSS sizes: copy each image's on-screen size into width/height attributes.
  root.querySelectorAll("img").forEach((img) => {
    const live = $("#doc").querySelectorAll("img")[[...root.querySelectorAll("img")].indexOf(img)];
    const w = Math.round(live?.offsetWidth || img.width), h = Math.round(live?.offsetHeight || img.height);
    if (w && h) { img.setAttribute("width", w); img.setAttribute("height", h); img.style.width = w + "px"; img.style.height = h + "px"; img.style.maxHeight = ""; }
  });
}
function exportWord() {
  const tmp = document.createElement("div");
  tmp.innerHTML = $("#doc").innerHTML;
  fixImgSizes(tmp);
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>RPH</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
<style>@page{size:21cm 29.7cm;margin:2cm 1.8cm}${docCss()}</style></head>
<body><div id="doc">${tmp.innerHTML}</div></body></html>`;
  const blob = new Blob(["﻿", html], { type: "application/msword" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = fileName("doc");
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

async function exportPdf() {
  const btn = $("#pdf");
  btn.disabled = true;
  const old = btn.textContent;
  btn.textContent = "⏳ Menjana PDF…";
  const holder = document.createElement("div");
  holder.style.cssText = "position:absolute;left:-10000px;top:0;width:190mm;background:#fff";
  holder.innerHTML = `<div id="doc">${$("#doc").innerHTML}</div>`;
  fixImgSizes(holder.firstChild);
  document.body.appendChild(holder);
  try {
    await html2pdf()
      .set({
        margin: [12, 10, 12, 10],
        filename: fileName("pdf"),
        image: { type: "jpeg", quality: 0.96 },
        html2canvas: { scale: 2, backgroundColor: "#ffffff", useCORS: true },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        pagebreak: { mode: ["css", "legacy"], avoid: ["tr", ".r-title"] },
      })
      .from(holder.firstChild)
      .save();
  } catch (e) {
    console.error(e);
    alert("PDF gagal dijana. Cuba butang Cetak dan pilih 'Save as PDF', atau muat turun Word.");
  } finally {
    holder.remove();
    btn.disabled = false;
    btn.textContent = old;
  }
}

// ---------- UI ----------
function setStatus(msg, kind = "") {
  const el = $("#status");
  el.textContent = msg;
  el.className = "status " + kind;
}

function initSteps() {
  $("#minit").innerHTML = STEPS.map(
    (s) => `<label>${s.label}<input type="number" min="1" id="min_${s.key}" value="${s.minit}"></label>`
  ).join("");
  const update = () => {
    const total = STEPS.reduce((a, s) => a + (Number($("#min_" + s.key).value) || 0), 0);
    $("#jumlah").textContent = `Jumlah: ${total} minit`;
  };
  $("#minit").addEventListener("input", update);
  update();
}

// ---------- DSKP picker ----------
const titleCase = (s) => s.toLowerCase().replace(/(^|[\s(\-/])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
function initDskp() {
  const mp = $("#dk_mp"), th = $("#dk_th"), tp = $("#dk_tp"), sk = $("#dk_sk"), spBox = $("#dk_sp"), btn = $("#dk_isi"), src = $("#dk_src");
  if (!mp) return;
  const opt = (v, t) => `<option value="${esc(v)}">${esc(t)}</option>`;
  mp.innerHTML = opt("", "— pilih —") + Object.keys(DSKP).map((s) => opt(s, s)).join("");
  const doc = () => (DSKP[mp.value] || {})[th.value];
  const topic = () => (doc()?.t || [])[tp.value];
  const skObj = () => (topic()?.[2] || [])[sk.value];
  const reset = (...els) => els.forEach((e) => { e.innerHTML = ""; e.disabled = true; });
  function showSp() {
    const s = skObj();
    spBox.innerHTML = "";
    btn.disabled = !s;
    if (!s) return;
    spBox.innerHTML = `<button type="button" class="dk-all">Tandakan semua SP</button>` +
      s[2].map(([n, t], i) => `<label><input type="checkbox" value="${i}"${i === 0 ? " checked" : ""}><span><b>${esc(n)}</b> ${esc(t)}</span></label>`).join("");
    spBox.querySelector(".dk-all").onclick = () => spBox.querySelectorAll("input").forEach((c) => (c.checked = true));
  }
  mp.onchange = () => {
    reset(th, tp, sk); spBox.innerHTML = ""; btn.disabled = true; src.textContent = "";
    if (!DSKP[mp.value]) return;
    th.innerHTML = opt("", "— pilih —") + Object.keys(DSKP[mp.value]).map((l) => opt(l, l)).join("");
    th.disabled = false;
  };
  th.onchange = () => {
    reset(tp, sk); spBox.innerHTML = ""; btn.disabled = true;
    const d = doc(); if (!d) { src.textContent = ""; return; }
    tp.innerHTML = opt("", "— pilih —") + d.t.map((t, i) => opt(i, `${t[0]}.0 ${t[1] ? titleCase(t[1]) : "Tajuk " + t[0]}`)).join("");
    tp.disabled = false;
    src.textContent = "Sumber: " + d.s + (d.en ? " (versi Bahasa Inggeris; DSKP Bahasa Melayu tiada di laman BPK)" : "");
  };
  tp.onchange = () => {
    reset(sk); spBox.innerHTML = ""; btn.disabled = true;
    const t = topic(); if (!t) return;
    sk.innerHTML = t[2].map((s, i) => opt(i, `${s[0]} ${s[1]}`)).join("");
    sk.disabled = false; showSp();
  };
  sk.onchange = showSp;
  btn.onclick = () => {
    const t = topic(), s = skObj(); if (!t || !s) return;
    const picked = [...spBox.querySelectorAll("input:checked")].map((c) => s[2][+c.value]);
    if (!picked.length) { setStatus("Tandakan sekurang-kurangnya satu SP.", "err"); return; }
    $("#mp").value = mp.value;
    const tv = $("#tahun").value.trim();
    if (!tv.toLowerCase().startsWith(th.value.toLowerCase())) $("#tahun").value = th.value;
    $("#topik").value = t[1] ? titleCase(t[1]) : "";
    if (!$("#tajuk").value.trim()) $("#tajuk").value = s[1];
    $("#sk").value = `${s[0]} ${s[1]}`;
    $("#sp").value = picked.map(([n, x]) => `${n} ${x}`).join("\n");
    $("#form").dispatchEvent(new Event("input", { bubbles: true }));
    setStatus(`SK ${s[0]} dan ${picked.length} SP dimasukkan dari DSKP.`, "ok");
    $("#mp").scrollIntoView({ behavior: "smooth", block: "center" });
  };
}

function initSettings() {
  $("#apikey").value = localStorage.getItem(LS.key) || "";
  $("#model").value = localStorage.getItem(LS.model) || "claude-opus-5-5";
  $("#kod").value = localStorage.getItem(LS.kod) ?? "PGDT HPGD4606_APPENDIX 1_V2(2026)";
  $("#uname").value = localStorage.getItem("rph_uname") || "";
  $("#saveSettings").onclick = () => {
    localStorage.setItem(LS.key, $("#apikey").value.trim());
    localStorage.setItem(LS.model, $("#model").value);
    localStorage.setItem(LS.kod, $("#kod").value);
    localStorage.setItem("rph_uname", $("#uname").value.trim());
    $("#settingsMsg").textContent = "Tetapan disimpan dalam pelayar ini.";
  };
  $("#clearKey").onclick = () => {
    localStorage.removeItem(LS.key);
    $("#apikey").value = "";
    $("#settingsMsg").textContent = "Kunci API dipadam dari pelayar ini.";
  };
  $("#logo").onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const r = new FileReader();
    r.onload = () => {
      localStorage.setItem(LS.logo, r.result);
      measureLogo(r.result);
      $("#settingsMsg").textContent = "Logo disimpan.";
    };
    r.readAsDataURL(file);
  };
  $("#clearLogo").onclick = () => {
    localStorage.removeItem(LS.logo);
    $("#settingsMsg").textContent = "Logo dibuang.";
  };
}

function initFx() {
  const icons = ["📚", "✏️", "📖", "🖍️", "📘", "✏️", "📗", "📐", "📕", "⭐"];
  const box = $("#icons");
  for (let i = 0; i < 16; i++) {
    const sp = document.createElement("span");
    sp.textContent = icons[i % icons.length];
    sp.style.left = Math.random() * 100 + "%";
    sp.style.animationDuration = 14 + Math.random() * 16 + "s";
    sp.style.animationDelay = -Math.random() * 25 + "s";
    sp.style.fontSize = 20 + Math.random() * 20 + "px";
    box.appendChild(sp);
  }
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const r = btn.getBoundingClientRect(), d = Math.max(r.width, r.height);
    const c = document.createElement("span");
    c.className = "ripple";
    c.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    btn.appendChild(c);
    setTimeout(() => c.remove(), 650);
  });
}

// ---------- History & views ----------
const HKEY = "rph_history";
let current = null; // id of RPH shown
const loadH = () => { try { return JSON.parse(localStorage.getItem(HKEY)) || []; } catch { return []; } };
const saveH = (h) => { try { localStorage.setItem(HKEY, JSON.stringify(h)); } catch (e) { setStatus("Storan pelayar penuh. Padam beberapa RPH lama.", "err"); } };
function saveNew(d, f) {
  const h = loadH();
  current = Date.now().toString(36);
  h.unshift({ id: current, at: new Date().toISOString(), d, f, html: null });
  saveH(h.slice(0, 50));
}
function saveEdits() {
  if (!current) return;
  const h = loadH(), it = h.find((x) => x.id === current);
  if (it) { it.html = $("#doc").innerHTML; saveH(h); }
}
function openItem(id) {
  const it = loadH().find((x) => x.id === id);
  if (!it) return;
  current = id;
  fillForm(it.f);
  if (it.html) { $("#doc").innerHTML = it.html; show("result"); } else render(it.d, it.f);
}
function fillForm(f) {
  for (const id of FIELDS) if ($("#" + id) && f[id] !== undefined) $("#" + id).value = f[id];
  if (f.minit) STEPS.forEach((s, i) => ($("#min_" + s.key).value = f.minit[i]));
  $("#refleksi").checked = !!f.refleksi;
  $("#minit").dispatchEvent(new Event("input"));
}
const HARI = ["AHD", "ISN", "SEL", "RAB", "KHA", "JUM", "SAB"], BLN = ["Jan","Feb","Mac","Apr","Mei","Jun","Jul","Ogo","Sep","Okt","Nov","Dis"];
function itemHtml(it) {
  const dt = new Date(it.at);
  const day = it.f.hari ? esc(it.f.hari.slice(0, 3).toUpperCase()) : HARI[dt.getDay()];
  const title = `RPH ${esc(it.f.mp)} ${esc(it.f.tahun)}`;
  const sub = esc([it.f.topik, it.f.tajuk].filter(Boolean).join(": "));
  return `<div class="ritem" data-id="${it.id}" role="button" tabindex="0">
    <div class="date"><i>${day}</i><b>${dt.getDate()} ${BLN[dt.getMonth()]}</b></div>
    <div class="rtext"><b>${title}</b><span>${sub}</span></div>
    <span class="chip">✓ ${isV3(it.f) ? "V2 English" : it.f.format === "v2" ? "V2 BM" : "Format 1"}</span>
    <button type="button" class="dots" data-del="${it.id}" title="Padam" aria-label="Padam">🗑</button></div>`;
}
function weekStart() { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }
function renderLists() {
  const h = loadH();
  const ws = weekStart();
  const wk = h.filter((it) => new Date(it.at) >= ws);
  const n = Math.min(wk.length, 5);
  $("#pbar").style.width = (n / 5) * 100 + "%";
  $("#pnum").textContent = `${wk.length} / 5`;
  $("#recent").innerHTML = wk.length ? wk.slice(0, 5).map((it) => {
    const done = !!it.jurnalSaved;
    return `<div class="witem ${done ? "" : "todo"}" data-id="${it.id}" role="button" tabindex="0">
      <span class="box ${done ? "on" : ""}">${done ? "✓" : ""}</span>
      <span class="t">RPH ${esc(it.f.mp)} ${esc(it.f.tahun)}: ${esc(it.f.topik)}</span>
      <span class="st ${done ? "" : "w"}">${done ? "✓ Refleksi siap" : "Refleksi belum diisi"}</span></div>`;
  }).join("") : `<div class="empty">Belum ada RPH minggu ini. Klik <b>Cipta RPH</b> untuk mula.</div>`;
  const q = ($("#search").value || "").toLowerCase();
  const all = h.filter((it) => !q || JSON.stringify(it.f).toLowerCase().includes(q));
  $("#all").innerHTML = all.length ? all.map(itemHtml).join("") : `<div class="empty">Tiada RPH dijumpai.</div>`;
}
const JK = ["pemerhatian", "penilaian", "jangka_pendek", "jangka_panjang"];
function jurnalCell(j, f) {
  if (isV3(f)) return `<p><b>Observation:</b> ${esc(j.pemerhatian)}</p><p><b>Evaluation:</b> ${esc(j.penilaian)}</p><p><b>Short-term action:</b> ${esc(j.jangka_pendek)}</p><p><b>Long-term action:</b> ${esc(j.jangka_panjang)}</p>`;
  return `<p><b>Pemerhatian:</b> ${esc(j.pemerhatian)}</p><p><b>Penilaian:</b> ${esc(j.penilaian)}</p><p><b>Tindakan Jangka Pendek:</b> ${esc(j.jangka_pendek)}</p><p><b>Tindakan Jangka Panjang:</b> ${esc(j.jangka_panjang)}</p>`;
}
function fillJournal() {
  const h = loadH();
  $("#jSel").innerHTML = h.length ? h.map((it) => `<option value="${it.id}">${esc(it.f.mp)} ${esc(it.f.tahun)}: ${esc(it.f.topik)} (${new Date(it.at).toLocaleDateString("ms-MY")})</option>`).join("") : `<option value="">Belum ada RPH</option>`;
  if (current && h.some((x) => x.id === current)) $("#jSel").value = current;
  loadJournal();
}
function loadJournal() {
  const it = loadH().find((x) => x.id === $("#jSel").value);
  const j = it?.d?.jurnal || {};
  JK.forEach((k) => ($("#j_" + k).value = j[k] || ""));
  $("#jMsg").textContent = "";
}
function saveJournal() {
  const h = loadH(), it = h.find((x) => x.id === $("#jSel").value);
  if (!it) return;
  it.d.jurnal = Object.fromEntries(JK.map((k) => [k, $("#j_" + k).value.trim()]));
  it.jurnalSaved = JK.some((k) => it.d.jurnal[k]);
  if (it.html) {
    const tmp = document.createElement("div");
    tmp.innerHTML = it.html;
    const rows = tmp.querySelectorAll(".r-steps tr");
    const cell = rows[rows.length - 1]?.cells[1];
    if (cell) cell.innerHTML = jurnalCell(it.d.jurnal, it.f);
    it.html = tmp.innerHTML;
  }
  saveH(h);
  $("#jMsg").textContent = "Refleksi disimpan ✓";
}
let avatarSvg = null;
function renderAvatar() {
  const box = $("#avatarBox");
  if (avatarSvg === null) avatarSvg = box.innerHTML;
  let src = null; try { src = localStorage.getItem("rph_avatar"); } catch {}
  box.innerHTML = src ? `<img src="${src}" alt="Gambar profil">` : avatarSvg;
}
function setAvatar(file) {
  const r = new FileReader();
  r.onload = () => {
    const im = new Image();
    im.onload = () => {
      // square centre crop, biased up a little so the whole head shows
      const s = Math.min(im.naturalWidth, im.naturalHeight);
      const sx = (im.naturalWidth - s) / 2, sy = Math.max(0, (im.naturalHeight - s) * 0.3);
      const c = document.createElement("canvas"); c.width = c.height = 300;
      c.getContext("2d").drawImage(im, sx, sy, s, s, 0, 0, 300, 300);
      try { localStorage.setItem("rph_avatar", c.toDataURL("image/jpeg", 0.85)); } catch { alert("Gambar terlalu besar untuk disimpan."); }
      renderAvatar();
    };
    im.src = r.result;
  };
  r.readAsDataURL(file);
}
function renderHomeTop() {
  renderAvatar();
  let name = ""; try { name = localStorage.getItem("rph_uname") || ""; } catch {}
  $("#hiName").textContent = (name || "Guru Pelatih") + "!";
  const logo = localStorage.getItem(LS.logo);
  $("#logoSlot").innerHTML = logo ? `<img src="${logo}" alt="Logo">` : `<span class="ph" data-go="settings">+ Logo institusi<br><small>(Tetapan)</small></span>`;
}
const KG = [
  ["Kemahiran Berfikir Aras Tinggi (KBAT)", "Mengaplikasi, menganalisis, menilai, mencipta"],
  ["Komunikasi", "Berbincang, membentang, bersoal jawab"],
  ["Kolaboratif", "Bekerja dalam kumpulan atau berpasangan"],
  ["Kreativiti dan Inovasi", "Menghasilkan idea atau produk baharu"],
  ["Teknologi Maklumat dan Komunikasi (TMK)", "Guna video, aplikasi, internet"],
  ["Pemikiran Kritis", "Menilai maklumat dan membuat keputusan"],
  ["Penyelesaian Masalah", "Mencari jalan penyelesaian"],
  ["Keusahawanan", "Nilai dan amalan keusahawanan"],
  ["Kelestarian Global", "Menjaga alam sekitar dan sumber"],
  ["Nilai Murni", "Kerjasama, hormat-menghormati, bertanggungjawab"],
];
function show(v) {
  if (v === "last") { const h = loadH(); if (h.length) return openItem(h[0].id); v = "create"; }
  if (v === "result" && !$("#doc").innerHTML) v = "create";
  document.querySelectorAll(".view").forEach((el) => (el.hidden = el.id !== "v-" + v));
  const navKey = v === "result" ? "list" : v === "settings" ? "settings" : ["kg", "journal"].includes(v) ? "home" : v;
  document.querySelectorAll(".nav a").forEach((a) => a.classList.toggle("on", a.dataset.go === navKey));
  if (v === "home" || v === "list") renderLists();
  if (v === "home") renderHomeTop();
  if (v === "journal") fillJournal();
  if (location.hash !== "#" + v) history.replaceState(null, "", "#" + v);
  scrollTo({ top: 0 });
}
function initViews() {
  document.addEventListener("click", (e) => {
    const del = e.target.closest("[data-del]");
    if (del) {
      e.stopPropagation();
      if (del.dataset.confirm) { saveH(loadH().filter((x) => x.id !== del.dataset.del)); renderLists(); }
      else { del.dataset.confirm = "1"; del.textContent = "Padam?"; setTimeout(() => { delete del.dataset.confirm; del.textContent = "🗑"; }, 3000); }
      return;
    }
    const go = e.target.closest("[data-go]");
    if (go) { e.preventDefault(); show(go.dataset.go); return; }
    const it = e.target.closest(".ritem,.witem");
    if (it) openItem(it.dataset.id);
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.classList?.contains("ritem")) openItem(e.target.dataset.id); });
  $("#search").addEventListener("input", renderLists);
  $("#backupOut").onclick = backupOut;
  $("#avatarIn").onchange = (e) => { if (e.target.files[0]) setAvatar(e.target.files[0]); e.target.value = ""; };
  $("#clearAvatar").onclick = () => { try { localStorage.removeItem("rph_avatar"); } catch {} renderAvatar(); $("#settingsMsg").textContent = "Gambar profil dibuang."; };
  $("#backupIn").onchange = (e) => { if (e.target.files[0]) backupIn(e.target.files[0]); e.target.value = ""; };
  $("#jSel").onchange = loadJournal;
  $("#jSave").onclick = saveJournal;
  $("#jOpen").onclick = () => $("#jSel").value && openItem($("#jSel").value);
  let t; $("#doc").addEventListener("input", () => { clearTimeout(t); t = setTimeout(saveEdits, 600); });
  $("#edit").onclick = () => show("create");
  $("#kgs").innerHTML = KG.map(([a, b]) => `<div role="button" tabindex="0" data-kg="${esc(a)}"><b>${esc(a)}</b><br><span class="note">${esc(b)}</span></div>`).join("");
  $("#kgs").addEventListener("click", (e) => {
    const k = e.target.closest("[data-kg]"); if (!k) return;
    const cur = $("#kg").value.split(",").map((x) => x.trim()).filter(Boolean);
    if (!cur.includes(k.dataset.kg)) cur.push(k.dataset.kg);
    $("#kg").value = cur.join(", ");
    k.style.background = "#dcf7e8";
  });
  try {
    const last = localStorage.getItem(LS.last);
    if (last && !loadH().length) { const { d, f } = JSON.parse(last); saveNew(d, f); }
    localStorage.removeItem(LS.last);
  } catch {}
  const start = location.hash.slice(1);
  show(["create", "list", "guide", "settings", "kg", "journal"].includes(start) ? start : "home");
}

// ---------- Backup ----------
const BKEYS = [HKEY, LS.logo, "rph_logo_ar", LS.kod, "rph_uname", LS.model, "rph_gaya", "rph_avatar"];
function backupOut() {
  const data = { app: "apps-praktikum", version: 1, at: new Date().toISOString(), items: {} };
  for (const k of BKEYS) { const v = localStorage.getItem(k); if (v !== null) data.items[k] = v; }
  const n = loadH().length;
  const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
  const a = document.createElement("a");
  const d = new Date();
  a.href = URL.createObjectURL(blob);
  a.download = `sandaran-apps-praktikum-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  $("#backupMsg").textContent = `Sandaran ${n} RPH dimuat turun.`;
}
function backupIn(file) {
  const r = new FileReader();
  r.onload = () => {
    try {
      const data = JSON.parse(r.result);
      if (data.app !== "apps-praktikum" || !data.items) throw new Error();
      const incoming = JSON.parse(data.items[HKEY] || "[]");
      const have = loadH(), ids = new Set(have.map((x) => x.id));
      const merged = [...have, ...incoming.filter((x) => !ids.has(x.id))].sort((a, b) => (a.at < b.at ? 1 : -1));
      saveH(merged);
      for (const k of BKEYS) if (k !== HKEY && data.items[k] != null && localStorage.getItem(k) == null) localStorage.setItem(k, data.items[k]);
      logoAR = Number(localStorage.getItem("rph_logo_ar")) || logoAR;
      $("#backupMsg").textContent = `${merged.length - have.length} RPH dipulihkan (jumlah ${merged.length}).`;
      initSettings();
    } catch {
      $("#backupMsg").textContent = "Fail ini bukan sandaran Apps Praktikum.";
    }
  };
  r.readAsText(file);
}

function init() {
  initFx();
  try { $("#gaya").value = localStorage.getItem("rph_gaya") || ""; } catch {}
  $("#gaya").addEventListener("input", () => { try { localStorage.setItem("rph_gaya", $("#gaya").value); } catch {} });
  { const l = localStorage.getItem(LS.logo); if (l) measureLogo(l); }
  initSteps();
  initSettings();
  initDskp();
  $("#form").onsubmit = async (e) => {
    e.preventDefault();
    const f = getForm();
    const btn = $("#go");
    btn.disabled = true;
    setStatus("Menghantar maklumat kepada AI…", "busy");
    try {
      const d = await generate(f);
      saveNew(d, f);
      render(d, f);
      setStatus("Siap!", "ok");
    } catch (err) {
      console.error(err);
      let m = err?.message || String(err);
      if (err?.status === 401) m = "Kunci API tidak sah. Semak semula dalam Tetapan.";
      else if (err?.status === 429) m = "Had penggunaan API dicapai. Tunggu sebentar dan cuba lagi.";
      else if (err?.status === 400 && /credit/i.test(m)) m = "Baki kredit API tidak mencukupi. Tambah kredit di console.anthropic.com.";
      setStatus("Ralat: " + m, "err");
    } finally {
      btn.disabled = false;
    }
  };
  $("#copyPrompt").onclick = async () => {
    if (!$("#form").reportValidity()) return;
    const p = freePrompt(getForm());
    $("#promptBox").value = p;
    $("#promptBox").hidden = false;
    try { await navigator.clipboard.writeText(p); setStatus("Prompt disalin. Tampal ke Claude.ai atau ChatGPT, kemudian tampal jawapannya di bawah.", "ok"); }
    catch { $("#promptBox").select(); setStatus("Salin teks prompt dalam kotak di bawah (Ctrl+C), kemudian tampal ke AI.", "ok"); }
  };
  $("#arrange").onclick = () => {
    try {
      const f = getForm();
      const d = parsePasted($("#pasted").value);
      saveNew(d, f);
      render(d, f);
      setStatus("Siap!", "ok");
    } catch (err) { setStatus("Ralat: " + err.message, "err"); }
  };
  const setMode = () => {
    const free = $("#mode").value === "free";
    $("#apiBox").hidden = free; $("#freeBox").hidden = !free;
  };
  $("#mode").onchange = setMode; setMode();
  // V2 (2026) comes in an English (v3) and a Bahasa Melayu (v2) version
  const syncLang = () => { const v = $("#format").value; if (v === "v3") $("#bahasa").value = "en"; else if (v === "v2") $("#bahasa").value = "ms"; };
  $("#format").addEventListener("change", syncLang); syncLang();
  $("#word").onclick = exportWord;
  $("#pdf").onclick = exportPdf;
  $("#print").onclick = () => {
    try { window.print(); } catch { alert("Cetakan disekat di sini. Guna butang Muat turun PDF."); }
  };

  initViews();
}

if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}

// exposed for testing
window.__rph = { render, getForm, STEPS, parsePasted };
init();
