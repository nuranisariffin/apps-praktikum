import { unzipSync, zipSync, strFromU8 } from "fflate";
import { jsonrepair } from "jsonrepair";
import html2pdf from "html2pdf.js";
import DSKP from "./dskp.json";
import DSKP_EN from "./dskp_en.json";
import { htmlToDocx } from "./word.js";
import { dailyDocx, weeklyDocx, attendanceDocx } from "./forms.js";
import { ITEMS as PF_ITEMS, portfolioDocx, skeletonHtml } from "./portfolio.js";
import { PDFDocument } from "pdf-lib";
import { fileSave, fileDrop, fileGet, filesClear, flush as filesFlush, filesPending } from "./files.js";
import { renderAsync as renderDocx } from "docx-preview";
import { initEvidence, evList, evAdd, evUpdate, evRemove, evClear, evPending, flush as evFlush, applyRemote as evApplyRemote } from "./evidence.js";
import { initI18n, uiLang } from "./i18n.js";
import { LOG, KINDS, readLog, logAct, mergeLog } from "./activity-log.js";
import OUM_LOGO from "./oum-logo.png";
const OUM_AR = 2048 / 651; // OUM logo from the official templates (not changed or stretched)
import THUMBS from "./thumbs.json";
import * as cloud from "./cloud.js";
import * as drive from "./drive.js";
import { initRujukan, renderRujukan, RKEY as RJ_KEY } from "./rujukan.js";
import { initVideo, renderVideo, videoReady, videoWipe } from "./video.js";
import { initGame, renderGame, gameWipe } from "./game.js";
import { games, videos, madeAt } from "./saved-store.js";
import { initRpt, renderRpt, PKEY as RPT_KEY, LKEY as RPT_LOGO } from "./rpt.js";
import { initClassroom, openClassById, renderHomeTT, showTimetable, showClasses, classroomReady, classroomPending, classroomWipe, TKEY as TT_KEY, KKEY as KL_KEY } from "./classroom.js";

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
// Document code printed at the top right (Word header) of each OUM template
const KOD = { v3: "PGDT HPGD4606_APPENDIX 1_V2(2026)", v2: "", v1: "PGDT HPGD4606_APPENDIX 1_V2(2026)" };
const FMT_CARDS = [
  ["v3", "V2 (2026) · English", "Lesson Plan Format. Kod: PGDT HPGD4606_APPENDIX 1_V2(2026)"],
  ["v2", "V2 (2026) · Bahasa Melayu", "Rancangan Pengajaran Harian. Tiada kod dokumen"],
  ["v1", "Format OUM 1", "HP Kognitif/Psikomotor/Afektif. Kod: PGDT HPGD4606_APPENDIX 1_V2(2026)"],
];

// Length of the lesson plan. Both lengths must still cover every element of the HPGD4606 rubric.
const LEN_CARDS = [
  ["ringkas", "⚡ Ringkas", "2-5 langkah pendek setiap peringkat. Kurang muka surat, mudah dibaca semasa mengajar."],
  ["terperinci", "📖 Terperinci", "Huraian lebih panjang bagi setiap langkah. Lebih banyak muka surat."],
];
const PANJANG = {
  ringkas: `PANJANG RPH: RINGKAS TETAPI LENGKAP. Had ini WAJIB dipatuhi dan mengatasi panjang ayat dalam contoh gaya (jika ada). Pendekkan ayat, BUKAN elemen rubrik.
- set_induksi, ulangkaji, penutup: 2-3 item aktiviti_guru dan 2-3 item aktiviti_murid. hasil_pembelajaran: 2 item setiap satu.
- aktiviti_pembelajaran, kolaboratif, pentaksiran: 3-5 item aktiviti_guru dan 3-5 item aktiviti_murid.
- Setiap item satu ayat pendek, paling banyak 15 patah perkataan. Jangan ulang maklumat yang sama dalam item atau peringkat lain.
- bahan: paling banyak 3 item, 1-4 patah perkataan setiap satu.
- objektif_pembelajaran: 2 item. hasil_kognitif, hasil_psikomotor, hasil_afektif: 2 item setiap satu, paling banyak 18 patah perkataan setiap item, masih boleh diukur.
- kemahiran_generik: 2-4 nama kemahiran sahaja, tanpa huraian. pengetahuan_sedia_ada: satu ayat.
- jurnal (hanya jika draf refleksi diminta): 2-3 ayat setiap medan.
- Standard Kandungan dan Standard Pembelajaran yang diberi TIDAK dipendekkan.
Elemen yang WAJIB masih ada (semak sebelum menjawab):
1. Keselamatan atau peraturan aktiviti serta sokongan kepada murid (hasil_pembelajaran atau aktiviti_pembelajaran).
2. BBM khusus yang benar-benar digunakan dalam aktiviti.
3. Aktiviti kumpulan berperingkat dengan strategi PAK21 yang dinamakan, peranan ahli dan hasil kumpulan (kolaboratif).
4. Satu item pengayaan untuk murid cepat dan satu item pemulihan/bimbingan untuk murid lemah (aktiviti_pembelajaran atau pentaksiran).
5. Kaedah dan instrumen pentaksiran, kriteria kejayaan dan maklum balas kepada murid (pentaksiran).
6. Rumusan dan nilai murni (penutup).`,
  terperinci: `PANJANG RPH: TERPERINCI.
- set_induksi, ulangkaji, hasil_pembelajaran, penutup: 3-4 item aktiviti_guru dan aktiviti_murid.
- aktiviti_pembelajaran, kolaboratif, pentaksiran: 5-8 item aktiviti_guru dan aktiviti_murid.
- Huraikan setiap item dengan jelas: contoh soalan guru, contoh jawapan murid, cara bahan digunakan, peranan ahli kumpulan, pengayaan, pemulihan dan maklum balas.`,
};
// Lesson plans saved before this choice existed have no length and were written in full
const panjangOf = (f) => (PANJANG[f?.panjang] ? f.panjang : "terperinci");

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

const SYSTEM = `Anda ialah guru pelatih praktikum (OUM, Program PGDT) di sekolah di Malaysia yang sedang menulis Rancangan Pengajaran Harian (RPH) anda sendiri untuk kelas sebenar anda, berdasarkan DSKP KSSR/KSSM.

Tulis dengan suara guru pelatih: jelas, praktikal dan semula jadi, seperti guru yang merancang kelasnya sendiri. Elakkan bahasa akademik yang berbunga atau terlalu sempurna. Namun begitu, RPH MESTI memenuhi aras CEMERLANG dalam Rubrik Penilaian Portfolio HPGD4606 (Bidang Fokus 2: Pengajaran dan Pembelajaran):
- Persekitaran pembelajaran yang selamat dan menyokong: arahan keselamatan apabila menggunakan alatan atau bergerak, suasana yang menggalakkan, semua murid terlibat.
- Pengetahuan yang kukuh melalui bahan dan sumber yang sesuai: BBM dan sumber yang spesifik (termasuk buku teks jika diberi) dan digunakan dengan jelas dalam aktiviti.
- Progresif untuk pembelajaran berkumpulan: aktiviti kumpulan/berpasangan yang berperingkat daripada mudah ke mencabar, dengan peranan ahli dan hasil kumpulan yang jelas.
- Pelbagai hasil pembelajaran: kognitif, psikomotor dan afektif, semuanya boleh diukur.
- Dioptimumkan untuk murid secara individu: sediakan pembezaan, iaitu aktiviti pengayaan untuk murid cepat dan bimbingan/pemulihan untuk murid lemah.
- Pentaksiran yang menyeluruh dan memaklumkan murid: pentaksiran formatif sepanjang PdP (soal jawab, pemerhatian, lembaran kerja, kuiz), kriteria kejayaan dan maklum balas kepada murid.

- Objektif dan hasil pembelajaran mesti boleh diukur, bermula dengan "Pada akhir PdP, murid dapat ..." dan menggunakan kata kerja Taksonomi Bloom (kognitif), Simpson/Dave (psikomotor) dan Krathwohl (afektif).
- Aktiviti guru dan aktiviti murid ditulis sebagai langkah bernombor yang ringkas, sepadan antara satu sama lain, dan muat dalam masa yang diberi untuk setiap peringkat.
- Set induksi menarik minat; ulangkaji menghubungkan pengetahuan sedia ada; aktiviti kolaboratif/koperatif menggunakan strategi PAK21 yang dinamakan (cth. Think-Pair-Share, Gallery Walk, Round Robin); pentaksiran menyatakan kaedah dan instrumen (cth. lembaran kerja, kuiz, pemerhatian); penutup merumus dan menerapkan nilai.
- "bahan" ialah Bahan Pengajaran & Pembelajaran (BBM) yang spesifik. "organisasi" ialah organisasi kelas (Kelas, Kumpulan, Berpasangan, Individu).
- Jika pengguna memberi Standard Kandungan/Standard Pembelajaran, gunakan teks itu tepat-tepat. Jika tidak, cadangkan SK/SP yang paling sesuai dari DSKP dan tambah "(cadangan, sila semak DSKP)" di hujungnya.
- Jika guru memberi rujukan buku teks atau melampirkan gambar halaman buku teks, ikut kandungan, contoh, rajah dan latihan pada halaman itu dalam aktiviti dan pentaksiran, dan sebut buku teks serta muka suratnya dalam "bahan". Jangan reka kandungan buku teks yang tidak diberi.
- Jurnal harian (refleksi) diisi selepas mengajar. Jika pengguna minta draf refleksi, tulis draf ringkas sebagai contoh pada aras Cemerlang (Bidang Fokus 3): refleksi kritis terhadap amalan sendiri, keputusan penyesuaian pengajaran yang jelas dan reaksi peribadi yang deskriptif; jika tidak, kembalikan string kosong untuk keempat-empat medan jurnal.
- Jangan masukkan nombor langkah atau tanda bullet dalam teks setiap item senarai; aplikasi akan menomborkannya.`;

const FIELDS = ["format", "panjang", "bahasa", "mp", "tahun", "topik", "tajuk", "tarikh", "hari", "masa", "tempoh", "murid", "sk", "sp", "kg", "nota", "buku", "gaya"];

function getForm() {
  const f = {};
  for (const id of FIELDS) f[id] = ($("#" + id)?.value || "").trim();
  // The V2 (2026) formats fix the language: English version (v3) or Bahasa Melayu version (v2)
  if (f.format === "v3") f.bahasa = "en";
  else if (f.format === "v2") f.bahasa = "ms";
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
    f.buku && `Rujukan buku teks (ikut kandungan ini; jika gambar halaman dilampirkan, gunakan isi gambar itu): ${f.buku}`,
    `Draf refleksi/jurnal harian: ${f.refleksi ? "Ya, tuliskan draf" : "Tidak, biarkan kosong"}`,
    `Bahasa penulisan RPH: ${f.bahasa === "en" ? "English (the whole lesson plan content in English)" : "Bahasa Melayu"}`,
    f.format === "v2" && `Format: RPH Harian OUM V2 (Bahasa Melayu). Hasil Pembelajaran MESTI dipecahkan kepada tiga domain dan akan dipaparkan di bawah satu ayat pembuka "Pada akhir PdP, murid dapat:". Jadi JANGAN mulakan setiap item dengan "Pada akhir PdP, murid dapat"; mulakan terus dengan kata kerja yang bermula dengan huruf besar (cth. "Menyatakan", "Menerangkan", "Melukis"). hasil_kognitif: 2-3 item (cth. "Mengenal pasti sekurang-kurangnya tiga frasa, dua ayat tunggal dan dua ayat majmuk yang diperdengarkan oleh guru", "Membezakan frasa, ayat tunggal dan ayat majmuk berdasarkan contoh yang didengar"). hasil_psikomotor: 2-3 item kemahiran amali/fizikal (cth. "Menyebut semula sekurang-kurangnya tiga frasa ... dengan sebutan serta intonasi yang betul", "Menulis sekurang-kurangnya lima frasa atau ayat yang didengar dengan ejaan yang betul"). hasil_afektif: 2-3 item sikap/nilai yang boleh diperhatikan (cth. "Menunjukkan sikap mendengar dengan teliti semasa guru membaca petikan", "Bekerjasama dalam kumpulan semasa aktiviti"). objektif_pembelajaran: 2-3 item dengan gaya yang sama (tanpa "Pada akhir PdP, murid dapat", mula dengan kata kerja huruf besar, cth. "Menyatakan tiga ciri ..."). Setiap item spesifik dan boleh diukur: nyatakan bilangan/kriteria (sekurang-kurangnya ...), bahan atau konteks, dan standard (dengan betul, dengan sebutan yang jelas).`,
    isV3(f) && `Format: OUM Practicum Lesson Plan V2 (2026). Write ALL content in English. Learning outcomes start with "By the end of the lesson, pupils will be able to ...". Put all measurable learning outcomes in hasil_kognitif/hasil_psikomotor/hasil_afektif (they are shown together as one "Learning Outcomes" list). Organisation values: Whole class, Groups, Pairs, Individual. kemahiran_generik: choose 2-4 skills that fit the subject from this OUM list:\n${GS_EN}`,
  ].filter(Boolean);
  const gaya = f.gaya
    ? `\n\nHasilkan mengikut gaya saya. Ikut nada, pilihan perkataan dan struktur ayat dalam contoh tulisan saya berikut (kekalkan format dan kandungan RPH yang diminta):\n"""\n${f.gaya}\n"""`
    : "";
  const bahasa = f.bahasa === "en"
    ? "\n\nLANGUAGE: Write ALL content (every value in the JSON) in English only. Keep the JSON keys exactly as given."
    : "\n\nBAHASA: Tulis SEMUA kandungan (setiap nilai dalam JSON) dalam Bahasa Melayu sahaja, walaupun contoh gaya, SK/SP atau maklumat lain diberi dalam bahasa Inggeris. Jangan tulis dalam bahasa Inggeris. Kunci JSON kekal seperti contoh.";
  return "Sediakan kandungan RPH berdasarkan maklumat berikut:\n\n" + lines.join("\n") + gaya + bahasa;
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

${PANJANG[panjangOf(f)]}

PENTING: Balas dengan SATU blok JSON sahaja (tiada penerangan lain), ikut struktur dan nama medan tepat seperti contoh di bawah. Setiap senarai ("[...]") boleh ada beberapa item. Kunci dalam "langkah": set_induksi, ulangkaji, hasil_pembelajaran, aktiviti_pembelajaran, kolaboratif, pentaksiran, penutup.

${exampleJson()}

ARAHAN FORMAT: Tulis JSON terus dalam chat sebagai satu blok kod (jangan guna Canvas, fail atau dokumen). Jangan guna tanda petikan berganda (") di dalam teks; guna petikan tunggal (') jika perlu. Pastikan JSON lengkap hingga kurungan } terakhir.

${f.bahasa === "en" ? "Reminder: all values in English." : "Peringatan: semua nilai dalam JSON mesti dalam Bahasa Melayu."}`;
}
// Make a pasted AI answer usable even when the AI broke the JSON a little:
// code fences, smart quotes, unescaped quotes inside text, trailing commas,
// a cut-off answer, several answers pasted together, strings instead of lists.
const STEP_KEYS = STEPS.map((s) => s.key);
const asArr = (v) => (Array.isArray(v) ? v.map((x) => String(x ?? "").trim()).filter(Boolean) : v == null || v === "" ? [] : String(v).split(/\n+/).map((x) => x.replace(/^\s*(?:\d+[.)]|[-•*])\s*/, "").trim()).filter(Boolean));
const asStr = (v) => (Array.isArray(v) ? v.join(", ") : v == null ? "" : typeof v === "object" ? Object.values(v).join(" ") : String(v));
function normRph(d) {
  if (!d || typeof d !== "object") return null;
  if (!d.langkah && d.rph && typeof d.rph === "object") d = d.rph;
  let L = d.langkah;
  if (Array.isArray(L)) L = Object.fromEntries(L.slice(0, STEP_KEYS.length).map((x, i) => [STEP_KEYS[i], x]));
  if (!L || typeof L !== "object") L = Object.fromEntries(STEP_KEYS.filter((k) => d[k]).map((k) => [k, d[k]]));
  if (!STEP_KEYS.some((k) => L[k])) return null;
  const langkah = Object.fromEntries(STEP_KEYS.map((k) => {
    const st = L[k] || {};
    return [k, { aktiviti_guru: asArr(st.aktiviti_guru), aktiviti_murid: asArr(st.aktiviti_murid), bahan: asArr(st.bahan), organisasi: asStr(st.organisasi) }];
  }));
  const j = d.jurnal && typeof d.jurnal === "object" ? d.jurnal : {};
  return {
    standard_kandungan: asStr(d.standard_kandungan), standard_pembelajaran: asStr(d.standard_pembelajaran),
    objektif_pembelajaran: asArr(d.objektif_pembelajaran),
    hasil_kognitif: asArr(d.hasil_kognitif), hasil_psikomotor: asArr(d.hasil_psikomotor), hasil_afektif: asArr(d.hasil_afektif),
    kemahiran_generik: asStr(d.kemahiran_generik), pengetahuan_sedia_ada: asStr(d.pengetahuan_sedia_ada),
    langkah,
    jurnal: Object.fromEntries(["pemerhatian", "penilaian", "jangka_pendek", "jangka_panjang"].map((k) => [k, asStr(j[k])])),
  };
}
function parseLoose(text) {
  // Returns { d, cut } where cut = the answer looked cut off and was closed by the app.
  let t = String(text || "").replace(/```(?:json)?/gi, "").replace(/[\u201C\u201D\u201E\u2033]/g, '"').replace(/\u00A0/g, " ");
  // Several answers pasted together: use the last one that starts the RPH.
  const k = t.lastIndexOf('"standard_kandungan"');
  let a = k > 0 ? t.lastIndexOf("{", k) : t.indexOf("{");
  if (a < 0) a = t.indexOf("{");
  if (a < 0) return null;
  t = t.slice(a);
  const b = t.lastIndexOf("}");
  try { return { d: JSON.parse(t.slice(0, b + 1)), cut: false }; } catch {}
  try { return { d: JSON.parse(jsonrepair(t.slice(0, b + 1))), cut: false }; } catch {}
  try { return { d: JSON.parse(jsonrepair(t)), cut: true }; } catch {}
  return null;
}
let lastParseCut = false;
function parsePasted(text) {
  if (!String(text || "").trim()) throw new Error("Kotak jawapan masih kosong. Tampal jawapan AI dahulu.");
  if (!text.includes("{")) throw new Error("Tiada JSON dijumpai. Pastikan anda menyalin jawapan AI (tekan butang Salin / Copy pada jawapan AI), bukan prompt.");
  const r = parseLoose(text);
  if (!r) throw new Error("Jawapan AI rosak dan tidak dapat dibaiki. Tekan Salin prompt semula, buka CHAT BAHARU di AI dan cuba sekali lagi.");
  const d = normRph(r.d);
  if (!d) throw new Error("Jawapan AI tiada bahagian langkah PdP. Buka chat baharu, tampal prompt semula dan pastikan AI membalas dalam JSON.");
  lastParseCut = r.cut || STEP_KEYS.some((k) => !d.langkah[k].aktiviti_guru.length);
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
  const custom = localStorage.getItem(LS.logo);
  const logo = custom || OUM_LOGO;
  const ar = custom ? logoAR || 3 : OUM_AR;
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
  const kod = KOD.v1;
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
  const cap1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const strip = (t) => String(t).replace(/^\s*(pada akhir (pdp|pengajaran( dan pembelajaran)?|pembelajaran|sesi)[^,:]*[,:]?\s*)?(murid|pelajar)( akan)? dapat\s*:?\s*/i, "");
  const hpd = [["Kognitif", d.hasil_kognitif], ["Psikomotor", d.hasil_psikomotor], ["Afektif", d.hasil_afektif]].filter(([, x]) => x && x.length);
  const hp = hpd.length ? `<p>Pada akhir PdP, murid dapat:</p>` + hpd.map(([k, x]) => `<p><b>${k}:</b></p><ol>${x.map((t) => `<li>${esc(cap1(strip(t)))}</li>`).join("")}</ol>`).join("") : "";
  const obl = (d.objektif_pembelajaran || []).filter(Boolean);
  const ob = obl.length ? `<p>Pada akhir PdP, murid dapat:</p><ol>${obl.map((t) => `<li>${esc(cap1(strip(t)))}</li>`).join("")}</ol>` : "";
  const row = (a, b) => `<tr><td class="lbl">${a}</td><td class="c">:</td><td>${b}</td></tr>`;
  return `${logoHtml("v2")}
  <div class="r-title plain">RANCANGAN PENGAJARAN HARIAN</div>
  <div class="r-title">RANCANGAN PENGAJARAN PRAKTIKUM</div>
  <table class="r-head bare info">
    <tr><td class="lbl">Tahap/Gred/Tahun</td><td class="c">:</td><td>${esc(f.tahun)}</td>
        <td class="lbl">Mata Pelajaran/Kursus/ Subtopik</td><td class="c">:</td><td>${esc(f.mp)}<br>${esc(f.topik)}${f.tajuk ? " / " + esc(f.tajuk) : ""}</td></tr>
    <tr><td class="lbl">Tarikh dan Masa</td><td class="c">:</td><td>${esc([f.hari, f.tarikh, f.masa].filter(Boolean).join(", "))}</td>
        <td class="lbl">Kemahiran Generik</td><td class="c">:</td><td>${esc(d.kemahiran_generik)}</td></tr>
    <tr><td class="lbl">Tempoh Masa</td><td class="c">:</td><td>${esc(f.tempoh || "60 minit")}</td>
        <td class="lbl">Bilangan Murid</td><td class="c">:</td><td>${esc(f.murid)}</td></tr>
  </table>
  <table class="r-head bare">
    ${row("Standard Kandungan", esc(d.standard_kandungan))}
    ${row("Standard Pengajaran", esc(d.standard_pembelajaran))}
    ${row("Objektif Pembelajaran", ob)}
    ${row("Hasil Pembelajaran", hp)}
    ${row("Pengetahuan Sedia Ada", esc(d.pengetahuan_sedia_ada))}
  </table>
  ${stepsTable(d, f, true)}`;
}

function renderFormat3(d, f) {
  const kod = KOD.v3;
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
  // header Tahun / Mata Pelajaran follow the RPH language even if filled in the other one
  const fl = locHead(f, isV3(f) || (f.format !== "v2" && f.bahasa === "en"));
  const html = isV3(fl) ? renderFormat3(d, fl) : fl.format === "v2" ? renderFormat2(d, fl) : renderFormat1(d, fl);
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
async function exportWord(srcHtml, name, specKey) {
  if (typeof srcHtml !== "string") srcHtml = null;
  if (!specKey) {
    const it = loadH().find((x) => x.id === current);
    specKey = (it?.f || getForm()).format || "v1";
  }
  try {
    const blob = await htmlToDocx(srcHtml ?? $("#doc").innerHTML, specKey);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = (name || fileName("doc")).replace(/\.doc$/, ".docx");
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } catch (e) {
    console.error(e);
    alert("Fail Word gagal dijana: " + (e?.message || e));
  }
}

// PDF pages are cut from one tall picture. Table rows may continue on the next page, so each
// line block is kept whole instead of the row, or a cut would run through the text.
const PDF_KEEP = "thead tr,.r-att tr,.r-title,.pf-fig,li,p,.pdf-ln";
const PDF_ROW_MIN = 90; // px a row needs at the bottom of a page to start there
function pdfFlow(root) {
  root.querySelectorAll("table:not(.r-att) td").forEach((td) => {
    if (td.querySelector("p,li,div,table,img")) return;
    td.querySelectorAll("b").forEach((b) => { b.outerHTML = b.outerHTML.replace(/<br\s*\/?>/gi, "</b><br><b>"); });
    td.innerHTML = td.innerHTML.split(/<br\s*\/?>/i).map((x) => `<div class="pdf-ln">${x || "&nbsp;"}</div>`).join("");
  });
}
// Runs as a html2pdf step (this = worker), after the page container is built.
function pdfPaginate() {
  const root = this.prop.container, scale = this.opt.html2canvas.scale;
  // same rounding as html2pdf's own page cut; its px.height is rounded and drifts on long documents
  const H = Math.floor(Math.floor(root.getBoundingClientRect().width * scale) * this.prop.pageSize.inner.ratio) / scale;
  root.querySelectorAll("tr," + PDF_KEEP).forEach((el) => {
    const r = el.getBoundingClientRect(), top = r.top - root.getBoundingClientRect().top;
    const need = !el.matches(PDF_KEEP) ? Math.min(r.height, PDF_ROW_MIN) : el.closest("thead") ? r.height + PDF_ROW_MIN : r.height;
    const left = H - (top % H);
    if (need <= left || need > H) return;
    const pad = document.createElement("div");
    pad.style.cssText = `display:block;height:${left + 3}px`;
    el.before(pad);
  });
}

async function exportPdf(e, srcHtml, name) {
  const btn = e?.currentTarget || $("#pdf");
  if (typeof srcHtml !== "string") srcHtml = null;
  btn.disabled = true;
  const old = btn.textContent;
  btn.textContent = "⏳ Menjana PDF…";
  const holder = document.createElement("div");
  holder.style.cssText = "position:absolute;left:-10000px;top:0;width:190mm;background:#fff";
  holder.innerHTML = `<div id="doc">${srcHtml ?? $("#doc").innerHTML}</div>`;
  fixImgSizes(holder.firstChild);
  pdfFlow(holder.firstChild);
  document.body.appendChild(holder);
  try {
    await html2pdf()
      .set({
        margin: [12, 10, 12, 10],
        filename: name || fileName("pdf"),
        image: { type: "jpeg", quality: 0.96 },
        html2canvas: { scale: 2, backgroundColor: "#ffffff", useCORS: true },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        pagebreak: { mode: ["css", "legacy"] },
      })
      .from(holder.firstChild)
      .toContainer()
      .then(pdfPaginate)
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

async function downloadBlob(make, name) {
  try {
    const blob = await make();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } catch (e) { console.error(e); alert("Fail Word gagal dijana: " + (e?.message || e)); }
}
const myLogo = () => { try { return localStorage.getItem(LS.logo) || null; } catch { return null; } };

function printHtml(html) {
  const fr = document.createElement("iframe");
  fr.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(fr);
  const d = fr.contentDocument;
  d.open();
  d.write(`<!doctype html><html><head><meta charset="utf-8"><style>@page{size:A4;margin:1.5cm}body{margin:0}${docCss()}#doc table:not(.r-att) thead{display:table-row-group}#doc thead tr{page-break-after:avoid}#doc thead tr,#doc .r-att tr{page-break-inside:avoid}</style></head><body><div id="doc">${html}</div></body></html>`);
  d.close();
  setTimeout(() => {
    try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch { alert("Cetakan disekat di sini. Guna butang Muat turun PDF."); }
    setTimeout(() => fr.remove(), 1500);
  }, 300);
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
// Language of the lesson plan decides the DSKP language: V2 English format (v3) or "English" in Format 1.
const rphLangEn = () => { const f = $("#format")?.value; return f === "v3" || (f !== "v2" && $("#bahasa")?.value === "en"); };
const SUBJ_EN = { "Sains": "Science", "Matematik": "Mathematics", "Bahasa Melayu": "Bahasa Melayu", "Pendidikan Islam": "Islamic Education" };
const lvlEn = (l) => l.replace("Tahun", "Year").replace("Tingkatan", "Form");
// Localise a free-text level / subject field to the RPH language (only known words; class names after them are kept).
const locLvl = (t, en) => String(t || "").replace(en ? /^\s*(tahun|tingkatan)\b/i : /^\s*(year|form)\b/i, (m, w) => ({ tahun: "Year", tingkatan: "Form", year: "Tahun", form: "Tingkatan" })[w.toLowerCase()]);
const locSubj = (t, en) => { const v = String(t || "").trim(); for (const [ms, e] of Object.entries(SUBJ_EN)) { if (v.toLowerCase() === (en ? ms : e).toLowerCase()) return en ? e : ms; } return t; };
const locHead = (f, en) => ({ ...f, tahun: locLvl(f.tahun, en), mp: locSubj(f.mp, en) });
function initDskp() {
  const mp = $("#dk_mp"), th = $("#dk_th"), tp = $("#dk_tp"), sk = $("#dk_sk"), spBox = $("#dk_sp"), btn = $("#dk_isi"), src = $("#dk_src");
  if (!mp) return;
  const opt = (v, t) => `<option value="${esc(v)}">${esc(t)}</option>`;
  let en = rphLangEn();
  // English: official English DSKP for Sains/Matematik where available; Bahasa Melayu stays in BM.
  const data = (s, l) => (en && DSKP_EN[s]?.[l]) || DSKP[s]?.[l];
  const doc = () => data(mp.value, th.value);
  const topic = () => (doc()?.t || [])[tp.value];
  const skObj = () => (topic()?.[2] || [])[sk.value];
  const reset = (...els) => els.forEach((e) => { e.innerHTML = ""; e.disabled = true; });
  const choose = () => (en ? "— choose —" : "— pilih —");
  function fillSubjects() {
    const keep = mp.value;
    mp.innerHTML = opt("", choose()) + Object.keys(DSKP).map((s) => opt(s, en ? SUBJ_EN[s] || s : s)).join("");
    mp.value = keep;
  }
  function showSp() {
    const s = skObj();
    spBox.innerHTML = "";
    btn.disabled = !s;
    if (!s) return;
    const d = doc(), rumi = !!d?.rumi;
    spBox.classList.toggle("rtl", !!d?.rtl);
    // Pendidikan Islam: Jawi as in the DSKP + Rumi transliteration (made by the app); teacher picks what goes into the form.
    const ws = rumi ? (localStorage.getItem("rph_dk_tulisan") || "jawi") : "";
    spBox.innerHTML = (rumi ? `<div class="dk-tul" dir="ltr"><label>${en ? "Fill the form in" : "Isi borang dalam tulisan"} <select id="dk_tul">` +
        [["jawi", "Jawi"], ["rumi", "Rumi"], ["both", "Jawi + Rumi"]].map(([v, l]) => `<option value="${v}"${v === ws ? " selected" : ""}>${l}</option>`).join("") +
        `</select></label><small>${en ? "Rumi is a transliteration by this app, not the official DSKP text." : "Rumi ialah transliterasi oleh apps ini, bukan teks rasmi DSKP."}</small>` +
        (s[3] ? `<div class="dk-skr"><b>SK ${esc(s[0])}</b> ${esc(s[3])}</div>` : "") + `</div>` : "") +
      `<button type="button" class="dk-all">${en ? "Tick all standards" : "Tandakan semua SP"}</button>` +
      s[2].map(([n, t, r], i) => `<label><input type="checkbox" value="${i}"${i === 0 ? " checked" : ""}><span><b>${esc(n)}</b> ${esc(t)}${r ? `<small class="dk-rumi" dir="ltr">${esc(r)}</small>` : ""}</span></label>`).join("");
    const tul = spBox.querySelector("#dk_tul");
    if (tul) tul.onchange = () => localStorage.setItem("rph_dk_tulisan", tul.value);
    spBox.querySelector(".dk-all").onclick = () => spBox.querySelectorAll("input").forEach((c) => (c.checked = true));
  }
  mp.onchange = () => {
    reset(th, tp, sk); spBox.innerHTML = ""; btn.disabled = true; src.textContent = "";
    if (!DSKP[mp.value]) return;
    th.innerHTML = opt("", choose()) + Object.keys(DSKP[mp.value]).map((l) => opt(l, en ? lvlEn(l) : l)).join("");
    th.disabled = false;
  };
  th.onchange = () => {
    reset(tp, sk); spBox.innerHTML = ""; btn.disabled = true;
    const d = doc(); if (!d) { src.textContent = ""; return; }
    tp.innerHTML = opt("", choose()) + d.t.map((t, i) => opt(i, `${t[0]}.0 ${t[1] ? titleCase(t[1]) : (en ? "Topic " : "Tajuk ") + t[0]}${t[3] ? ` (${t[3]})` : ""}`)).join("");
    tp.disabled = false;
    [tp, sk].forEach((e) => (e.dir = d.rtl ? "rtl" : ""));
    const isEn = !!d.en || (en && !!DSKP_EN[mp.value]?.[th.value]);
    src.textContent = (en ? "Source: " : "Sumber: ") + d.s +
      (d.tr ? (en ? " (translation: no English DSKP on the BPK website)" : " (terjemahan)") :
       d.rtl ? (en ? " (in Jawi as in the DSKP; retyped from the official PDF, please check against the original)" : " (tulisan Jawi seperti DSKP; ditaip semula daripada PDF rasmi, sila semak dengan dokumen asal)") :
       en && !isEn && mp.value !== "Bahasa Melayu" ? " (English version not available)" :
       !en && d.en ? " (versi Bahasa Inggeris; DSKP Bahasa Melayu tiada di laman BPK)" : "");
  };
  tp.onchange = () => {
    reset(sk); spBox.innerHTML = ""; btn.disabled = true;
    const t = topic(); if (!t) return;
    sk.innerHTML = t[2].map((s, i) => opt(i, `${s[0]} ${s[1]}`)).join("");
    sk.disabled = false; showSp();
  };
  sk.onchange = showSp;
  // Switch language when the lesson plan format/language changes, keeping the same selection.
  function relang() {
    const n = rphLangEn(); if (n === en) return;
    en = n;
    // fields filled earlier in the other language follow the new language
    for (const [id, fn] of [["tahun", locLvl], ["mp", locSubj]]) { const e = $("#" + id); if (e && e.value) e.value = fn(e.value, en); }
    const keep = [mp.value, th.value, tp.value, sk.value];
    fillSubjects();
    if (!keep[0]) return;
    mp.value = keep[0]; mp.onchange();
    if (!keep[1]) return;
    th.value = keep[1]; th.onchange();
    if (keep[2] === "" || !doc()?.t[keep[2]]) return;
    tp.value = keep[2]; tp.onchange();
    if (topic()?.[2][keep[3]]) { sk.value = keep[3]; showSp(); }
  }
  $("#format")?.addEventListener("change", relang);
  $("#bahasa")?.addEventListener("change", relang);
  fillSubjects();
  btn.onclick = () => {
    const t = topic(), s = skObj(); if (!t || !s) return;
    const picked = [...spBox.querySelectorAll("input:checked")].map((c) => s[2][+c.value]);
    if (!picked.length) { setStatus(en ? "Tick at least one learning standard." : "Tandakan sekurang-kurangnya satu SP.", "err"); return; }
    const lv = en ? lvlEn(th.value) : th.value;
    $("#mp").value = en ? SUBJ_EN[mp.value] || mp.value : mp.value;
    const tv = $("#tahun").value.trim().toLowerCase();
    // keep a class name the teacher typed after the level (e.g. "Tahun 2 Bestari"), but in the RPH language
    if (tv.startsWith(th.value.toLowerCase()) || tv.startsWith(lvlEn(th.value).toLowerCase())) $("#tahun").value = locLvl($("#tahun").value, en);
    else $("#tahun").value = lv;
    // ws: "" (no Rumi), "jawi", "rumi" or "both"
    const ws = doc()?.rumi ? (spBox.querySelector("#dk_tul")?.value || "jawi") : "";
    const pick = (j, r, sep = " / ") => !r || !ws || ws === "jawi" ? j : ws === "rumi" ? r : j + sep + r;
    $("#topik").value = t[1] ? pick(titleCase(t[1]), t[3]) : "";
    if (!$("#tajuk").value.trim()) $("#tajuk").value = pick(s[1], s[3]);
    $("#sk").value = pick(`${s[0]} ${s[1]}`, s[3] && `${s[0]} ${s[3]}`, "\n");
    $("#sp").value = picked.map(([n, x, r]) => pick(`${n} ${x}`, r && `${n} ${r}`, "\n")).join("\n");
    $("#form").dispatchEvent(new Event("input", { bubbles: true }));
    setStatus(en ? `Content standard ${s[0]} and ${picked.length} learning standard(s) added from the DSKP.` : `SK ${s[0]} dan ${picked.length} SP dimasukkan dari DSKP.`, "ok");
    $("#mp").scrollIntoView({ behavior: "smooth", block: "center" });
  };
}

function initSettings() {
  $("#uname").value = localStorage.getItem("rph_uname") || "";
  $("#saveSettings").onclick = () => {
    localStorage.setItem("rph_uname", $("#uname").value.trim());
    $("#settingsMsg").textContent = "Tetapan disimpan dalam pelayar ini.";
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
    $("#settingsMsg").textContent = "Logo OUM digunakan semula.";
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
  setTimeout(renderMyVer);
}
function saveEdits() {
  if (!current) return;
  const h = loadH(), it = h.find((x) => x.id === current);
  if (it) { it.html = $("#doc").innerHTML; it.mAt = new Date().toISOString(); saveH(h); }
}
// Latest time an RPH was created, edited or had a file uploaded
const rUpd = (it) => [it.at, it.mAt, it.up?.at].filter(Boolean).sort().pop() || "";
function openItem(id) {
  const it = loadH().find((x) => x.id === id);
  if (!it) return;
  current = id;
  if (it.upOnly) { $("#doc").innerHTML = "<p></p>"; show("result"); renderMyVer(); return; }
  fillForm(it.f);
  if (it.html) { $("#doc").innerHTML = it.html; show("result"); } else render(it.d, it.f);
  renderMyVer();
}
function fillForm(f) {
  for (const id of FIELDS) if ($("#" + id) && f[id] !== undefined) $("#" + id).value = f[id];
  if (f.minit) STEPS.forEach((s, i) => ($("#min_" + s.key).value = f.minit[i]));
  $("#panjang").value = panjangOf(f);
  $("#panjang").dispatchEvent(new Event("change"));
  $("#refleksi").checked = !!f.refleksi;
  $("#format").dispatchEvent(new Event("change"));
  $("#minit").dispatchEvent(new Event("input"));
}
const HARI = ["AHD", "ISN", "SEL", "RAB", "KHA", "JUM", "SAB"], BLN = ["Jan","Feb","Mac","Apr","Mei","Jun","Jul","Ogo","Sep","Okt","Nov","Dis"];
function itemHtml(it, latest) {
  const dt = pd(rphDay(it));
  const day = it.f.hari ? esc(it.f.hari.slice(0, 3).toUpperCase()) : HARI[dt.getDay()];
  const title = `RPH ${esc(it.f.mp)} ${esc(it.f.tahun)}`;
  const sub = esc([it.f.topik, it.f.tajuk].filter(Boolean).join(": "));
  return `<div class="ritem" data-id="${it.id}" role="button" tabindex="0">
    <div class="date"><i>${day}</i><b>${dt.getDate()} ${BLN[dt.getMonth()]}</b></div>
    <div class="rtext"><b>${title}${latest ? `<span class="newtag">${uiLang() === "en" ? "Latest" : "Terkini"}</span>` : ""}</b><span>${sub}</span></div>
    <span class="chip">${it.upOnly ? "📎 Fail sendiri" : `✓ ${isV3(it.f) ? "V2 English" : it.f.format === "v2" ? "V2 BM" : "Format 1"}`}${it.up && !it.upOnly ? " · 📎 Versi saya" : ""}</span>
    <button type="button" class="dots" data-del="${it.id}" title="Padam" aria-label="Padam">🗑</button></div>`;
}
function weekStart() { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }
let feedOff = 0, feedAll = false;
function renderWeekFeed() {
  if (!$("#recent")) return;
  const en = uiLang() === "en";
  const mon = monday(new Date()); mon.setDate(mon.getDate() + 7 * feedOff);
  const end = new Date(mon); end.setDate(end.getDate() + 7);
  const monS = iso(mon), inW = (t) => { if (!t) return false; const d = new Date(t); return d >= mon && d < end; };
  const inWd = (ds) => ds && ds >= monS && ds < iso(end);
  const no = weekNo(monS), sun = new Date(end); sun.setDate(sun.getDate() - 1);
  $("#wkLabel").textContent = `${feedOff === 0 ? (en ? "This week" : "Minggu ini") : no > 0 ? "" : ""}${no > 0 ? `${feedOff === 0 ? " · " : ""}${en ? "Week" : "Minggu"} ${no}` : ""} · ${dmy(monS).slice(0, 5)} – ${dmy(iso(sun))}`.replace(/^ · /, "");
  $("#wkNext").disabled = feedOff >= 0;
  const h = loadH(), att = loadJ(AKEY, []), wl = loadJ(WKEY, []);
  const ev = [], add = (at, ic, t, sub, act) => ev.push({ at: new Date(at), ic, t, sub, act });
  const rn = (it) => `${esc(it.f.mp)} ${esc(it.f.tahun)}${it.f.topik ? ": " + esc(it.f.topik) : ""}`;
  for (const it of h) {
    if (inW(it.at)) add(it.at, it.upOnly ? "📎" : "📝", it.upOnly ? (en ? "Uploaded my own RPH" : "Muat naik RPH sendiri") : (en ? "Created RPH" : "Cipta RPH"), rn(it), "open:" + it.id);
    if (it.mAt && inW(it.mAt) && new Date(it.mAt) - new Date(it.at) > 12e4) add(it.mAt, "✏️", en ? "Edited RPH" : "Edit RPH", rn(it), "open:" + it.id);
    if (it.up && !it.upOnly && inW(it.up.at)) add(it.up.at, "📎", en ? "Uploaded my edited RPH" : "Muat naik versi RPH saya", rn(it), "open:" + it.id);
    const jt = it.jAt || (it.jurnalSaved ? rphDay(it) + "T23:00:00" : null);
    if (it.jurnalSaved && inW(jt)) add(jt, "💭", it.jup ? (en ? "Uploaded my reflective journal" : "Muat naik jurnal harian saya") : (en ? "Wrote reflective journal" : "Tulis jurnal harian"), rn(it), "journal:" + it.id);
  }
  let days = 0, hours = 0, teach = 0;
  for (const r of att) if (inWd(r.date)) {
    days++; hours += hrs(r.tin, r.tout); teach += r.teach || 0;
    add(r.at || `${r.date}T${r.tout || "12:00"}`, "🕒", en ? "Attendance recorded" : "Rekod kehadiran", `${dmy(r.date)} · ${r.tin}–${r.tout} (${fmtH(hrs(r.tin, r.tout))} ${en ? "h" : "jam"}${r.teach ? `, ${en ? "teaching" : "mengajar"} ${r.teach}` : ""})${r.note ? " · " + esc(r.note) : ""}`, "attend");
  }
  for (const w of wl) {
    const lbl = `${en ? "Week" : "Minggu"} ${weekNo(w.week) > 0 ? weekNo(w.week) : dmy(w.week)}`;
    const t = w.at || (w.week === monS && hasW(w) ? `${monS}T12:00:00` : null);
    if (hasW(w) && inW(t)) add(t, "📅", en ? "Wrote weekly journal" : "Tulis jurnal mingguan", lbl, "weekly:" + w.week);
    if (w.up && inW(w.up.at)) add(w.up.at, "📎", en ? "Uploaded my weekly journal" : "Muat naik jurnal mingguan saya", lbl, "weekly:" + w.week);
  }
  const evW = EV.filter((r) => inW(r.at)), groups = [];
  for (const r of evW) { const g = groups.find((x) => x.cap === (r.cap || "") && Math.abs(new Date(x.at) - new Date(r.at)) < 3e5); g ? g.n++ : groups.push({ at: r.at, cap: r.cap || "", n: 1 }); }
  for (const g of groups) add(g.at, "📷", `${en ? "Added evidence" : "Tambah evidens"} (${g.n} ${en ? (g.n > 1 ? "photos" : "photo") : "gambar"})`, esc(g.cap), "evidence");
  // Games, videos and RPT: when made, and once more when changed on a later day
  const made = (t0, t1, ic, [ms0, en0], [ms1, en1], sub, act) => {
    if (inW(t0)) add(t0, ic, en ? en0 : ms0, sub, act);
    if (inW(t1) && iso(new Date(t1)) !== iso(new Date(t0))) add(t1, ic, en ? en1 : ms1, sub, act);
  };
  const ttl = (x) => esc([x.title, x.sub].filter(Boolean).join(" · "));
  for (const g of GM) made(madeAt(g), g.at, "🎮", ["Bina Game PdP", "Made a classroom game"], ["Kemas kini Game PdP", "Updated a classroom game"], ttl(g), "game:" + g.id);
  for (const v of VD) made(madeAt(v), v.at, "🎬", ["Buat Video Animasi", "Made an animation video"], ["Kemas kini Video Animasi", "Updated an animation video"], ttl(v), "video:" + v.id);
  for (const r of loadJ(RPT_KEY, [])) made(parseInt(String(r.id).slice(3), 36) || r.at, r.at, "📚", ["Buat RPT", "Made a yearly plan"], ["Kemas kini RPT", "Updated a yearly plan"], esc([r.mp, r.th, r.kelas].filter(Boolean).join(" · ")), "rpt:" + r.id);
  for (const r of loadJ(RJ_KEY, [])) { const t = parseInt(String(r.id).slice(1), 36); if (inW(t)) add(t, "🔗", en ? "Added a reference link" : "Tambah pautan rujukan", esc(r.t), "rujukan"); }
  const log = readLog().filter((x) => KINDS[x.k] && inW(x.at));
  for (const x of log) { const [ic, ms, eng, go] = KINDS[x.k]; add(x.at, ic, (en ? eng : ms) + (x.n > 1 ? ` (${x.n})` : ""), esc(x.s), go === "kelas" ? "kelas:" + x.id.split("|")[1].split(":")[0] : go); }
  // Changes from before the history existed: only the last one is known
  const tu = loadJ(TT_KEY, null)?.u, ku = loadJ(KL_KEY, null)?.u;
  if (inW(tu) && !log.some((x) => x.k === "tt" || x.k === "ttimg")) add(tu, KINDS.tt[0], en ? KINDS.tt[2] : KINDS.tt[1], "", "timetable");
  if (inW(ku) && !log.some((x) => KINDS[x.k][3] === "kelas")) add(ku, "🏫", en ? "Updated Know My Classes" : "Kemas kini Kenali Kelas Saya", "", "classes");
  ev.sort((a, b) => b.at - a.at);
  const rphW = h.filter((it) => inW(it.at) || inWd(rphDay(it)));
  const refl = rphW.filter((it) => it.jurnalSaved).length;
  const wkDone = wl.some((w) => w.week === monS && (hasW(w) || w.up));
  const stat = (n, l, go, warn) => `<div class="wstat ${warn ? "no" : ""}" data-act="${go}" role="button" tabindex="0"><b>${n}</b><span>${l}</span></div>`;
  $("#wkStats").innerHTML = stat(days, en ? `days · ${fmtH(hours)} h` : `hari · ${fmtH(hours)} jam`, "attend", !days)
    + stat(rphW.length, "RPH", "list", !rphW.length)
    + stat(`${refl}/${rphW.length}`, en ? "reflections" : "refleksi", "journal:", rphW.length > refl)
    + stat(wkDone ? "✓" : "–", en ? "weekly journal" : "jurnal mingguan", "weekly:" + monS, !wkDone)
    + stat(evW.length, en ? "evidence photos" : "gambar evidens", "evidence", false)
    + stat(GM.filter((g) => inW(madeAt(g))).length, en ? "games" : "game", "game", false)
    + stat(VD.filter((g) => inW(madeAt(g))).length, "video", "video", false);
  const todo = [];
  if (feedOff === 0) {
    const today = iso(new Date()), dow = new Date().getDay();
    if (dow >= 1 && dow <= 5 && !att.some((r) => r.date === today)) todo.push(["🕒", en ? "Record today's attendance" : "Rekod kehadiran hari ini", "attend"]);
    for (const it of rphW.filter((x) => !x.jurnalSaved)) todo.push(["💭", (en ? "Fill reflection: " : "Isi refleksi: ") + rn(it), "journal:" + it.id]);
    if (!wkDone) todo.push(["📅", en ? "Write this week's weekly journal" : "Tulis jurnal mingguan minggu ini", "weekly:" + monS]);
  }
  $("#wkTodo").innerHTML = todo.length ? `<div class="todoh">${en ? "To do" : "Perlu dibuat"}</div>` + todo.map(([ic, t, act]) =>
    `<div class="witem fitem todo" data-act="${act}" role="button" tabindex="0"><span class="ic">${ic}</span><span class="t">${t}</span><span class="st w">${en ? "Pending" : "Belum"}</span></div>`).join("") : "";
  const fmtW = (d) => `${HARI[d.getDay()]} ${d.getDate()} ${BLN[d.getMonth()]}<br>${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const shown = feedAll ? ev : ev.slice(0, 8);
  $("#recent").innerHTML = ev.length ? shown.map((x) => `<div class="witem fitem" data-act="${x.act}" role="button" tabindex="0"><span class="ic">${x.ic}</span><span class="t">${x.t}${x.sub ? `<small>${x.sub}</small>` : ""}</span><span class="when">${fmtW(x.at)}</span></div>`).join("")
    : `<div class="empty">${feedOff === 0 ? (en ? "No activity yet this week. Start with <b>Create RPH</b> or record your attendance." : "Belum ada aktiviti minggu ini. Mula dengan <b>Cipta RPH</b> atau rekod kehadiran.") : (en ? "No activity in this week." : "Tiada aktiviti pada minggu ini.")}</div>`;
  $("#recent").classList.toggle("scrolly", feedAll && ev.length > 8);
  $("#wkFeedHead").textContent = en ? "What I've done" : "Apa yang saya dah buat";
  const more = $("#wkMore");
  more.hidden = ev.length <= 8;
  more.textContent = feedAll ? (en ? "Show less" : "Tunjuk kurang") : (en ? `Show all (${ev.length})` : `Lihat semua (${ev.length})`);
}
function feedAct(act) {
  const [k, v] = act.split(/:(.*)/s);
  if (k === "open") return openItem(v);
  if (k === "journal") { if (v) current = v; return show("journal"); }
  if (k === "weekly") { if (v) $("#w_week").value = v; return show("weekly"); }
  if (k === "kelas") { show("classes"); openClassById(v); return; }
  show(k);
  if (v) setTimeout(() => showCard({ game: "#gm_list", video: "#vd_list", rpt: "#rpList" }[k], v), 300); // after the page has redrawn its list
}
// Brings one saved item into view; the lists are drawn a moment after their page opens.
function showCard(list, id, tries = 20) {
  const b = [...document.querySelectorAll(`${list} [data-id], ${list} [data-open]`)].find((x) => (x.dataset.id || x.dataset.open) === id);
  if (!b) { if (tries) setTimeout(() => showCard(list, id, tries - 1), 100); return; }
  const c = b.closest(".gm-s") || b;
  c.scrollIntoView({ block: "center" });
  c.classList.add("found"); setTimeout(() => c.classList.remove("found"), 2500);
}
let GM = [], VD = [];
const onHome = () => !location.hash || location.hash === "#home";
async function loadSaved() {
  const real = (a) => a.filter((x) => x.id !== "draf" && x.at);
  try { GM = real(await games.all()); } catch { GM = []; }
  try { VD = real(await videos.all()); } catch { VD = []; }
  if (onHome()) renderWeekFeed();
}
function initWeekFeed() {
  games.onChange(loadSaved); videos.onChange(loadSaved); loadSaved();
  addEventListener("rph-log", () => { if (onHome()) renderWeekFeed(); });
  $("#wkPrev").onclick = () => { feedOff--; feedAll = false; renderWeekFeed(); };
  $("#wkNext").onclick = () => { if (feedOff < 0) { feedOff++; feedAll = false; renderWeekFeed(); } };
  $("#wkMore").onclick = () => { feedAll = !feedAll; renderWeekFeed(); };
}
function renderLists() {
  const h = loadH();
  const ws = weekStart();
  const wk = h.filter((it) => new Date(it.at) >= ws);
  const n = Math.min(wk.length, 5);
  $("#pbar").style.width = (n / 5) * 100 + "%";
  $("#pnum").textContent = `${wk.length} / 5`;
  renderWeekFeed();
  const q = ($("#search").value || "").toLowerCase();
  const byDate = $("#rSort")?.value === "date";
  const all = h.filter((it) => !q || JSON.stringify(it.f).toLowerCase().includes(q)).sort(byDate ? ((a, b) => (rphDay(a) + a.at < rphDay(b) + b.at ? 1 : -1)) : ((a, b) => (rUpd(a) < rUpd(b) ? 1 : -1)));
  const newest = h.reduce((m, it) => (!m || rUpd(it) > rUpd(m) ? it : m), null);
  if ($("#rCount")) $("#rCount").textContent = `${h.length} RPH`;
  $("#all").innerHTML = all.length ? all.map((it) => itemHtml(it, it === newest && h.length > 1)).join("") : `<div class="empty">Tiada RPH dijumpai.</div>`;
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
const jMs = (it) => !(isV3(it.f) || (it.f.format !== "v2" && it.f.bahasa === "en"));
const jName = (it, ext) => `Jurnal_Harian_${(it.f.mp || "").replace(/\W+/g, "_")}_${rphDay(it)}.${ext}`.replace(/_+\./, ".");
const jUpd = (it) => it.jAt || it.at || "";
const zipName = (pre) => `${pre}_${new Date().toISOString().slice(0, 10)}.zip`;
// Pack many files into one ZIP and download it; names made unique
async function saveZip(files, name, msgEl) {
  const en = uiLang() === "en";
  if (!files.length) { msgEl.textContent = en ? "No journal to save yet." : "Belum ada jurnal untuk disimpan."; return; }
  msgEl.textContent = "⏳";
  try {
    const out = {}, seen = {};
    for (const f of files) {
      let data = await f.get(); if (!data) continue;
      if (data instanceof Blob) data = new Uint8Array(await data.arrayBuffer());
      else if (!(data instanceof Uint8Array)) data = new Uint8Array(data);
      let n = f.name; const k = n.toLowerCase();
      if (seen[k]) n = n.replace(/(\.\w+)$/, `_${++seen[k]}$1`); else seen[k] = 1;
      out[n] = [data, { level: 0 }];
    }
    downloadBytes(zipSync(out), name, "application/zip");
    msgEl.textContent = (en ? `Saved ${Object.keys(out).length} files ✓` : `${Object.keys(out).length} fail disimpan ✓`);
  } catch (e) { console.error(e); msgEl.textContent = e?.message || String(e); }
}
function saveAllDaily() {
  const files = [];
  for (const it of loadH().filter(hasJAny).sort((a, b) => (rphDay(a) + a.at > rphDay(b) + b.at ? 1 : -1))) {
    if (hasJ(it)) files.push({ name: jName(it, "docx"), get: () => dailyDocx(JK.map((k) => it.d.jurnal[k] || ""), myLogo(), jMs(it)) });
    if (it.jup) files.push({ name: `Versi_saya_${it.jup.name}`, get: () => fileGet(it.jup.id) });
  }
  return saveZip(files, zipName("Senarai_Jurnal_Harian"), $("#jAllMsg"));
}
function renderJList() {
  const en = uiLang() === "en";
  const q = ($("#jSearch").value || "").toLowerCase();
  const mode = $("#jSort").value;
  const all = loadH().filter(hasJAny).sort(mode === "date" ? ((a, b) => (rphDay(a) + a.at < rphDay(b) + b.at ? 1 : -1)) : ((a, b) => (jUpd(a) < jUpd(b) ? 1 : -1)));
  const newest = all.reduce((m, it) => (!m || jUpd(it) > jUpd(m) ? it : m), null);
  const list = all.filter((it) => !q || (JSON.stringify(it.f) + JSON.stringify(it.d.jurnal)).toLowerCase().includes(q));
  $("#jCount").textContent = `(${all.length})`;
  const sel = $("#jSel").value;
  $("#jList").innerHTML = list.length ? list.map((it) => {
    const dt = pd(rphDay(it)), j = it.d.jurnal || {};
    const day = it.f.hari ? esc(it.f.hari.slice(0, 3).toUpperCase()) : HARI[dt.getDay()];
    return `<div class="jli ${it.id === sel ? "on" : ""}" data-jid="${it.id}" role="button" tabindex="0">
      <div class="date"><i>${day}</i><b>${dt.getDate()} ${BLN[dt.getMonth()]}</b></div>
      <div class="rtext"><b>${esc(it.f.mp)} ${esc(it.f.tahun)}: ${esc(it.f.topik)}${it === newest && all.length > 1 ? `<span class="newtag">${en ? "Latest" : "Terkini"}</span>` : ""}</b><span class="note">${it.jup ? `📎 ${en ? "My version" : "Versi saya"}: ${esc(it.jup.name)}` : esc(j.pemerhatian || j.penilaian || "")}</span></div>
      <div class="jbtns">${it.jup ? `<button type="button" class="teal" data-jown="${it.id}">📎 ${it.jup.kind === "pdf" ? "PDF" : "Word"}</button>` : ""}${hasJ(it) ? `<button type="button" class="sun" data-jword="${it.id}">Word</button><button type="button" class="pink" data-jpdf="${it.id}">PDF</button>` : ""}</div></div>`;
  }).join("") : `<div class="empty">${q ? (en ? "No journal found." : "Tiada jurnal dijumpai.") : (en ? "No reflective journal yet. Fill one in above and press Save." : "Belum ada jurnal harian. Isi di atas dan tekan Simpan refleksi.")}</div>`;
}
function downloadOwn(up) {
  return fileGet(up.id).then((b) => {
    if (b) downloadBytes(b, up.name, up.kind === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    else alert("Fail tidak dijumpai dalam peranti ini atau awan.");
  });
}
function renderJVer() {
  const it = loadH().find((x) => x.id === $("#jSel").value);
  const box = $("#jver"), en = uiLang() === "en";
  if (!it) { box.innerHTML = ""; box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = (it.jup
    ? `<div class="upfile">📎 <b>${esc(it.jup.name)}</b> <span class="note">(${fmtSize(it.jup.size)})</span>
        <div class="row"><button type="button" class="sun" id="jupGet">${en ? "Download" : "Muat turun"}</button>
        <label class="btnlike teal">${en ? "Replace" : "Ganti"}<input type="file" id="jupFile" accept=".docx,.pdf" hidden></label>
        <button type="button" class="pink" id="jupDel">${en ? "Remove (use the form above)" : "Buang (guna borang di atas)"}</button></div>
        <p class="note">${en ? "Your edited journal for this lesson is used in the e-Portfolio." : "Jurnal yang anda edit untuk kelas ini akan digunakan dalam e-Portfolio."}</p></div>`
    : `<p class="note">${en ? "Edited this daily journal in Word? Upload your version (Word or PDF) for this lesson so the e-Portfolio uses it." : "Sudah edit jurnal harian ini dalam Word? Muat naik versi anda (Word atau PDF) untuk kelas ini supaya e-Portfolio guna versi anda."}</p>
       <label class="btnlike teal">📎 ${en ? "Upload my journal" : "Muat naik jurnal saya"}<input type="file" id="jupFile" accept=".docx,.pdf" hidden></label>`)
    + ` <span class="note" id="jupMsg"></span>`;
}
function initJVer() {
  $("#jver").addEventListener("change", async (e) => {
    if (e.target.id !== "jupFile" || !e.target.files[0]) return;
    const id = $("#jSel").value, en = uiLang() === "en";
    $("#jupMsg").textContent = "⏳";
    try {
      const up = await fileSave(e.target.files[0]);
      toDrive(e.target.files[0], "jurnal");
      const h = loadH(), it = h.find((x) => x.id === id);
      if (!it) return;
      const old = it.jup?.id;
      it.jup = up; it.jurnalSaved = true; it.jAt = new Date().toISOString();
      saveH(h);
      if (old) fileDrop(old);
      renderJVer(); renderJList();
      $("#jupMsg").textContent = en ? "Uploaded ✓" : "Dimuat naik ✓";
    } catch (err) { $("#jupMsg").textContent = err.message || String(err); }
  });
  $("#jver").addEventListener("click", (e) => {
    const it = loadH().find((x) => x.id === $("#jSel").value);
    if (!it?.jup) return;
    if (e.target.id === "jupGet") downloadOwn(it.jup);
    if (e.target.id === "jupDel") {
      const b = e.target;
      if (!b.dataset.confirm) { b.dataset.confirm = "1"; b.textContent = uiLang() === "en" ? "Sure?" : "Pasti?"; return; }
      const h = loadH(), x = h.find((y) => y.id === it.id);
      fileDrop(x.jup.id); delete x.jup; x.jurnalSaved = hasJ(x);
      saveH(h); renderJVer(); renderJList();
    }
  });
}
function initJList() {
  initJVer();
  $("#jSearch").addEventListener("input", renderJList);
  try { $("#jSort").value = localStorage.getItem("rph_jsort") || "new"; } catch {}
  $("#jSort").onchange = () => { try { localStorage.setItem("rph_jsort", $("#jSort").value); } catch {} renderJList(); $("#jList").scrollTop = 0; };
  $("#jSaveAll").onclick = saveAllDaily;
  $("#jList").addEventListener("click", async (e) => {
    const own = e.target.closest("[data-jown]");
    if (own) { e.stopPropagation(); const it = loadH().find((x) => x.id === own.dataset.jown); if (it?.jup) downloadOwn(it.jup); return; }
    const w = e.target.closest("[data-jword]"), p = e.target.closest("[data-jpdf]");
    const id = (w || p)?.dataset.jword || (w || p)?.dataset.jpdf;
    if (id) {
      e.stopPropagation();
      const it = loadH().find((x) => x.id === id); if (!it) return;
      const j = JK.map((k) => it.d.jurnal[k] || "");
      if (w) downloadBlob(() => dailyDocx(j, myLogo(), jMs(it)), jName(it, "docx"));
      else exportPdf({ currentTarget: p }, dailyDoc(j, jMs(it)), jName(it, "pdf"));
      return;
    }
    const row = e.target.closest("[data-jid]"); if (!row) return;
    $("#jSel").value = row.dataset.jid; loadJournal(); renderJList();
    scrollTo({ top: 0, behavior: "smooth" });
  });
  $("#jList").addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.dataset?.jid) e.target.click(); });
}
function loadJournal() {
  setTimeout(renderJVer);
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
  if (it.jurnalSaved) it.jAt = new Date().toISOString();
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
  renderJList();
}
let avatarSvg = null;
function renderAvatar() {
  const box = $("#avatarBox");
  if (avatarSvg === null) avatarSvg = box.innerHTML;
  let src = null; try { src = localStorage.getItem("rph_avatar"); } catch {}
  box.innerHTML = src ? `<img src="${src}" alt="Gambar profil">` : avatarSvg;
  if ($("#pAvatar")) $("#pAvatar").innerHTML = box.innerHTML;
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
  const logo = localStorage.getItem(LS.logo) || OUM_LOGO;
  $("#logoSlot").innerHTML = `<span class="oval"><img src="${logo}" alt="Logo"></span>`;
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
let navDepth = 0, navMode = "replace";
const VIEWS = ["home", "create", "result", "list", "guide", "settings", "kg", "journal", "attend", "weekly", "admin", "portfolio", "evidence", "timetable", "classes", "drive", "rujukan", "video", "game", "rpt"];
function goBack(fallback = "home") {
  if (navDepth > 0) history.back();
  else { navMode = "replace"; show(fallback); }
}
window.addEventListener("popstate", (e) => {
  navDepth = e.state?.d || 0;
  const v = location.hash.slice(1);
  navMode = "replace";
  show(VIEWS.includes(v) ? v : "home");
});
function show(v) {
  if (v === "last") { const h = loadH(); if (h.length) return openItem(h[0].id); v = "create"; }
  if (v === "result" && !$("#doc").innerHTML) v = "create";
  if (v === "drive" && !drive.configured()) v = "home";
  document.querySelectorAll(".view").forEach((el) => (el.hidden = el.id !== "v-" + v));
  const navKey = v === "result" ? "list" : v === "settings" || v === "admin" ? "settings" : ["kg", "journal", "attend", "weekly", "portfolio", "evidence", "timetable", "classes", "drive", "rujukan", "video", "game", "rpt"].includes(v) ? "home" : v;
  document.querySelectorAll(".nav a").forEach((a) => a.classList.toggle("on", a.dataset.go === navKey));
  if (v === "home" || v === "list") renderLists();
  if (v === "home") { renderHomeTop(); renderHomeTT(); loadSaved(); }
  if (v === "journal") { fillJournal(); renderJList(); }
  if (v === "attend") renderAttend();
  if (v === "rujukan") renderRujukan();
  if (v === "video") renderVideo();
  if (v === "game") renderGame();
  if (v === "rpt") renderRpt();
  if (v === "weekly") { wLoad(); renderWeeklyList(); }
  if (v === "admin") renderAdmin();
  if (v === "settings") renderProfile();
  if (v === "settings" || v === "evidence") renderStorage();
  if (v === "portfolio") renderPortfolio();
  if (v === "evidence") renderEvidence();
  if (v === "timetable") showTimetable();
  if (v === "classes") showClasses();
  if (v === "drive") renderDrive();
  if (location.hash !== "#" + v) {
    // In-app history: every page change is a step that "← Kembali" (and the phone's back button) can undo.
    if (navMode === "push") { navDepth++; history.pushState({ d: navDepth }, "", "#" + v); }
    else history.replaceState({ d: navDepth }, "", "#" + v);
  }
  navMode = "push";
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
    const gto = e.target.closest("[data-gto]");
    if (gto) { document.getElementById(gto.dataset.gto)?.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    const bk = e.target.closest(".back[data-go]");
    if (bk) { e.preventDefault(); goBack(bk.dataset.go); return; }
    const go = e.target.closest("[data-go]");
    if (go) { e.preventDefault(); show(go.dataset.go); return; }
    const fa = e.target.closest("[data-act]");
    if (fa && fa.closest(".week")) { feedAct(fa.dataset.act); return; }
    const it = e.target.closest(".ritem,.witem");
    if (it?.dataset.id) openItem(it.dataset.id);
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.classList?.contains("ritem")) openItem(e.target.dataset.id); else if (e.key === "Enter" && e.target.dataset?.act && e.target.closest(".week")) feedAct(e.target.dataset.act); });
  $("#search").addEventListener("input", renderLists);
  try { $("#rSort").value = localStorage.getItem("rph_rsort") || "new"; } catch {}
  $("#rSort").onchange = () => { try { localStorage.setItem("rph_rsort", $("#rSort").value); } catch {} renderLists(); $("#all").scrollTop = 0; };
  $("#backupOut").onclick = backupOut;
  $("#avatarIn").onchange = (e) => { if (e.target.files[0]) setAvatar(e.target.files[0]); e.target.value = ""; };
  $("#clearAvatar").onclick = () => { try { localStorage.removeItem("rph_avatar"); } catch {} renderAvatar(); $("#settingsMsg").textContent = "Gambar profil dibuang."; };
  $("#backupIn").onchange = (e) => { if (e.target.files[0]) backupIn(e.target.files[0]); e.target.value = ""; };
  $("#jSel").onchange = () => { loadJournal(); renderJList(); };
  $("#jSave").onclick = saveJournal;
  $("#jWord").onclick = () => {
    const it = loadH().find((x) => x.id === $("#jSel").value);
    const nm = it ? `Jurnal_Harian_${(it.f.mp || "").replace(/\W+/g, "_")}_${(it.f.tarikh || "").replace(/\W+/g, "-")}.docx`.replace(/_+\./, ".") : "Jurnal_Harian.docx";
    downloadBlob(() => dailyDocx(JK.map((k) => $("#j_" + k).value.trim()), myLogo(), it ? jMs(it) : uiLang() !== "en"), nm);
  };
  $("#jOpen").onclick = () => $("#jSel").value && openItem($("#jSel").value);
  let t; $("#doc").addEventListener("input", () => { clearTimeout(t); t = setTimeout(saveEdits, 600); });
  // RPH siap: kekalkan lebar halaman A4 (macam Word/laptop) dan kecilkan seluruh halaman di skrin sempit
  const fitPaper = () => {
    const box = $("#paperFit"), pp = box && box.firstElementChild;
    if (!pp || !box.clientWidth) return;
    const z = Math.min(1, box.clientWidth / 794);
    box.classList.toggle("fit", z < 1);
    pp.style.transform = z < 1 ? `scale(${z.toFixed(4)})` : "";
    box.style.height = z < 1 ? Math.ceil(pp.offsetHeight * z + 8) + "px" : "";
  };
  if (window.ResizeObserver) { const ro = new ResizeObserver(fitPaper); ro.observe($("#paperFit")); ro.observe($("#doc")); } else addEventListener("resize", fitPaper);
  $("#edit").onclick = () => show("create");
  const KGI = ["🧠", "💬", "🤝", "🎨", "💻", "🔍", "🧩", "💼", "🌏", "💖"];
  const kgMark = () => { const cur = $("#kg").value.split(",").map((x) => x.trim()); $("#kgs").querySelectorAll("[data-kg]").forEach((k) => k.classList.toggle("on", cur.includes(k.dataset.kg))); };
  $("#kgs").innerHTML = KG.map(([a, b], i) => `<div role="button" tabindex="0" class="kgc kc${i % 10}" data-kg="${esc(a)}"><span class="kgi" aria-hidden="true">${KGI[i % 10]}</span><b>${esc(a)}</b><span class="kgd">${esc(b)}</span><span class="kga"><span>+ Tambah</span><span>✓ Dipilih</span></span></div>`).join("");
  $("#kg").addEventListener("input", kgMark);
  $("#kgs").addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { const k = e.target.closest("[data-kg]"); if (k) { e.preventDefault(); k.click(); } } });
  $("#kgs").addEventListener("click", (e) => {
    const k = e.target.closest("[data-kg]"); if (!k) return;
    const cur = $("#kg").value.split(",").map((x) => x.trim()).filter(Boolean);
    const i = cur.indexOf(k.dataset.kg);
    if (i < 0) cur.push(k.dataset.kg); else cur.splice(i, 1);
    $("#kg").value = cur.join(", ");
    kgMark();
  });
  kgMark();
  try {
    const last = localStorage.getItem(LS.last);
    if (last && !loadH().length) { const { d, f } = JSON.parse(last); saveNew(d, f); }
    localStorage.removeItem(LS.last);
  } catch {}
  const start = location.hash.slice(1);
  show(["create", "list", "guide", "settings", "kg", "journal", "attend", "weekly", "admin", "portfolio", "evidence", "timetable", "classes", "rujukan", "video", "game", "rpt"].includes(start) ? start : "home");
}

// ---------- Attendance (Kehadiran) ----------
const AKEY = "rph_attend", AIKEY = "rph_att_info", WKEY = "rph_weekly";
const loadJ = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const saveJ = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { alert("Storan pelayar penuh."); return false; } };
const HARI_P = ["Ahad", "Isnin", "Selasa", "Rabu", "Khamis", "Jumaat", "Sabtu"];
const DAY_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const pd = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const monday = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const dmy = (s) => { const d = pd(s); return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`; };
const hrs = (a, b) => { if (!a || !b) return 0; const [h1, m1] = a.split(":").map(Number), [h2, m2] = b.split(":").map(Number); return Math.max(0, (h2 * 60 + m2 - h1 * 60 - m1) / 60); };
const fmtH = (n) => (Math.round(n * 100) / 100).toString();
const wkIdx = (d, start) => Math.round((monday(d) - start) / 6048e5) + 1;
function attInfo() { const i = loadJ(AIKEY, {}); if (!i.name) { try { i.name = localStorage.getItem("rph_uname") || ""; } catch {} } return i; }
function attWeeks() {
  const list = loadJ(AKEY, []).slice().sort((a, b) => (a.date + a.tin < b.date + b.tin ? -1 : 1));
  const info = attInfo();
  const start = monday(info.start ? pd(info.start) : list.length ? pd(list[0].date) : new Date());
  const weeks = new Map();
  for (const r of list) {
    const w = wkIdx(pd(r.date), start);
    if (!weeks.has(w)) weeks.set(w, []);
    weeks.get(w).push(r);
  }
  return { list, weeks: [...weeks.entries()].sort((a, b) => a[0] - b[0]) };
}
function renderAttend() {
  $("#a_lang").value = attMs() ? "ms" : "en";
  const { list, weeks } = attWeeks();
  const tot = list.reduce((a, r) => a + hrs(r.tin, r.tout), 0);
  const teach = list.reduce((a, r) => a + (Number(r.teach) || 0), 0);
  const act = Math.max(0, tot - teach);
  const bar = (id, n, max) => { $("#h" + id).style.width = Math.min(100, (n / max) * 100) + "%"; $("#n" + id).textContent = `${fmtH(n)} / ${max}`; };
  bar("All", tot, 240); bar("Teach", teach, 50); bar("Act", act, 190);
  $("#aList").innerHTML = list.length ? `<table class="atbl"><thead><tr><th>Tarikh</th><th>Hari</th><th>Masuk</th><th>Keluar</th><th>Jam</th><th>Mengajar</th><th>Aktiviti</th><th></th></tr></thead><tbody>${
    [...weeks].reverse().map(([w, rs]) => `<tr class="wkrow"><td colspan="8">Minggu ${w} · ${fmtH(rs.reduce((a, r) => a + hrs(r.tin, r.tout), 0))} jam</td></tr>` + [...rs].reverse().map((r) =>
      `<tr><td>${dmy(r.date)}</td><td>${HARI_P[pd(r.date).getDay()]}</td><td>${esc(r.tin)}</td><td>${esc(r.tout)}</td><td>${fmtH(hrs(r.tin, r.tout))}</td><td>${fmtH(Number(r.teach) || 0)}</td><td>${esc(r.note || "")}</td><td><button type="button" data-adel="${r.id}" title="Padam">🗑</button></td></tr>`).join("")).join("")
  }</tbody></table>` : `<div class="empty">Belum ada rekod kehadiran.</div>`;
}
// Language of the printed form: the user's own choice, otherwise the app's language
const attMs = () => (attInfo().lang || uiLang()) !== "en";
const attDay = (r, ms) => (ms ? HARI_P : DAY_EN)[pd(r.date).getDay()];
const attRows = (ms) => attWeeks().weeks.filter(([w]) => w >= 1).map(([w, rs]) => [w, rs.map((r) => ({ date: dmy(r.date), day: attDay(r, ms), tin: r.tin, tout: r.tout, hours: fmtH(hrs(r.tin, r.tout)) }))]);
function attendDoc(ms = attMs()) {
  const T = ms
    ? { title: "Borang Kehadiran (PGDT)", name: "Nama pelajar", id: "ID pelajar", school: "Sekolah", week: "MINGGU", total: "Jumlah jam", cols: ["Bil.", "Tarikh", "Hari", "Masa masuk", "Masa keluar", "Jumlah Jam", "Tandatangan pelajar"] }
    : { title: "Attendance Form (PGDT)", name: "Stud name", id: "Stud ID", school: "School", week: "WEEK", total: "Total hours", cols: ["No.", "Date", "Day", "Time in", "Time out", "Total Hours", "Student signature"] };
  const { list, weeks } = attWeeks();
  const info = attInfo();
  let n = 0, rows = "";
  for (const [w, rs] of weeks) {
    for (const r of rs) rows += `<tr><td>${++n}</td><td>${dmy(r.date)}</td><td>${attDay(r, ms)}</td><td>${esc(r.tin)}</td><td>${esc(r.tout)}</td><td>${fmtH(hrs(r.tin, r.tout))}</td><td></td></tr>`;
    rows += `<tr><td colspan="7" class="wk">${T.week} ${w}</td></tr>`;
  }
  if (!list.length) for (let i = 0; i < 5; i++) rows += `<tr><td>&nbsp;</td><td></td><td></td><td></td><td></td><td></td><td></td></tr>`;
  const tot = list.reduce((a, r) => a + hrs(r.tin, r.tout), 0);
  const u = (v, w) => `<u>${esc(v) || "&nbsp;".repeat(w)}</u>`;
  return `<div class="r-kodbox">PGDT_HPGD 4606</div>${logoHtml("v3")}
  <div class="r-ftitle">${T.title}</div>
  <p class="r-info">${T.name}: ${u(info.name, 50)} &nbsp;&nbsp;&nbsp; ${T.id}: ${u(info.id, 30)}</p>
  <p class="r-info">${T.school}: ${u(info.school, 60)}</p>
  <table class="r-att"><thead><tr>${T.cols.map((c) => `<th>${c}</th>`).join("")}</tr></thead>
  <tbody>${rows}<tr><td colspan="5"></td><td style="text-align:left"><b>${T.total}</b></td><td><b>${list.length ? fmtH(tot) : ""}</b></td></tr></tbody></table>`;
}
function initAttend() {
  $("#a_date").value = iso(new Date());
  const info = attInfo();
  for (const k of ["name", "id", "school", "start"]) $("#ai_" + k).value = info[k] || "";
  $("#v-attend .adet").addEventListener("input", () => {
    saveJ(AIKEY, { ...loadJ(AIKEY, {}), ...Object.fromEntries(["name", "id", "school", "start"].map((k) => [k, $("#ai_" + k).value.trim()])) });
    renderAttend();
  });
  $("#aAdd").onclick = () => {
    const r = { id: Date.now().toString(36), at: new Date().toISOString(), date: $("#a_date").value, tin: $("#a_in").value, tout: $("#a_out").value, teach: Number($("#a_teach").value) || 0, note: $("#a_note").value.trim() };
    if (!r.date || !r.tin || !r.tout) { $("#aMsg").textContent = "Isi tarikh, masa masuk dan masa keluar."; return; }
    if (hrs(r.tin, r.tout) <= 0) { $("#aMsg").textContent = "Masa keluar mesti selepas masa masuk."; return; }
    if (r.teach > hrs(r.tin, r.tout)) { $("#aMsg").textContent = "Jam mengajar melebihi jumlah jam hari itu."; return; }
    const list = loadJ(AKEY, []);
    list.push(r);
    if (saveJ(AKEY, list)) { $("#aMsg").textContent = `Disimpan: ${fmtH(hrs(r.tin, r.tout))} jam ✓`; $("#a_note").value = ""; $("#a_teach").value = 0; renderAttend(); }
  };
  $("#aList").addEventListener("click", (e) => {
    const b = e.target.closest("[data-adel]"); if (!b) return;
    if (!b.dataset.confirm) { b.dataset.confirm = "1"; b.textContent = "Padam?"; setTimeout(() => { delete b.dataset.confirm; b.textContent = "🗑"; }, 3000); return; }
    saveJ(AKEY, loadJ(AKEY, []).filter((x) => x.id !== b.dataset.adel)); renderAttend();
  });
  $("#aWord").onclick = () => downloadBlob(() => {
    const ms = attMs();
    return attendanceDocx(attRows(ms), attInfo(), myLogo(), ms);
  }, "Kehadiran_Praktikum.docx");
  $("#aPdf").onclick = (e) => exportPdf(e, attendDoc(), "Kehadiran_Praktikum.pdf");
  $("#aPrint").onclick = () => printHtml(attendDoc());
  $("#a_lang").onchange = () => saveJ(AIKEY, { ...loadJ(AIKEY, {}), lang: $("#a_lang").value });
}

// ---------- Weekly journal (Jurnal Mingguan) ----------
const WL = { en: ["Observation", "Evaluation", "Short-term action", "Long term action"], ms: ["Pemerhatian", "Penilaian", "Tindakan jangka pendek", "Tindakan jangka panjang"] };
const WF = ["obs", "eva", "st", "lt"];
function weekItems(mon) {
  const a = pd(mon), b = new Date(a); b.setDate(b.getDate() + 7);
  return loadH().filter((it) => { const t = new Date(it.at); return t >= a && t < b && it.d?.jurnal && JK.some((k) => it.d.jurnal[k]); });
}
function weekNo(mon) {
  const info = attInfo(), list = loadJ(AKEY, []);
  const first = info.start ? pd(info.start) : list.length ? pd(list.map((r) => r.date).sort()[0]) : null;
  return first ? wkIdx(pd(mon), monday(first)) : null;
}
let wLangPick = ""; // journal language chosen this session; otherwise the app's language
function wLabels() { const L = WL[$("#w_lang").value] || WL.en; WF.forEach((k, i) => ($("#wl_" + k).textContent = L[i])); }
function wSrc() {
  const its = weekItems($("#w_week").value);
  $("#w_src").textContent = its.length ? `${its.length} jurnal harian (Langkah 7) dijumpai untuk minggu ini dan akan digunakan oleh AI.` : "Tiada jurnal harian diisi untuk minggu ini. AI akan menulis draf umum; lebih baik isi Jurnal Harian dahulu.";
}
function wLoad() {
  const it = loadJ(WKEY, []).find((x) => x.week === $("#w_week").value);
  $("#w_lang").value = it?.lang || wLangPick || uiLang();
  WF.forEach((k) => ($("#w_" + k).value = it?.[k] || ""));
  wLabels(); wSrc(); $("#wMsg").textContent = "";
}
function wPrompt() {
  const en = $("#w_lang").value === "en";
  const its = weekItems($("#w_week").value);
  const daily = its.map((it, i) => `${i + 1}. ${it.f.mp} ${it.f.tahun}, ${it.f.topik} (${it.f.tarikh || new Date(it.at).toLocaleDateString("ms-MY")})\n` +
    JK.map((k, j) => `   ${WL.ms[j]}: ${it.d.jurnal[k] || "-"}`).join("\n")).join("\n");
  return `Anda membimbing guru pelatih praktikum OUM (HPGD4606) menulis Weekly Reflective Journal (satu entri untuk seminggu).
Rumuskan jurnal harian di bawah menjadi satu refleksi mingguan yang kritis: kenal pasti corak/isu utama minggu ini (PdP, pengurusan bilik darjah, tingkah laku murid), nilai keberkesanan dengan bukti, dan nyatakan keputusan penambahbaikan yang jelas. Tulis dalam orang pertama, ringkas tetapi bernas (3-6 ayat setiap medan).
Bahasa: ${en ? "English" : "Bahasa Melayu"}.

Jurnal harian minggu ini:
${daily || "(Tiada jurnal harian. Tulis draf umum yang realistik untuk minggu praktikum, dan tandakan bahagian yang perlu diubah oleh guru.)"}

PENTING: Balas dengan SATU blok JSON sahaja:
{"observation":"...","evaluation":"...","short_term_action":"...","long_term_action":"..."}`;
}
function wFill(d) {
  const m = { obs: d.observation, eva: d.evaluation, st: d.short_term_action, lt: d.long_term_action };
  WF.forEach((k) => { if (m[k] != null) $("#w_" + k).value = m[k]; });
  $("#wMsg").textContent = "Draf dimasukkan. Semak dan simpan.";
}
function weeklyDoc() {
  const L = WL[$("#w_lang").value] || WL.en, mon = $("#w_week").value;
  const end = pd(mon); end.setDate(end.getDate() + 4);
  const no = weekNo(mon);
  const cell = (k) => esc($("#w_" + k).value).replace(/\n/g, "<br>");
  return `<div class="r-kod">PGDT HPGD4606</div>${logoHtml("v3")}
  <div class="r-ftitle" style="margin-bottom:2px">${$("#w_lang").value === "ms" ? "Jurnal Refleksi Mingguan" : "Weekly Reflective Journal"}</div>
  <table class="r-wj"><thead><tr>${L.map((x) => `<th>${x}</th>`).join("")}</tr></thead>
  <tbody><tr>${WF.map((k) => `<td>${cell(k)}</td>`).join("")}</tr></tbody></table>`;
}
const hasW = (w) => WF.some((k) => w[k]);
function renderWeeklyList() {
  const en = uiLang() === "en";
  const mode = $("#wSort").value, upd = (w) => w.at || w.up?.at || "";
  const list = loadJ(WKEY, []).filter((w) => hasW(w) || w.up).sort(mode === "date" ? ((a, b) => (a.week < b.week ? 1 : -1)) : ((a, b) => (upd(a) < upd(b) ? 1 : upd(a) > upd(b) ? -1 : a.week < b.week ? 1 : -1)));
  const newest = list.reduce((m, w) => (!m || upd(w) > upd(m) ? w : m), null);
  $("#wCount").textContent = `(${list.length})`;
  const cur = $("#w_week").value;
  $("#wList").innerHTML = list.length ? list.map((w) => {
    const no = weekNo(w.week), end = pd(w.week); end.setDate(end.getDate() + 4);
    return `<div class="jli ${w.week === cur ? "on" : ""}" data-wk="${w.week}" role="button" tabindex="0">
      <div class="date"><i>${en ? "WEEK" : "MINGGU"}</i><b>${no > 0 ? no : "–"}</b></div>
      <div class="rtext"><b>${dmy(w.week)} – ${dmy(iso(end))}${w === newest && list.length > 1 && upd(w) ? `<span class="newtag">${en ? "Latest" : "Terkini"}</span>` : ""}</b><span class="note">${w.up ? `📎 ${en ? "My version" : "Versi saya"}: ${esc(w.up.name)}` : esc(w.obs || w.eva || "")}</span></div>
      <div class="jbtns">${w.up ? `<button type="button" class="teal" data-wown="${w.week}">📎 ${w.up.kind === "pdf" ? "PDF" : "Word"}</button>` : ""}${hasW(w) ? `<button type="button" class="sun" data-wword="${w.week}">Word</button><button type="button" class="pink" data-wpdf="${w.week}">PDF</button>` : ""}</div></div>`;
  }).join("") : `<div class="empty">${en ? "No weekly journal yet." : "Belum ada jurnal mingguan."}</div>`;
  renderWVer();
}
function renderWVer() {
  const w = loadJ(WKEY, []).find((x) => x.week === $("#w_week").value);
  const box = $("#wver"), en = uiLang() === "en";
  box.innerHTML = (w?.up
    ? `<div class="upfile">📎 <b>${esc(w.up.name)}</b> <span class="note">(${fmtSize(w.up.size)})</span>
        <div class="row"><button type="button" class="sun" id="wupGet">${en ? "Download" : "Muat turun"}</button>
        <label class="btnlike teal">${en ? "Replace" : "Ganti"}<input type="file" id="wupFile" accept=".docx,.pdf" hidden></label>
        <button type="button" class="pink" id="wupDel">${en ? "Remove (use the form above)" : "Buang (guna borang di atas)"}</button></div>
        <p class="note">${en ? "Your edited journal for this week is used in the e-Portfolio." : "Jurnal yang anda edit untuk minggu ini akan digunakan dalam e-Portfolio."}</p></div>`
    : `<p class="note">${en ? "Edited this weekly journal in Word? Upload your version (Word or PDF) for this week so the e-Portfolio uses it." : "Sudah edit jurnal mingguan ini dalam Word? Muat naik versi anda (Word atau PDF) untuk minggu ini supaya e-Portfolio guna versi anda."}</p>
       <label class="btnlike teal">📎 ${en ? "Upload my journal" : "Muat naik jurnal saya"}<input type="file" id="wupFile" accept=".docx,.pdf" hidden></label>`)
    + ` <span class="note" id="wupMsg"></span>`;
}
function initWVer() {
  $("#wver").addEventListener("change", async (e) => {
    if (e.target.id !== "wupFile" || !e.target.files[0]) return;
    const wk = $("#w_week").value, en = uiLang() === "en";
    $("#wupMsg").textContent = "⏳";
    try {
      const up = await fileSave(e.target.files[0]);
      toDrive(e.target.files[0], "mingguan");
      const list = loadJ(WKEY, []);
      let w = list.find((x) => x.week === wk);
      if (!w) { w = { week: wk, lang: $("#w_lang").value, ...Object.fromEntries(WF.map((k) => [k, ""])) }; list.push(w); }
      const old = w.up?.id;
      w.up = up; w.at = new Date().toISOString();
      saveJ(WKEY, list);
      if (old) fileDrop(old);
      renderWeeklyList();
      $("#wupMsg").textContent = en ? "Uploaded ✓" : "Dimuat naik ✓";
    } catch (err) { $("#wupMsg").textContent = err.message || String(err); }
  });
  $("#wver").addEventListener("click", (e) => {
    const list = loadJ(WKEY, []), w = list.find((x) => x.week === $("#w_week").value);
    if (!w?.up) return;
    if (e.target.id === "wupGet") downloadOwn(w.up);
    if (e.target.id === "wupDel") {
      const b = e.target;
      if (!b.dataset.confirm) { b.dataset.confirm = "1"; b.textContent = uiLang() === "en" ? "Sure?" : "Pasti?"; return; }
      fileDrop(w.up.id); delete w.up;
      saveJ(WKEY, hasW(w) ? list : list.filter((x) => x !== w));
      renderWeeklyList();
    }
  });
}
function initWeekly() {
  $("#w_week").value = iso(monday(new Date()));
  $("#w_week").onchange = () => { const v = $("#w_week").value; if (v) $("#w_week").value = iso(monday(pd(v))); wLoad(); renderWeeklyList(); };
  $("#w_lang").onchange = () => { wLangPick = $("#w_lang").value; wLabels(); };
  $("#wCopy").onclick = async () => {
    const p = wPrompt(); $("#w_prompt").value = p; $("#w_prompt").hidden = false; $("#w_pasteBox").hidden = false;
    try { await navigator.clipboard.writeText(p); $("#wMsg").textContent = "Prompt disalin. Tampal ke Claude.ai/ChatGPT, kemudian tampal jawapannya di bawah."; }
    catch { $("#w_prompt").select(); $("#wMsg").textContent = "Salin teks prompt dalam kotak (Ctrl+C)."; }
  };
  $("#wArrange").onclick = () => {
    let t = $("#w_paste").value.replace(/```(?:json)?/gi, "").replace(/[\u201C\u201D]/g, '"');
    const a = t.indexOf("{"); t = a < 0 ? "" : t.slice(a);
    try { wFill(JSON.parse(jsonrepair(t))); } catch { $("#wMsg").textContent = "Jawapan AI tidak dapat dibaca. Minta AI ulang dalam JSON sahaja."; }
  };
  $("#wSave").onclick = () => {
    const all = loadJ(WKEY, []), prev = all.find((x) => x.week === $("#w_week").value);
    const list = all.filter((x) => x !== prev);
    list.push({ week: $("#w_week").value, lang: $("#w_lang").value, ...Object.fromEntries(WF.map((k) => [k, $("#w_" + k).value.trim()])), ...(prev?.up ? { up: prev.up } : {}), at: new Date().toISOString() });
    if (saveJ(WKEY, list)) { $("#wMsg").textContent = "Jurnal mingguan disimpan ✓"; renderWeeklyList(); }
  };
  const nm = (ext) => `Jurnal_Mingguan_${$("#w_week").value}.${ext}`;
  $("#wWord").onclick = () => downloadBlob(() => weeklyDocx(WF.map((k) => $("#w_" + k).value.trim()), myLogo(), $("#w_lang").value === "ms"), nm("docx"));
  $("#wPdf").onclick = (e) => exportPdf(e, weeklyDoc(), nm("pdf"));
  $("#wPrint").onclick = () => printHtml(weeklyDoc());
  initWVer();
  try { $("#wSort").value = localStorage.getItem("rph_wsort") || "new"; } catch {}
  $("#wSort").onchange = () => { try { localStorage.setItem("rph_wsort", $("#wSort").value); } catch {} renderWeeklyList(); $("#wList").scrollTop = 0; };
  $("#wSaveAll").onclick = () => {
    const files = [];
    for (const w of loadJ(WKEY, []).filter((x) => hasW(x) || x.up).sort((a, b) => (a.week > b.week ? 1 : -1))) {
      const no = weekNo(w.week), tag = no > 0 ? `M${String(no).padStart(2, "0")}_${w.week}` : w.week;
      if (hasW(w)) files.push({ name: `Jurnal_Mingguan_${tag}.docx`, get: () => weeklyDocx(WF.map((k) => w[k] || ""), myLogo(), w.lang === "ms") });
      if (w.up) files.push({ name: `Versi_saya_${tag}_${w.up.name}`, get: () => fileGet(w.up.id) });
    }
    saveZip(files, zipName("Senarai_Jurnal_Mingguan"), $("#wAllMsg"));
  };
  $("#wList").addEventListener("click", (e) => {
    const own = e.target.closest("[data-wown]"), ww = e.target.closest("[data-wword]"), wp = e.target.closest("[data-wpdf]");
    const get = (k) => loadJ(WKEY, []).find((x) => x.week === k);
    if (own) { const w = get(own.dataset.wown); if (w?.up) downloadOwn(w.up); return; }
    if (ww) { const w = get(ww.dataset.wword); if (w) downloadBlob(() => weeklyDocx(WF.map((k) => w[k] || ""), myLogo(), w.lang === "ms"), `Jurnal_Mingguan_${w.week}.docx`); return; }
    if (wp) { const w = get(wp.dataset.wpdf); if (w) exportPdf({ currentTarget: wp }, weeklyDocOf(w, w.lang === "ms"), `Jurnal_Mingguan_${w.week}.pdf`); return; }
    const w = e.target.closest("[data-wk]"); if (w) { $("#w_week").value = w.dataset.wk; wLoad(); renderWeeklyList(); scrollTo({ top: 0, behavior: "smooth" }); }
  });
  wLoad();
}

// ---------- Own (edited) lesson plans: Word or PDF uploaded by the student ----------
const BLN_ALL = { jan: 1, feb: 2, mac: 3, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, ogo: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, dis: 12, dec: 12 };
// Class date of a lesson plan, from the free-text "Tarikh" field (15 Januari 2027, 15/1/2027, 2027-01-15 ...)
function parseTarikh(s) {
  s = String(s || "").trim();
  let m;
  const out = (y, mo, d) => (y > 1999 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}` : null);
  if ((m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/))) return out(+m[1], +m[2], +m[3]);
  if ((m = s.match(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/))) return out(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  if ((m = s.match(/(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})/))) return out(+m[3], BLN_ALL[m[2].slice(0, 3).toLowerCase()] || 0, +m[1]);
  return null;
}
const fmtSize = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");
function renderMyVer() {
  const it = loadH().find((x) => x.id === current);
  const box = $("#myver");
  $("#result").classList.toggle("uponly", !!it?.upOnly);
  if (!it) { box.innerHTML = ""; return; }
  const en = uiLang() === "en";
  const head = it.upOnly ? `<p><b>${esc(it.f.mp)} ${esc(it.f.tahun)}: ${esc(it.f.topik)}</b><br><span class="note">${en ? "Class date" : "Tarikh kelas"}: ${dmy(rphDay(it))}</span></p>` : "";
  box.innerHTML = head + (it.up
    ? `<div class="upfile">📎 <b>${esc(it.up.name)}</b> <span class="note">(${fmtSize(it.up.size)})</span>
        <div class="row"><button type="button" class="sun" id="upGet">${en ? "Download" : "Muat turun"}</button>
        <label class="btnlike teal">${en ? "Replace" : "Ganti"}<input type="file" id="upFile" accept=".docx,.pdf" hidden></label>
        <button type="button" class="pink" id="upDel">${it.upOnly ? (en ? "Delete lesson plan" : "Padam RPH") : (en ? "Remove (use the AI version)" : "Buang (guna versi AI)")}</button></div>
        <p class="note">${en ? "This version is used in the e-Portfolio." : "Versi ini yang akan digunakan dalam e-Portfolio."}</p></div>`
    : `<p class="note">${en ? "Edited this lesson plan in Word? Upload your version (Word or PDF) so the e-Portfolio uses it instead of the AI draft." : "Sudah edit RPH ini dalam Word? Muat naik versi anda (Word atau PDF) supaya e-Portfolio guna versi anda, bukan draf AI."}</p>
       <label class="btnlike teal">📎 ${en ? "Upload my version" : "Muat naik versi saya"}<input type="file" id="upFile" accept=".docx,.pdf" hidden></label>`)
    + `<span class="note" id="upMsg"></span>`;
}
async function attachFile(id, file) {
  const msg = (t) => { const m = $("#upMsg"); if (m) m.textContent = t; };
  msg("⏳");
  try {
    const up = await fileSave(file);
    toDrive(file, "rph");
    const h = loadH(), it = h.find((x) => x.id === id);
    if (!it) return;
    const old = it.up?.id;
    it.up = up;
    saveH(h);
    if (old) fileDrop(old);
    renderMyVer();
    msg(uiLang() === "en" ? "Uploaded ✓" : "Dimuat naik ✓");
  } catch (e) { msg(e.message || String(e)); }
}
function downloadBytes(bytes, name, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([bytes], { type }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function initUploads() {
  $("#myver").addEventListener("change", (e) => { if (e.target.id === "upFile" && e.target.files[0]) attachFile(current, e.target.files[0]); });
  $("#myver").addEventListener("click", async (e) => {
    const it = loadH().find((x) => x.id === current);
    if (!it?.up) return;
    if (e.target.id === "upGet") {
      const b = await fileGet(it.up.id);
      if (b) downloadBytes(b, it.up.name, it.up.kind === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
      else $("#upMsg").textContent = "Fail tidak dijumpai dalam peranti ini atau awan.";
    }
    if (e.target.id === "upDel") {
      const b = e.target;
      if (!b.dataset.confirm) { b.dataset.confirm = "1"; b.textContent = uiLang() === "en" ? "Sure?" : "Pasti?"; return; }
      const h = loadH();
      if (it.upOnly) { saveH(h.filter((x) => x.id !== it.id)); fileDrop(it.up.id); show("list"); return; }
      const x = h.find((y) => y.id === it.id); fileDrop(x.up.id); delete x.up; saveH(h); renderMyVer();
    }
  });
  $("#upNew").onclick = async () => {
    const f = $("#un_file").files[0], en = uiLang() === "en";
    const v = (id) => $("#" + id).value.trim();
    if (!f || !v("un_mp") || !v("un_topik") || !v("un_date")) { $("#unMsg").textContent = en ? "Fill in subject, topic, class date and choose a file." : "Isi mata pelajaran, topik, tarikh kelas dan pilih fail."; return; }
    $("#unMsg").textContent = "⏳";
    try {
      const up = await fileSave(f);
      toDrive(f, "rph");
      const h = loadH();
      const d = pd(v("un_date"));
      h.unshift({ id: Date.now().toString(36), at: new Date().toISOString(), upOnly: true, up, d: {}, html: null,
        f: { format: "upload", mp: v("un_mp"), tahun: v("un_tahun"), topik: v("un_topik"), tajuk: "", tarikh: v("un_date"), hari: HARI_P[d.getDay()] } });
      saveH(h);
      for (const id of ["un_mp", "un_tahun", "un_topik"]) $("#" + id).value = "";
      $("#un_file").value = "";
      $("#unMsg").textContent = en ? "Lesson plan added ✓" : "RPH ditambah ✓";
      renderLists();
    } catch (e) { $("#unMsg").textContent = e.message || String(e); }
  };
}
// PDF pages as pictures (for the Word portfolio). The PDF reader loads only when it is needed.
// Plain text of an uploaded .docx / .pdf / .txt (for the writing-style sample).
async function fileText(file) {
  const name = file.name.toLowerCase(), bytes = new Uint8Array(await file.arrayBuffer());
  if (name.endsWith(".txt") || file.type === "text/plain") return new TextDecoder().decode(bytes);
  if (name.endsWith(".docx")) {
    const z = unzipSync(bytes, { filter: (f) => f.name === "word/document.xml" });
    const xml = z["word/document.xml"]; if (!xml) throw new Error("Fail Word tidak dapat dibaca.");
    const doc = new DOMParser().parseFromString(strFromU8(xml), "application/xml");
    const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    return [...doc.getElementsByTagNameNS(W, "p")].map((p) => [...p.getElementsByTagNameNS(W, "t")].map((t) => t.textContent).join("")).filter((x) => x.trim()).join("\n");
  }
  if (name.endsWith(".pdf") || file.type === "application/pdf") {
    const L = await pdfjsLib();
    const pdf = await L.getDocument({ data: bytes }).promise;
    const out = [];
    for (let i = 1; i <= Math.min(pdf.numPages, 6); i++) {
      const c = await (await pdf.getPage(i)).getTextContent();
      out.push(c.items.map((it) => it.str + (it.hasEOL ? "\n" : " ")).join(""));
    }
    return out.join("\n");
  }
  if (name.endsWith(".doc")) throw new Error("Fail .doc lama tidak disokong. Buka dalam Word dan simpan sebagai .docx.");
  throw new Error("Jenis fail tidak disokong. Guna .docx, .pdf atau .txt.");
}

let pdfjsP = null;
function pdfjsLib() {
  return (pdfjsP ||= new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js";
    s.onload = () => { const L = window.pdfjsLib; L.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js"; res(L); };
    s.onerror = () => { pdfjsP = null; rej(new Error("Pembaca PDF tidak dapat dimuatkan (perlu internet).")); };
    document.head.appendChild(s);
  }));
}
async function pdfPageImages(bytes) {
  const L = await pdfjsLib();
  const pdf = await L.getDocument({ data: bytes.slice() }).promise;
  const out = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const pg = await pdf.getPage(i);
    const vp = pg.getViewport({ scale: 2 });
    const c = document.createElement("canvas");
    c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    await pg.render({ canvasContext: g, viewport: vp }).promise;
    out.push({ bytes: b64ToBytes(c.toDataURL("image/jpeg", 0.88)), w: c.width, h: c.height });
  }
  return out;
}
// A Word file drawn as HTML (for the PDF portfolio)
async function docxPdfBytes(bytes) {
  const holder = document.createElement("div");
  holder.style.cssText = "position:absolute;left:-10000px;top:0;background:#fff";
  const box = document.createElement("div");
  holder.appendChild(box);
  document.body.appendChild(holder);
  try {
    await renderDocx(bytes, box, null, { inWrapper: false, breakPages: true, ignoreLastRenderedPageBreak: true, experimental: true, useBase64URL: true });
    const st = document.createElement("style");
    st.textContent = "section.docx{box-shadow:none!important;margin:0!important;page-break-after:always;overflow:hidden}";
    box.prepend(st);
    await Promise.all([...box.querySelectorAll("img")].map((im) => im.decode().catch(() => {})));
    const sec = box.querySelector("section.docx");
    const wmm = sec ? sec.offsetWidth * 25.4 / 96 : 210;
    holder.style.width = (sec ? sec.offsetWidth : 794) + "px";
    return await html2pdf().set({
      margin: 0, image: { type: "jpeg", quality: 0.95 },
      html2canvas: { scale: 2, backgroundColor: "#ffffff" },
      jsPDF: { unit: "mm", format: wmm > 212 ? "letter" : "a4", orientation: "portrait" },
      pagebreak: { mode: ["css", "legacy"], avoid: ["tr"] },
    }).from(box).outputPdf("arraybuffer");
  } finally { holder.remove(); }
}

// ---------- Evidence gallery (Galeri Evidens) ----------
let EV = [];
const EV_ITEMS = [11, 8, 4, 3, 9, 10, 12, 13];
async function loadEv() { try { EV = await evList(); } catch (e) { console.error(e); EV = []; } }
const evWeek = (r) => { if (!r.date) return null; const n = weekNo(iso(monday(pd(r.date)))); return n > 0 ? n : null; };
function evDetails(r, ms) {
  const it = PF_ITEMS.find((x) => x.n === r.item);
  const rph = r.rph && loadH().find((x) => x.id === r.rph);
  return [r.item === 4 && r.sub ? it.subs[r.sub - 1][ms ? 1 : 0] : "", evWeek(r) ? `${ms ? "Minggu" : "Week"} ${evWeek(r)}` : "", r.date ? dmy(r.date) : "", rph ? `${ms ? "RPH" : "Lesson plan"} ${rph.f.mp} ${rph.f.tahun}: ${rph.f.topik}` : ""].filter(Boolean).join(" · ");
}
function evCaption(r, ms, no) {
  const it = PF_ITEMS.find((x) => x.n === r.item);
  const sub = r.item === 4 && r.sub ? `${it.subs[r.sub - 1][ms ? 1 : 0]}: ` : "";
  const rph = r.rph && loadH().find((x) => x.id === r.rph);
  const bits = [evWeek(r) ? `${ms ? "Minggu" : "Week"} ${evWeek(r)}` : "", r.date ? dmy(r.date) : "", rph ? `${ms ? "RPH" : "Lesson plan"} ${rph.f.mp} ${rph.f.tahun}: ${rph.f.topik}` : ""].filter(Boolean).join(" · ");
  return `${ms ? "Rajah" : "Figure"} ${no}: ${sub}${r.cap || ""}${bits ? ` (${bits})` : ""}`.replace(":  (", ": (");
}
const evGroups = () => { const g = {}; for (const r of EV) (g[r.item] ||= []).push(r); return g; };
function evItemName(n) { const it = PF_ITEMS.find((x) => x.n === n); return uiLang() === "en" ? it.en : it.ms; }
function renderEvidence() {
  const en = uiLang() === "en";
  const sel = $("#ev_item"), cur = sel.value;
  sel.innerHTML = EV_ITEMS.map((n) => `<option value="${n}">${n}. ${esc(evItemName(n))}</option>`).join("");
  sel.value = cur || "11";
  $("#ev_subBox").hidden = sel.value !== "4";
  const rsel = $("#ev_rph"), rcur = rsel.value;
  rsel.innerHTML = `<option value="">${en ? "— none —" : "— tiada —"}</option>` + loadH().map((it) => `<option value="${it.id}">${esc(it.f.mp)} ${esc(it.f.tahun)}: ${esc(it.f.topik)} (${dmy(rphDay(it))})</option>`).join("");
  rsel.value = rcur;
  evWeekNote();
  const g = evGroups();
  $("#evCount").textContent = en ? `${EV.length} photos` : `${EV.length} gambar`;
  $("#evList").innerHTML = EV.length ? EV_ITEMS.filter((n) => g[n]).map((n) => `<h3>${n}. ${esc(evItemName(n))} <small class="note">(${g[n].length})</small></h3><div class="evgrid">${g[n].map((r, i) => `
    <figure class="evcard" data-ev="${r.id}"><img src="${r.img}" alt="" loading="lazy">
      <figcaption><input class="evcap" data-evcap="${r.id}" value="${esc(r.cap || "")}" placeholder="${en ? "Caption" : "Kapsyen"}">
      <small class="note">${esc(evDetails(r, !en))}</small>
      <button type="button" class="evdel" data-evdel="${r.id}" title="Padam">🗑</button></figcaption></figure>`).join("")}</div>`).join("")
    : `<div class="empty">${en ? "No photos yet." : "Belum ada gambar."}</div>`;
}
function evWeekNote() {
  const d = $("#ev_date").value, en = uiLang() === "en";
  const n = d ? evWeek({ date: d }) : null;
  $("#ev_week").textContent = n ? (en ? `Practicum week ${n}` : `Minggu praktikum ke-${n}`) : (en ? "Set the practicum start date in Attendance to show the week." : "Tetapkan tarikh mula praktikum dalam Kehadiran untuk melihat minggu.");
}
function initEvidenceUi() {
  initEvidence(async () => { await loadEv(); if (!location.hash || location.hash === "#home") renderWeekFeed(); if (location.hash === "#evidence") renderEvidence(); if (location.hash === "#portfolio") renderPortfolio(); });
  $("#ev_date").value = iso(new Date());
  $("#ev_date").onchange = evWeekNote;
  $("#ev_item").onchange = () => ($("#ev_subBox").hidden = $("#ev_item").value !== "4");
  $("#evAdd").onclick = async () => {
    const files = [...$("#ev_file").files];
    if (!files.length) { $("#evMsg").textContent = uiLang() === "en" ? "Choose at least one photo." : "Pilih sekurang-kurangnya satu gambar."; return; }
    const btn = $("#evAdd"); btn.disabled = true;
    const fields = { item: Number($("#ev_item").value), sub: $("#ev_item").value === "4" ? Number($("#ev_sub").value) : null, date: $("#ev_date").value, rph: $("#ev_rph").value || null, cap: $("#ev_cap").value.trim() };
    let ok = 0, full = "";
    for (const f of files) {
      $("#evMsg").textContent = `⏳ ${ok + 1}/${files.length}…`;
      try { await evAdd(fields, f); ok++; toDrive(f, "evidens"); } catch (e) { console.error(e); if (e.code === "app/quota") { full = e.message; break; } }
    }
    btn.disabled = false;
    $("#ev_file").value = ""; $("#ev_cap").value = "";
    $("#evMsg").textContent = (full && !ok ? "" : uiLang() === "en" ? `${ok} photo(s) saved ✓ ` : `${ok} gambar disimpan ✓ `) + (full ? `⚠️ ${full}` : "");
    await loadEv(); renderEvidence();
  };
  $("#evList").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-evdel]"); if (!b) return;
    if (!b.dataset.confirm) { b.dataset.confirm = "1"; b.textContent = "Padam?"; setTimeout(() => { if (b.isConnected) { delete b.dataset.confirm; b.textContent = "🗑"; } }, 3000); return; }
    await evRemove(b.dataset.evdel); await loadEv(); renderEvidence();
  });
  $("#evList").addEventListener("change", async (e) => {
    const c = e.target.closest("[data-evcap]"); if (!c) return;
    await evUpdate(c.dataset.evcap, { cap: c.value.trim() }); await loadEv(); renderEvidence();
  });
  loadEv().then(() => { if (location.hash === "#evidence") renderEvidence(); if (location.hash === "#portfolio") renderPortfolio(); });
}
const b64ToBytes = (d) => { const bin = atob(d.split(",")[1]); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
function evForPortfolio(ms) {
  const g = evGroups(), out = {};
  for (const [n, list] of Object.entries(g)) out[n] = list.map((r, i) => ({ r, caption: evCaption(r, ms, `${n}.${i + 1}`) }));
  return out;
}
const evFigHtml = (list) => list.map(({ r, caption }) => {
  let w = 150, h = (150 * r.h) / r.w;
  if (h > 105) { h = 105; w = (105 * r.w) / r.h; }
  return `<div class="pf-fig" style="text-align:center;margin:12pt 0 0;page-break-inside:avoid"><img src="${r.img}" style="width:${w}mm;height:${h}mm"><p style="margin:3pt 0 12pt;font:italic 10pt Arial,Helvetica,sans-serif;text-align:center">${esc(caption)}</p></div>`;
}).join("");

// ---------- e-Portfolio ----------
const PKEY = "rph_portfolio";
const rphHtml = (it) => it.html || (isV3(it.f) ? renderFormat3(it.d, it.f) : it.f.format === "v2" ? renderFormat2(it.d, it.f) : renderFormat1(it.d, it.f));
const rphDay = (it) => parseTarikh(it.f?.tarikh) || (it.at || "").slice(0, 10);
const hasJ = (it) => !!(it.d?.jurnal && JK.some((k) => it.d.jurnal[k]));
const hasJAny = (it) => hasJ(it) || !!it.jup;
function pfData() {
  const p = loadJ(PKEY, {});
  const ai = attInfo();
  const info = { name: ai.name || "", matric: ai.id || "", phone: p.phone || "", email: p.email || "", centre: p.centre || "", semester: p.semester || "" };
  const h = loadH().slice().sort((a, b) => (rphDay(a) + a.at < rphDay(b) + b.at ? -1 : 1));
  const daily = h.filter(hasJAny);
  const weekly = loadJ(WKEY, []).filter((w) => WF.some((k) => w[k]) || w.up).sort((a, b) => (a.week < b.week ? -1 : 1));
  const att = loadJ(AKEY, []);
  const count = { 2: att.length, 5: h.length, 6: daily.length, 7: weekly.length };
  const auto = { 1: true, 2: att.length > 0, 5: h.length > 0, 6: daily.length > 0, 7: weekly.length > 0 };
  const evc = {};
  for (const r of EV) evc[r.item] = (evc[r.item] || 0) + 1;
  const ticks = {};
  for (const it of PF_ITEMS) ticks[it.n] = !!(auto[it.n] || evc[it.n] || p.done?.[it.n]);
  return { p, info, h, daily, weekly, att, count, auto, ticks, evc };
}
const rphTitle = (it, ms) => `${it.f.mp || ""} ${it.f.tahun || ""}: ${it.f.topik || ""} (${dmy(rphDay(it))})`.replace(/\s+/g, " ");
const weekTitle = (w, ms) => { const no = weekNo(w.week); return `${ms ? "Minggu" : "Week"} ${no > 0 ? no : ""} (${dmy(w.week)})`.replace("  ", " "); };
function renderPortfolio() {
  const D = pfData();
  const done = PF_ITEMS.filter((it) => D.ticks[it.n]).length;
  $("#pfBar").style.width = (done / PF_ITEMS.length) * 100 + "%";
  $("#pfNum").textContent = `${done} / ${PF_ITEMS.length}`;
  const go = { 2: "attend", 5: "list", 6: "journal", 7: "weekly" };
  const en = uiLang() === "en";
  const unit = en ? { 2: "attendance records", 5: "lesson plans", 6: "daily journals", 7: "weekly journals" } : { 2: "rekod kehadiran", 5: "RPH", 6: "jurnal harian", 7: "jurnal mingguan" };
  $("#pfList").innerHTML = PF_ITEMS.map((it) => {
    const a = D.auto[it.n];
    let note = "";
    if (it.n === 1) note = "Dijana automatik";
    else if (it.auto) note = D.count[it.n] ? `${D.count[it.n]} ${unit[it.n]} · ${en ? "added automatically" : "dimasukkan automatik"}` : `${en ? "No" : "Belum ada"} ${unit[it.n]}`;
    else if (it.link) note = "Dihantar melalui pautan dalam e-mel (tidak dimasukkan dalam fail)";
    else if (D.evc[it.n]) note = en ? `${D.evc[it.n]} photo(s) from the evidence gallery` : `${D.evc[it.n]} gambar daripada galeri evidens`;
    else note = en ? "Add photos in the evidence gallery, or attach it yourself after the divider page" : "Tambah gambar dalam galeri evidens, atau lampirkan sendiri selepas halaman pemisah";
    const subs = it.subs ? `<small>${it.subs.map(([e, m], i) => `${it.n}.${i + 1} ${esc(en ? e : m)}`).join(" · ")}</small>` : "";
    return `<label class="pfi ${D.ticks[it.n] ? "on" : ""}"><input type="checkbox" data-pf="${it.n}" ${D.ticks[it.n] ? "checked" : ""} ${a || D.evc[it.n] ? "disabled" : ""}>
      <span class="no">${it.n}.</span><span class="tx"><b>${esc(en ? it.en : it.ms)}</b>${subs}<small class="note">${note}${it.auto && it.n > 1 && !a ? ` · <a href="#${go[it.n]}" data-go="${go[it.n]}">Isi sekarang</a>` : ""}${!it.auto && !it.link ? ` · <a href="#evidence" data-go="evidence">${en ? "Gallery" : "Galeri"}</a>` : ""}</small></span></label>`;
  }).join("");
  for (const k of ["name", "matric", "phone", "email", "centre", "semester"]) if (document.activeElement !== $("#pf_" + k)) $("#pf_" + k).value = D.info[k] || "";
  $("#pf_lang").value = D.p.lang || (localStorage.getItem("rph_ui_lang") === "en" ? "en" : "ms");
}
function pfSaveInfo() {
  const p = loadJ(PKEY, {});
  for (const k of ["phone", "email", "centre", "semester"]) p[k] = $("#pf_" + k).value.trim();
  p.lang = $("#pf_lang").value;
  saveJ(PKEY, p);
  // name and matric number are shared with the attendance form
  const ai = loadJ(AIKEY, {});
  ai.name = $("#pf_name").value.trim(); ai.id = $("#pf_matric").value.trim();
  saveJ(AIKEY, ai);
}
const toBytes = async (b) => new Uint8Array(await b.arrayBuffer());
async function pfWord(e) {
  const btn = e.currentTarget, old = btn.textContent;
  btn.disabled = true;
  try {
    pfSaveInfo();
    const D = pfData(), ms = $("#pf_lang").value === "ms", logo = myLogo();
    const content = { 2: [], 5: [], 6: [], 7: [] };
    if (D.att.length) {
      content[2].push({ bytes: await toBytes(await attendanceDocx(attRows(ms), attInfo(), logo, ms)) });
    }
    let i = 0;
    const missing = [];
    for (const it of D.h) {
      btn.textContent = `⏳ RPH ${++i}/${D.h.length}…`;
      if (it.up) {
        const fb = await fileGet(it.up.id);
        if (fb && it.up.kind === "docx") { content[5].push({ bytes: fb, title: rphTitle(it, ms) }); continue; }
        if (fb && it.up.kind === "pdf") { content[5].push({ pages: await pdfPageImages(fb), title: rphTitle(it, ms) }); continue; }
        missing.push(it.up.name);
        if (it.upOnly) continue;
      }
      content[5].push({ bytes: await toBytes(await htmlToDocx(rphHtml(it), it.f.format || "v1")), title: rphTitle(it, ms) });
    }
    for (const it of D.daily) {
      if (it.jup) {
        const fb = await fileGet(it.jup.id);
        if (fb && it.jup.kind === "docx") { content[6].push({ bytes: fb, title: rphTitle(it, ms) }); continue; }
        if (fb && it.jup.kind === "pdf") { content[6].push({ pages: await pdfPageImages(fb), title: rphTitle(it, ms) }); continue; }
        missing.push(it.jup.name);
        if (!hasJ(it)) continue;
      }
      content[6].push({ bytes: await toBytes(await dailyDocx(JK.map((k) => it.d.jurnal[k] || ""), logo, ms)), title: rphTitle(it, ms) });
    }
    for (const w of D.weekly) {
      if (w.up) {
        const fb = await fileGet(w.up.id);
        if (fb && w.up.kind === "docx") { content[7].push({ bytes: fb, title: weekTitle(w, ms) }); continue; }
        if (fb && w.up.kind === "pdf") { content[7].push({ pages: await pdfPageImages(fb), title: weekTitle(w, ms) }); continue; }
        missing.push(w.up.name);
        if (!hasW(w)) continue;
      }
      content[7].push({ bytes: await toBytes(await weeklyDocx(WF.map((k) => w[k] || ""), logo, ms)), title: weekTitle(w, ms) });
    }
    btn.textContent = "⏳ Menggabungkan…";
    const ev = evForPortfolio(ms), evidence = {};
    for (const [n, list] of Object.entries(ev)) evidence[n] = list.map(({ r, caption }) => ({ bytes: b64ToBytes(r.img), w: r.w, h: r.h, caption }));
    const blob = await portfolioDocx({ lang: ms ? "ms" : "en", info: D.info, ticks: D.ticks, evidence }, content);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `e-Portfolio_${ms ? "BM" : "BI"}_${(D.info.name || "pelajar").replace(/\W+/g, "_")}.docx`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    logAct("pf", "w", "Word"); $("#pfMsg").textContent = "Portfolio Word dimuat turun. Bila Word bertanya untuk mengemas kini medan, klik Yes supaya nombor halaman isi kandungan diisi." + (missing.length ? ` Fail tidak dijumpai: ${missing.join(", ")}.` : "");
  } catch (err) { console.error(err); alert("Portfolio gagal dijana: " + (err?.message || err)); }
  finally { btn.disabled = false; btn.textContent = old; }
}
// one html2pdf render, returned as PDF bytes
async function htmlPdfBytes(html, { doc = true, margin = [12, 10, 12, 10], width = "190mm" } = {}) {
  const holder = document.createElement("div");
  holder.style.cssText = `position:absolute;left:-10000px;top:0;width:${width};background:#fff`;
  holder.innerHTML = doc ? `<div id="doc">${html}</div>` : `<div class="pfpage" style="color:#000;background:#fff"><style>.pfpage p,.pfpage span,.pfpage table,.pfpage td,.pfpage div{background:transparent;box-shadow:none;border-radius:0}</style>${html}</div>`;
  if (doc) { fixImgSizes(holder.firstChild); pdfFlow(holder.firstChild); }
  document.body.appendChild(holder);
  try {
    await Promise.all([...holder.querySelectorAll("img")].map((im) => im.decode().catch(() => {})));
    const w = html2pdf().set({
      margin, image: { type: "jpeg", quality: 0.95 },
      html2canvas: { scale: 2, backgroundColor: "#ffffff", useCORS: true },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      pagebreak: { mode: ["css", "legacy"], avoid: doc ? [] : ["tr", ".r-title", ".pf-fig"] },
    }).from(holder.firstChild);
    return await (doc ? w.toContainer().then(pdfPaginate) : w).outputPdf("arraybuffer");
  } finally { holder.remove(); }
}
function dailyDoc(j, ms) {
  const L = ms ? WL.ms : WL.en;
  return `<div class="r-kod">PGDT HPGD4606</div>${logoHtml("v3")}
  <div class="r-ftitle" style="margin-bottom:2px">${ms ? "Jurnal Refleksi Harian" : "Daily Reflective Journal"}</div>
  <table class="r-wj"><thead><tr>${L.map((x) => `<th>${x}</th>`).join("")}</tr></thead>
  <tbody><tr>${j.map((v) => `<td>${esc(v).replace(/\n/g, "<br>")}</td>`).join("")}</tr></tbody></table>`;
}
function weeklyDocOf(w, ms) {
  const L = ms ? WL.ms : WL.en;
  return `<div class="r-kod">PGDT HPGD4606</div>${logoHtml("v3")}
  <div class="r-ftitle" style="margin-bottom:2px">${ms ? "Jurnal Refleksi Mingguan" : "Weekly Reflective Journal"}</div>
  <table class="r-wj"><thead><tr>${L.map((x) => `<th>${x}</th>`).join("")}</tr></thead>
  <tbody><tr>${WF.map((k) => `<td>${esc(w[k] || "").replace(/\n/g, "<br>")}</td>`).join("")}</tr></tbody></table>`;
}
const SKEL = { margin: [15, 25.4, 17.5, 25.4], width: "159.2mm", doc: false }; // the OUM portfolio template's page margins
function tocHtml(entries, ms) {
  const row = (e) => `<div style="display:flex;align-items:baseline;font:${e.lvl === 2 ? "italic " : ""}11pt Arial,Helvetica,sans-serif;margin:0 0 ${e.lvl === 2 ? 2 : 6}pt ${e.lvl ? 28.35 : 0}pt">
    <span style="width:28.35pt;flex:none">${e.no || ""}</span><span>${esc(e.title)}</span><span style="flex:1;border-bottom:1.2pt dotted #000;margin:0 3pt 3pt"></span><span>${e.page}</span></div>`;
  return `<div style="height:11pt"></div>${entries.map(row).join("")}`;
}
async function pfPdf(e) {
  const btn = e.currentTarget, old = btn.textContent;
  btn.disabled = true;
  try {
    pfSaveInfo();
    const D = pfData(), ms = $("#pf_lang").value === "ms";
    const S = skeletonHtml({ lang: ms ? "ms" : "en", info: D.info, ticks: D.ticks });
    const evs = evForPortfolio(ms);
    // parts in order; the table of content (part 1) is drawn last, once page numbers are known
    const parts = [{ html: S.front, o: SKEL }, { toc: true }];
    const toc = [];
    const docsFor = {
      2: D.att.length ? [{ html: attendDoc(ms) }] : [],
      5: D.h.filter((it) => !it.upOnly || it.up).map((it) => (it.up ? { up: it, html: it.upOnly ? "" : rphHtml(it), title: rphTitle(it, ms) } : { html: rphHtml(it), title: rphTitle(it, ms) })),
      6: D.daily.map((it) => {
        const html = hasJ(it) ? dailyDoc(JK.map((k) => it.d.jurnal[k] || ""), ms) : "";
        return it.jup ? { up: { up: it.jup, upOnly: !hasJ(it) }, html, title: rphTitle(it, ms) } : { html, title: rphTitle(it, ms) };
      }),
      7: D.weekly.map((w) => (w.up ? { up: { up: w.up, upOnly: !hasW(w) }, html: hasW(w) ? weeklyDocOf(w, ms) : "", title: weekTitle(w, ms) } : { html: weeklyDocOf(w, ms), title: weekTitle(w, ms) })),
    };
    S.titles.forEach((t, i) => {
      const n = i + 1;
      const sec = { lvl: 0, no: `${n}.`, title: t.title, part: n === 1 ? 1 : parts.length };
      toc.push(sec);
      t.subs.forEach((s, j) => toc.push({ lvl: 1, no: `${n}.${j + 1}`, title: s, part: sec.part }));
      if (n === 1) return;
      parts.push({ html: S.heads[i] + evFigHtml(evs[n] || []), o: SKEL });
      for (const d of docsFor[n] || []) {
        if (d.title) toc.push({ lvl: 2, title: d.title, part: parts.length });
        parts.push({ html: d.html, up: d.up, o: {} });
      }
    });
    const bytes = [];
    for (let i = 0; i < parts.length; i++) {
      if (parts[i].toc) continue;
      btn.textContent = `⏳ PDF ${i + 1}/${parts.length}…`;
      const pu = parts[i].up;
      if (pu) {
        const fb = await fileGet(pu.up.id).catch(() => null);
        if (fb && pu.up.kind === "pdf") { bytes[i] = fb; continue; }
        if (fb) { bytes[i] = await docxPdfBytes(fb); continue; }
        if (pu.upOnly) { bytes[i] = await htmlPdfBytes(`<p>${esc(pu.up.name)}</p>`, parts[i].o); continue; }
      }
      bytes[i] = await htmlPdfBytes(parts[i].html, parts[i].o);
    }
    const counts = await Promise.all(bytes.map(async (b) => (b ? (await PDFDocument.load(b, { ignoreEncryption: true })).getPageCount() : 0)));
    let tocPages = 1;
    for (let round = 0; round < 3; round++) {
      counts[1] = tocPages;
      const start = []; let pg = 1;
      for (let i = 0; i < parts.length; i++) { start[i] = pg; pg += counts[i]; }
      toc.forEach((t) => (t.page = start[t.part]));
      bytes[1] = await htmlPdfBytes(S.heads[0] + tocHtml(toc, ms), SKEL);
      const n = (await PDFDocument.load(bytes[1])).getPageCount();
      if (n === tocPages) break;
      tocPages = n;
    }
    btn.textContent = "⏳ Menggabungkan…";
    const out = await PDFDocument.create();
    for (const b of bytes) {
      const src = await PDFDocument.load(b, { ignoreEncryption: true });
      for (const pgx of await out.copyPages(src, src.getPageIndices())) out.addPage(pgx);
    }
    const blob = new Blob([await out.save()], { type: "application/pdf" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `e-Portfolio_${ms ? "BM" : "BI"}_${(D.info.name || "pelajar").replace(/\W+/g, "_")}.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    logAct("pf", "p", "PDF"); $("#pfMsg").textContent = `Portfolio PDF dimuat turun (${out.getPageCount()} halaman).`;
  } catch (err) { console.error(err); alert("PDF portfolio gagal dijana: " + (err?.message || err)); }
  finally { btn.disabled = false; btn.textContent = old; }
}
function initPortfolio() {
  $("#pfList").addEventListener("change", (e) => {
    const c = e.target.closest("[data-pf]"); if (!c) return;
    const p = loadJ(PKEY, {}); p.done = p.done || {}; p.done[c.dataset.pf] = c.checked;
    saveJ(PKEY, p); renderPortfolio();
  });
  $("#v-portfolio .pfinfo").addEventListener("input", pfSaveInfo);
  $("#pf_lang").onchange = pfSaveInfo;
  $("#pfWord").onclick = pfWord;
  $("#pfPdf").onclick = pfPdf;
}

// ---------- Backup ----------
const BKEYS = [HKEY, LS.logo, "rph_logo_ar", LS.kod, "rph_uname", LS.model, "rph_gaya", "rph_avatar", AKEY, AIKEY, WKEY, PKEY, TT_KEY, KL_KEY, RJ_KEY, RPT_KEY, RPT_LOGO, LOG];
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
  $("#backupMsg").textContent = `Backup ${n} RPH dimuat turun.`;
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
      // merge attendance (by id) and weekly journals (by week)
      for (const [k, key] of [[AKEY, "id"], [WKEY, "week"], [RPT_KEY, "id"], [LOG, "id"]]) {
        if (data.items[k] == null) continue;
        const have2 = loadJ(k, []), seen = new Set(have2.map((x) => x[key]));
        saveJ(k, [...have2, ...JSON.parse(data.items[k]).filter((x) => !seen.has(x[key]))]);
      }
      for (const k of BKEYS) if (![HKEY, AKEY, WKEY, RPT_KEY, LOG].includes(k) && data.items[k] != null && localStorage.getItem(k) == null) localStorage.setItem(k, data.items[k]);
      logoAR = Number(localStorage.getItem("rph_logo_ar")) || logoAR;
      $("#backupMsg").textContent = `${merged.length - have.length} RPH dipulihkan (jumlah ${merged.length}).`;
      initSettings();
    } catch {
      $("#backupMsg").textContent = "Fail ini bukan backup Apps Praktikum.";
    }
  };
  r.readAsText(file);
}

// Eye button to show / hide what is typed in password boxes
function initPwEyes() {
  const EYE = `<svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>`;
  const SHUT = `<svg viewBox="0 0 24 24"><path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.6 9.6 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>`;
  document.querySelectorAll('input[type="password"]').forEach((inp) => {
    const wrap = document.createElement("span"); wrap.className = "pwwrap";
    inp.before(wrap); wrap.appendChild(inp);
    const b = document.createElement("button");
    b.type = "button"; b.className = "pweye"; b.innerHTML = EYE; b.setAttribute("aria-label", "Tunjuk password");
    b.onclick = (e) => {
      e.preventDefault();
      const show = inp.type === "password";
      inp.type = show ? "text" : "password";
      b.innerHTML = show ? SHUT : EYE;
      b.setAttribute("aria-label", show ? "Sembunyi password" : "Tunjuk password");
      inp.focus();
    };
    wrap.appendChild(b);
  });
}

// ---------- Profile card (read only) ----------
let profPw = null, profEdit = false;
const PROF = [["name", "Nama penuh", "a"], ["id", "No. Matrik", "a"], ["phone", "No. Telefon", "p", "tel"], ["email", "E-mel", "p", "email"], ["school", "Sekolah", "a"], ["centre", "Pusat Pembelajaran", "p"], ["semester", "Semester", "p"], ["start", "Tarikh mula praktikum", "a", "date"]];
async function renderProfile() {
  renderAvatar();
  $("#pAvatar").innerHTML = $("#avatarBox").innerHTML;
  const i = attInfo(), pf = loadJ(PKEY, {}), u = cloud.cloudUser?.();
  const val = (f) => (f[2] === "a" ? i[f[0]] : pf[f[0]]) || "";
  $("#pName").textContent = i.name || "Guru Pelatih";
  $("#pRole").textContent = u ? (cloud.isAdmin() ? "Pentadbir / Pensyarah" : "Guru Pelatih") : "Belum log masuk";
  let html;
  if (profEdit) {
    html = PROF.map((f) => `<dt><label for="pe_${f[0]}">${esc(f[1])}</label></dt><dd><input id="pe_${f[0]}" type="${f[3] || "text"}" value="${esc(val(f))}"></dd>`).join("");
  } else {
    html = PROF.filter((f) => f[0] !== "name").map((f) => `<dt>${esc(f[1])}</dt><dd>${esc((f[3] === "date" && val(f) ? dmy(val(f)) : val(f)) || "—")}</dd>`).join("");
  }
  html += `<dt>Username</dt><dd>${esc((u && cloud.displayId(u)) || "—")}${profEdit ? ` <span class="note">(tidak boleh diubah)</span>` : ""}</dd>`;
  if (u && cloud.isAdmin()) html += `<dt>Password</dt><dd><span class="note">Akaun pentadbir: password anda tidak disimpan dalam apps (ia password yang anda tetapkan di Firebase).</span></dd>`;
  if (u && cloud.restricted() && !cloud.isAdmin()) html += `<dt>Password</dt><dd><span id="pPw">${profPw ? "••••••••" : "…"}</span>${profPw ? `<button type="button" class="pweye" id="pPwEye" aria-label="Tunjuk password">👁</button>` : ""}${profEdit ? ` <span class="note">(tidak boleh diubah)</span>` : ""}</dd>`;
  if (cloud.myExpiry()) html += `<dt>Tempoh guna</dt><dd>${uiLang() === "en" ? `Until ${dayGB(cloud.myExpiry())} (${daysLeft()} days left)` : `Hingga ${dayGB(cloud.myExpiry())} (${daysLeft()} hari lagi)`}</dd>`;
  $("#pInfo").innerHTML = html;
  $("#pEdit").hidden = profEdit; $("#pSaveRow").hidden = !profEdit;
  if (u && cloud.restricted() && !cloud.isAdmin() && !profPw) {
    profPw = await cloud.myIssuedPassword();
    if (profPw) renderProfile(); else if ($("#pPw")) $("#pPw").textContent = "— (tanya pensyarah anda)";
  }
}
function saveProfile() {
  const ai = loadJ(AIKEY, {}), pf = loadJ(PKEY, {});
  for (const f of PROF) { const v = $("#pe_" + f[0]).value.trim(); (f[2] === "a" ? ai : pf)[f[0]] = v; }
  if (!saveJ(AIKEY, ai) || !saveJ(PKEY, pf)) return;
  for (const k of ["name", "id", "school", "start"]) if ($("#ai_" + k)) $("#ai_" + k).value = ai[k] || "";
  profEdit = false; renderProfile();
  $("#pMsg").textContent = "Profil disimpan ✓"; logAct("profil");
}
document.addEventListener("click", (e) => {
  if (e.target.closest("#pPwEye")) { const s = $("#pPw"); s.textContent = s.textContent === profPw ? "••••••••" : profPw; }
  if (e.target.closest("#pEdit")) { profEdit = true; $("#pMsg").textContent = ""; renderProfile(); $("#pe_name")?.focus(); }
  if (e.target.closest("#pCancel")) { profEdit = false; $("#pMsg").textContent = ""; renderProfile(); }
  if (e.target.closest("#pSave")) saveProfile();
  if (e.target.closest("#pAvatar")) $("#avatarIn").click();
});

function init() {
  initPwEyes();
  try { localStorage.removeItem(LS.key); } catch {} // API-key mode removed: forget any stored key
  initFx();
  try { $("#gaya").value = localStorage.getItem("rph_gaya") || ""; } catch {}
  $("#gaya").addEventListener("input", () => { try { localStorage.setItem("rph_gaya", $("#gaya").value); } catch {} });
  $("#gayaUpBtn").onclick = () => $("#gayaUp").click();
  $("#gayaUp").onchange = async (e) => {
    const file = e.target.files[0]; e.target.value = ""; if (!file) return;
    const msg = $("#gayaMsg"); msg.textContent = "Membaca fail…";
    try {
      let text = await fileText(file);
      text = text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
      if (text.length < 40) throw new Error("Tiada teks yang boleh dibaca dalam fail ini (mungkin PDF imbasan/gambar).");
      // A long sample makes the prompt heavy and the AI slow, so keep about 3,000 characters.
      const MAX = 3000, cut = text.length > MAX;
      if (cut) { text = text.slice(0, MAX); text = text.slice(0, Math.max(text.lastIndexOf("\n"), text.lastIndexOf(". ") + 1, 2000)); }
      $("#gaya").value = text;
      $("#gaya").dispatchEvent(new Event("input"));
      msg.textContent = `✓ Teks daripada "${file.name}" dimasukkan${cut ? " (bahagian awal sahaja, supaya AI tidak lambat)" : ""}. Semak dan buang bahagian yang tidak berkaitan.`;
    } catch (err) { msg.textContent = "Ralat: " + err.message; }
  };
  { const l = localStorage.getItem(LS.logo); if (l) measureLogo(l); }
  initSteps();
  initSettings();
  initDskp();
  $("#form").onsubmit = (e) => { e.preventDefault(); $("#copyPrompt").click(); };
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
      if (lastParseCut) setStatus("Siap, tetapi jawapan AI nampak terpotong: ada langkah yang kosong. Taip \"teruskan\" di AI dan tampal semula jawapan penuh, atau isi sendiri dengan menekan teks dalam RPH.", "err");
      else setStatus("Siap!", "ok");
    } catch (err) { setStatus("Ralat: " + err.message + " Jika ralat berterusan, tekan ↺ Cipta Semula dan mula semula.", "err"); }
  };
  // "Cipta Semula": clear the form and the AI answer (two taps, so nothing is lost by accident).
  // Clears everything in step 2 (DSKP picker, all fields, style sample); keeps only the chosen format and length.
  let resetT;
  const resetCreate = (e) => {
    const btn = e.currentTarget;
    if (!btn.dataset.confirm) {
      btn.dataset.confirm = "1"; btn.textContent = "Tekan sekali lagi untuk kosongkan";
      clearTimeout(resetT); resetT = setTimeout(() => { delete btn.dataset.confirm; btn.textContent = "↺ Cipta Semula"; }, 4000);
      return;
    }
    clearTimeout(resetT); delete btn.dataset.confirm; btn.textContent = "↺ Cipta Semula";
    for (const id of FIELDS) {
      if (id === "format" || id === "bahasa" || id === "panjang") continue;
      const el = $("#" + id); if (el) el.value = el.defaultValue || "";
    }
    try { localStorage.removeItem("rph_gaya"); } catch {}
    if ($("#gayaUp")) $("#gayaUp").value = "";
    if ($("#gayaMsg")) $("#gayaMsg").textContent = "";
    // DSKP picker back to "— pilih —" (its change handler empties the other boxes)
    const dk = $("#dk_mp"); if (dk) { dk.value = ""; dk.onchange?.(); }
    STEPS.forEach((st) => { const el = $("#min_" + st.key); if (el) { el.value = el.defaultValue || st.minit; el.dispatchEvent(new Event("input", { bubbles: true })); } });
    $("#refleksi").checked = false;
    $("#pasted").value = ""; $("#promptBox").value = ""; $("#promptBox").hidden = true;
    $("#kg").dispatchEvent(new Event("input"));
    setStatus("Borang dikosongkan. Isi semula maklumat, tekan Salin prompt dan buka chat baharu di AI.", "ok");
    $("#form").scrollIntoView({ behavior: "smooth", block: "start" });
  };
  $("#resetCreate").onclick = resetCreate;
  if ($("#resetCreateTop")) $("#resetCreateTop").onclick = resetCreate;
  // V2 (2026) comes in an English (v3) and a Bahasa Melayu (v2) version
  const syncLang = () => {
    const v = $("#format").value;
    if (v === "v3") $("#bahasa").value = "en"; else if (v === "v2") $("#bahasa").value = "ms";
    $("#bahasa").disabled = v === "v3" || v === "v2";
    $("#bahasa").title = $("#bahasa").disabled ? "Bahasa ditetapkan oleh format yang dipilih" : "";
  };
  $("#format").addEventListener("change", syncLang); syncLang();
  $("#fmtCards").innerHTML = FMT_CARDS.map(([v, t, d]) => `<button type="button" class="fmtcard" data-fmt="${v}"><img src="${THUMBS[v]}" alt="Contoh ${esc(t)}" loading="lazy"><span class="tick">✓ Dipilih</span><b>${esc(t)}</b><small>${esc(d)}</small></button>`).join("");
  const markFmt = () => document.querySelectorAll("#fmtCards .fmtcard").forEach((c) => c.classList.toggle("on", c.dataset.fmt === $("#format").value));
  $("#fmtCards").onclick = (e) => { const c = e.target.closest("[data-fmt]"); if (!c) return; $("#format").value = c.dataset.fmt; $("#format").dispatchEvent(new Event("change")); };
  $("#format").addEventListener("change", markFmt); markFmt();
  $("#lenCards").innerHTML = LEN_CARDS.map(([v, t, d]) => `<button type="button" class="fmtcard" data-len="${v}"><span class="tick">✓ Dipilih</span><b>${esc(t)}</b><small>${esc(d)}</small></button>`).join("");
  const markLen = () => document.querySelectorAll("#lenCards .fmtcard").forEach((c) => { const on = c.dataset.len === $("#panjang").value; c.classList.toggle("on", on); c.setAttribute("aria-pressed", on); });
  $("#lenCards").onclick = (e) => { const c = e.target.closest("[data-len]"); if (!c) return; $("#panjang").value = c.dataset.len; $("#panjang").dispatchEvent(new Event("change")); };
  $("#panjang").addEventListener("change", markLen); markLen();
  $("#word").onclick = exportWord;
  $("#pdf").onclick = exportPdf;
  $("#print").onclick = () => {
    try { window.print(); } catch { alert("Cetakan disekat di sini. Guna butang Muat turun PDF."); }
  };

  initAttend();
  initWeekly();
  initPortfolio();
  initEvidenceUi();
  initClassroom(show);
  initRujukan();
  initVideo();
  initGame();
  initRpt();
  initUploads();
  initJList();
  initViews(); initWeekFeed(); initSideMenu(); initNoti();
  initI18n();
  // Form languages follow the app's language until the user picks one
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".langBtn")) return;
    renderStorage(); renderWeekFeed();
    $("#a_lang").value = attMs() ? "ms" : "en";
    if (!wLangPick && !loadJ(WKEY, []).some((x) => x.week === $("#w_week").value)) { $("#w_lang").value = uiLang(); wLabels(); }
  });
  initCloudUi();
  initDrive();
}

// ---------- Google Drive (each student's own Drive) ----------
function toDrive(file, cat) {
  if (drive.connected() && drive.state().auto) drive.save(file, file.name, cat);
}
function initDrive() {
  if (!drive.configured()) return;
  drive.hookDownloads();
  $("#driveTile").hidden = false;
  drive.onChange(() => { if (!$("#v-drive").hidden) renderDrive(); });
  $("#driveBox").addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const en = uiLang() === "en", m = (t, err) => { $("#drMsg").textContent = t; $("#drMsg").className = "note" + (err ? " err" : ""); };
    if (b.id === "drConnect") {
      b.disabled = true; m(en ? "⏳ Waiting for Google…" : "⏳ Menunggu Google…");
      try { await drive.connect(); renderDrive(); }
      catch (er) { m("⚠ " + (er.message || er), true); b.disabled = false; }
    }
    if (b.id === "drOff") {
      if (b.dataset.sure) { drive.disconnect(); renderDrive(); }
      else { b.dataset.sure = 1; b.textContent = en ? "Press again to disconnect" : "Tekan sekali lagi untuk putuskan"; }
    }
    if (b.id === "drAll") {
      b.disabled = true;
      try {
        await drive.refresh();
        {
          const jobs = [];
          for (const it of loadH()) { if (it.up) jobs.push([it.up, "rph"]); if (it.jup) jobs.push([it.jup, "jurnal"]); }
          for (const w of loadJ(WKEY, [])) if (w.up) jobs.push([w.up, "mingguan"]);
          if (!jobs.length) m(en ? "You have not uploaded any of your own files yet." : "Anda belum memuat naik fail sendiri.");
          let ok = 0;
          for (const [up, cat] of jobs) {
            m(`⏳ ${ok + 1}/${jobs.length}…`);
            const bytes = await fileGet(up.id);
            if (!bytes) continue;
            const r = await drive.save(new Blob([bytes], { type: up.kind === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), up.name, cat);
            if (r) ok++; else break;
          }
          if (jobs.length) m(en ? `${ok} of ${jobs.length} files saved to Drive.` : `${ok} daripada ${jobs.length} fail disimpan ke Drive.`);
        }
      } catch (er) { m("⚠ " + (er.message || er), true); }
      b.disabled = false;
    }
  });
  $("#driveBox").addEventListener("change", (e) => {
    if (e.target.id === "drAuto") drive.setPref({ auto: e.target.checked });
    if (e.target.id === "drOnly") drive.setPref({ only: e.target.checked });
  });
}
function renderDrive() {
  const box = $("#driveBox"), en = uiLang() === "en";
  if (!drive.configured()) { box.innerHTML = `<p class="note">${en ? "Google Drive saving is not set up yet." : "Simpanan Google Drive belum disediakan."}</p>`; return; }
  const s = drive.state();
  if (!drive.connected()) {
    box.innerHTML = `<p>${en ? "Keep every lesson plan, journal, attendance form and e-Portfolio in <b>your own Google Drive</b>, neatly sorted in an <b>Apps Praktikum</b> folder." : "Simpan semua RPH, jurnal, borang kehadiran dan e-Portfolio dalam <b>Google Drive anda sendiri</b>, tersusun dalam folder <b>Apps Praktikum</b>."}</p>
      <ol class="note" style="padding-left:20px;line-height:1.6">
        <li>${en ? "Press <b>Connect Google Drive</b>." : "Tekan <b>Sambung Google Drive</b>."}</li>
        <li>${en ? "Choose your Google account and press <b>Allow</b> (once only)." : "Pilih akaun Google anda dan tekan <b>Benarkan</b> (sekali sahaja)."}</li>
        <li>${en ? "From then on, every Word/PDF you download is also saved in the right folder." : "Selepas itu, setiap Word/PDF yang anda muat turun turut disimpan dalam folder yang betul."}</li>
      </ol>
      <div class="row"><button type="button" class="gbtn primary" id="drConnect">☁ ${en ? "Connect Google Drive" : "Sambung Google Drive"}</button></div>
      <p class="note">🔒 ${en ? "The app can only see the files it saves itself, not anything else in your Drive." : "Apps hanya boleh melihat fail yang disimpannya sendiri, bukan fail lain dalam Drive anda."}</p>
      <p class="note" id="drMsg" aria-live="polite"></p>`;
    return;
  }
  const log = s.log || [];
  box.innerHTML = `<p style="margin-top:0">✅ ${en ? "Connected to" : "Disambung ke"} <b>${esc(s.email)}</b></p>
    <div class="row"><a class="btnlike teal" href="${drive.folderUrl()}" target="_blank" rel="noopener">📂 ${en ? "Open the Apps Praktikum folder" : "Buka folder Apps Praktikum"}</a></div>
    <div class="dfold">${drive.CATS.map(([k, bm, eng]) => `<a href="${drive.folderUrl(k) || drive.folderUrl()}" target="_blank" rel="noopener">📁 ${esc(en ? eng : bm)}</a>`).join("")}</div>
    <label class="dopt"><input type="checkbox" id="drAuto" ${s.auto ? "checked" : ""}> <span>${en ? "Automatically save a copy in Drive every time I download a Word/PDF, upload my own file or add an evidence photo" : "Simpan salinan dalam Drive secara automatik setiap kali saya muat turun Word/PDF, muat naik fail sendiri atau tambah gambar evidens"}</span></label>
    <label class="dopt"><input type="checkbox" id="drOnly" ${s.only ? "checked" : ""} ${s.auto ? "" : "disabled"}> <span>${en ? "Save to Drive only (do not download to this device)" : "Simpan ke Drive sahaja (tidak dimuat turun ke peranti ini)"}</span></label>
    <div class="row">
      <button type="button" class="sun" id="drAll">${en ? "Save all my uploaded files to Drive" : "Simpan semua fail yang saya muat naik ke Drive"}</button>
    </div>
    <p class="note" id="drMsg" aria-live="polite"></p>
    <h3 style="margin:16px 0 4px">${en ? "Recently saved" : "Baru disimpan"}</h3>
    ${log.length ? `<ul class="dlog">${log.map((x) => `<li><a href="${esc(x.l || drive.folderUrl(x.c))}" target="_blank" rel="noopener">${esc(x.n)}</a><span class="note">${new Date(x.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span></li>`).join("")}</ul>`
      : `<p class="note">${en ? "Nothing yet. Download any Word or PDF from the app and it will appear here." : "Belum ada. Muat turun mana-mana Word atau PDF dari apps dan ia akan muncul di sini."}</p>`}
    <div class="row" style="margin-top:14px"><button type="button" class="pink" id="drOff">${en ? "Disconnect Google Drive" : "Putuskan sambungan Google Drive"}</button></div>`;
}

// ---------- Notifications (🔔) ----------
// Work reminders and progress are worked out from the user's own data; announcements
// come from the admin through Firestore (notis/{id}). The red dot shows only for items
// the user has not seen yet (ids kept in rph_noti_seen on this device).
const NSEEN = "rph_noti_seen", NCACHE = "rph_notis_cache";
let notiAnn = loadJ(NCACHE, []);
function buildNoti() {
  const en = uiLang() === "en", out = [];
  const h = loadH(), att = loadJ(AKEY, []), wl = loadJ(WKEY, []);
  const now = new Date(), today = iso(now), dow = now.getDay();
  const rn = (it) => `${it.f.mp || ""} ${it.f.tahun || ""}${it.f.topik ? ": " + it.f.topik : ""}`.trim();
  for (const a of notiAnn) out.push({ id: "an:" + a.id, kind: "an", ic: "📢", t: a.t, sub: a.at ? new Date(a.at).toLocaleDateString(en ? "en-GB" : "ms-MY", { day: "numeric", month: "long", year: "numeric" }) : "", aid: a.id });
  if (dow >= 1 && dow <= 5 && !att.some((r) => r.date === today)) out.push({ id: "att:" + today, ic: "🕒", t: en ? "Today's attendance not recorded yet" : "Kehadiran hari ini belum direkod", act: "attend" });
  // Next school day in the timetable: classes without an RPH yet
  try {
    const tt = loadJ(TT_KEY, null);
    if (tt && tt.cells && Object.keys(tt.cells).length) {
      const days = tt.days || [1, 2, 3, 4, 5];
      const d = new Date(now); for (let i = 0; i < 7; i++) { d.setDate(d.getDate() + 1); if (days.includes(d.getDay())) break; }
      const ds = iso(d), dn = d.getDay();
      const lbl = d.toLocaleDateString(en ? "en-GB" : "ms-MY", { weekday: "long", day: "numeric", month: "short" });
      const seen = new Set();
      for (const [k, c] of Object.entries(tt.cells)) {
        if (!k.startsWith(dn + "_") || !c?.mp) continue;
        const key = (c.mp + "|" + (c.kls || "")).toLowerCase(); if (seen.has(key)) continue; seen.add(key);
        const has = h.some((it) => rphDay(it) === ds && (it.f.mp || "").toLowerCase().includes(c.mp.toLowerCase().slice(0, 4)));
        if (!has) out.push({ id: `rph:${ds}:${key}`, ic: "📝", t: (en ? "Lesson plan not created yet: " : "RPH belum dibuat: ") + `${c.mp}${c.kls ? " " + c.kls : ""}`, sub: lbl, act: "create" });
      }
    }
  } catch {}
  // Daily journals still empty for lessons in the last 14 days
  const from = new Date(now); from.setDate(from.getDate() - 14);
  for (const it of h) { const ds = rphDay(it); if (ds && ds < today && ds >= iso(from) && !it.jurnalSaved) out.push({ id: "jr:" + it.id, ic: "💭", t: (en ? "Daily Journal not written yet: " : "Jurnal Harian belum ditulis: ") + rn(it), sub: dmy(ds), act: "journal:" + it.id }); }
  const sp = cloud.storage();
  if (sp?.limit && sp.used / sp.limit >= 0.8) {
    const full = sp.used / sp.limit >= 0.99, m = `${mb(sp.used)} / ${mb(sp.limit).replace(".0", "")} MB`;
    out.push({ id: "ruang:" + (full ? "penuh" : "hampir"), ic: "💾", t: full ? (en ? "Storage is full. Delete some old photos or files" : "Ruang simpanan penuh. Padam beberapa gambar atau fail lama") : (en ? "Storage is almost full" : "Ruang simpanan hampir penuh"), sub: m, act: "evidence" });
  }
  const left = daysLeft();
  if (left != null && left <= 30) out.push({ id: "tempoh:" + (left <= 7 ? 7 : 30), ic: "⏳", t: en ? `Your access ends in ${left} day(s). Download your work first` : `Tempoh guna apps tinggal ${left} hari. Muat turun kerja anda dahulu`, sub: dayGB(cloud.myExpiry()), act: "portfolio" });
  const monS = iso(monday(now));
  if ((dow >= 4 || dow === 0) && !wl.some((w) => w.week === monS && (hasW(w) || w.up))) out.push({ id: "wk:" + monS, ic: "📅", t: en ? "This week's Weekly Journal is not done yet" : "Jurnal Mingguan minggu ini belum siap", act: "weekly:" + monS });
  return out;
}
function notiSeen() { return new Set(loadJ(NSEEN, [])); }
function notiDot() {
  const seen = notiSeen();
  $("#bellBtn")?.classList.toggle("has-new", buildNoti().some((x) => !seen.has(x.id)));
}
function renderNoti() {
  const en = uiLang() === "en", items = buildNoti(), seen = notiSeen();
  const att = loadJ(AKEY, []);
  let tot = 0, teach = 0; for (const r of att) { tot += hrs(r.tin, r.tout); teach += r.teach || 0; }
  const pct = Math.min(100, Math.round((tot / 240) * 100));
  const ann = items.filter((x) => x.kind === "an"), rem = items.filter((x) => x.kind !== "an");
  const it = (x) => `<div class="nt ${x.kind === "an" ? "an" : ""} ${seen.has(x.id) ? "" : "new"}" ${x.act ? `data-nact="${esc(x.act)}" role="button" tabindex="0"` : ""}><span class="ic">${x.ic}</span><span>${esc(x.t)}${x.sub ? `<small>${esc(x.sub)}</small>` : ""}</span>${x.aid && cloud.isAdmin() ? `<button type="button" class="del" data-ndel="${esc(x.aid)}" title="${en ? "Delete" : "Padam"}">🗑</button>` : ""}</div>`;
  $("#notiBody").innerHTML =
    (ann.length ? `<p class="sm-h">${en ? "Announcements" : "Pengumuman"}</p>` + ann.map(it).join("") : "") +
    `<p class="sm-h">${en ? "Reminders" : "Peringatan kerja"}</p>` +
    (rem.length ? rem.map(it).join("") : `<div class="nempty">✅ ${en ? "All caught up. Nothing pending." : "Semua beres. Tiada kerja tertunggak."}</div>`) +
    `<p class="sm-h">${en ? "Practicum progress" : "Kemajuan praktikum"}</p>
     <div class="nprog" data-nact="attend" role="button" tabindex="0">⏱ ${en ? "Practicum hours" : "Jam praktikum"}: <b>${fmtH(tot)} / 240</b> (${pct}%)<div class="nbar"><i style="width:${pct}%"></i></div><small class="note">${en ? "Teaching" : "Mengajar"}: ${fmtH(teach)} / 50 ${en ? "h" : "jam"} · RPH: ${loadH().length}</small></div>`;
  $("#notiAdmin").hidden = !cloud.isAdmin();
}
async function refreshAnn() {
  const r = await cloud.listNotis();
  if (r) { notiAnn = r.map(({ id, t, at }) => ({ id, t, at })); saveJ(NCACHE, notiAnn); }
  notiDot();
  if (!$("#notiPanel").hidden) renderNoti();
}
function initNoti() {
  const P = $("#notiPanel"), btn = $("#bellBtn");
  const open = () => {
    renderNoti();
    P.hidden = false; requestAnimationFrame(() => P.classList.add("open"));
    // Everything shown now counts as seen (the yellow highlight stays until next time)
    saveJ(NSEEN, [...new Set([...loadJ(NSEEN, []), ...buildNoti().map((x) => x.id)])].slice(-400));
    btn.classList.remove("has-new");
    P.querySelector(".sm-x").focus();
  };
  const close = () => { if (P.hidden) return; P.classList.remove("open"); setTimeout(() => { P.hidden = true; }, 220); };
  btn.onclick = open;
  P.addEventListener("click", async (e) => {
    if (e.target.closest("[data-nclose]")) return close();
    const del = e.target.closest("[data-ndel]");
    if (del) {
      if (!del.dataset.confirm) { del.dataset.confirm = "1"; del.textContent = uiLang() === "en" ? "Delete?" : "Padam?"; return; }
      const r = await cloud.delNotis(del.dataset.ndel);
      if (!r.ok) { $("#notiMsg").textContent = r.msg; return; }
      return refreshAnn();
    }
    const a = e.target.closest("[data-nact]");
    if (a) { close(); feedAct(a.dataset.nact); }
  });
  P.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.dataset?.nact) e.target.click(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  window.addEventListener("popstate", close);
  $("#notiSend").onclick = async () => {
    const t = $("#notiText").value.trim(); if (!t) return;
    $("#notiMsg").textContent = "…";
    const r = await cloud.addNotis(t);
    if (!r.ok) { $("#notiMsg").textContent = r.msg; return; }
    $("#notiText").value = ""; $("#notiMsg").textContent = uiLang() === "en" ? "Announcement sent ✓" : "Notis dihantar ✓";
    await refreshAnn();
  };
  notiDot();
  setInterval(notiDot, 5 * 60 * 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { notiDot(); refreshAnn(); } });
}

// ---------- Side menu (☰) ----------
function initSideMenu() {
  const sm = $("#sideMenu"), btn = $("#menuBtn");
  let outT;
  const open = () => {
    const cur = location.hash.slice(1) || "home";
    sm.querySelectorAll("[data-sm]").forEach((b) => b.classList.toggle("on", b.dataset.sm === cur && !b.dataset.smto));
    sm.querySelector('[data-sm="drive"]').hidden = !drive.configured();
    $("#smAdmin").hidden = !cloud.isAdmin();
    $("#smLogout").hidden = !$("#acctIn") || $("#acctIn").hidden;
    sm.hidden = false; btn.setAttribute("aria-expanded", "true");
    requestAnimationFrame(() => sm.classList.add("open"));
    sm.querySelector(".sm-x").focus();
  };
  const close = () => {
    if (sm.hidden) return;
    sm.classList.remove("open"); btn.setAttribute("aria-expanded", "false");
    setTimeout(() => { sm.hidden = true; }, 220);
  };
  btn.onclick = open;
  sm.addEventListener("click", (e) => {
    if (e.target.closest("[data-smclose]")) return close();
    const b = e.target.closest("[data-sm]");
    if (!b) return;
    close();
    const to = b.dataset.smto;
    if ((location.hash.slice(1) || "home") !== b.dataset.sm) show(b.dataset.sm);
    if (to) setTimeout(() => document.querySelector(to)?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  window.addEventListener("popstate", close);
  // Get the newest version without touching saved data (localStorage / IndexedDB stay).
  $("#smReload").onclick = async (e) => {
    e.currentTarget.lastChild.textContent = "Sedang refresh…";
    try {
      const regs = (await navigator.serviceWorker?.getRegistrations?.()) || [];
      await Promise.all(regs.map((r) => r.update().catch(() => {})));
      if (window.caches) for (const k of await caches.keys()) if (k.startsWith("apps-praktikum")) await caches.delete(k);
    } catch {}
    location.reload();
  };
  $("#smLogout").onclick = (e) => {
    const b = e.currentTarget;
    if (!b.dataset.confirm) {
      b.dataset.confirm = "1"; b.lastChild.textContent = "Tekan lagi untuk log keluar";
      clearTimeout(outT); outT = setTimeout(() => { delete b.dataset.confirm; b.lastChild.textContent = "Log keluar"; }, 4000);
      return;
    }
    clearTimeout(outT); delete b.dataset.confirm; b.lastChild.textContent = "Log keluar";
    close(); show("settings"); $("#cLogout")?.click();
  };
}

// ---------- Terms & consent ----------
// Asked once per account, right after the first sign-in; the record is kept in the cloud
// (users/{uid}/consent/v{n}). Raise TERMS_V when the terms change so everyone is asked again.
const TERMS_KEY = "rph_terms", TERMS_V = 2; // 2: 6-month access period
let termsUid = null; // account already checked in this visit
const termsCached = (uid) => { try { const t = JSON.parse(localStorage.getItem(TERMS_KEY)); return t?.uid === uid && t.v >= TERMS_V; } catch { return false; } };
const termsCache = (uid) => { try { localStorage.setItem(TERMS_KEY, JSON.stringify({ uid, v: TERMS_V })); } catch {} };
function showTerms(ask) {
  $("#termsAgree").hidden = $("#termsGo").hidden = $("#termsNo").hidden = !ask;
  $("#termsClose").hidden = ask;
  $("#termsChk").checked = false; $("#termsGo").disabled = true; $("#termsMsg").textContent = "";
  $("#terms").hidden = false; $("#terms").scrollTop = 0;
}
async function checkTerms(user) {
  if (!user) {
    if (termsUid && !$("#termsGo").hidden) $("#terms").hidden = true;
    termsUid = null;
    return;
  }
  if (termsUid === user.uid || !cloud.restricted() || cloud.isAdmin()) return;
  termsUid = user.uid;
  if (termsCached(user.uid)) return;
  let ok;
  try { ok = await cloud.hasConsent(TERMS_V); }
  catch { if (termsUid === user.uid) termsUid = null; return; } // offline: ask when the connection is back
  if (termsUid !== user.uid) return;
  if (ok) termsCache(user.uid); else showTerms(true);
}
function initTerms() {
  $("#termsChk").onchange = (e) => { $("#termsGo").disabled = !e.target.checked; };
  $("#termsGo").onclick = async () => {
    if (!$("#termsChk").checked) return;
    const uid = termsUid;
    $("#termsGo").disabled = true; $("#termsMsg").textContent = "Menyimpan…";
    const r = await cloud.saveConsent(TERMS_V, uiLang());
    if (termsUid !== uid) return;
    if (!r.ok) { $("#termsMsg").textContent = "Persetujuan tidak dapat disimpan. Semak sambungan internet dan cuba lagi."; $("#termsGo").disabled = !$("#termsChk").checked; return; }
    termsCache(uid);
    $("#terms").hidden = true;
  };
  $("#termsNo").onclick = () => $("#cLogout").click();
  $("#termsClose").onclick = () => { $("#terms").hidden = true; };
  $("#gateTerms").onclick = (e) => { e.preventDefault(); showTerms(false); };
  $("#smTerms").onclick = () => showTerms(false);
}

// ---------- Cloud account & sync ----------
function onCloudRemote() {
  notiDot();
  logoAR = Number(localStorage.getItem("rph_logo_ar")) || logoAR;
  const v = location.hash.slice(1) || "home";
  const a = document.activeElement;
  if (a && a.matches?.("input,textarea,select,[contenteditable]") && a.closest("#v-" + v)) return; // don't disturb typing
  if (v === "home" || v === "list") renderLists();
  if (v === "home") { renderHomeTop(); renderHomeTT(); }
  if (v === "journal") { fillJournal(); renderJList(); }
  if (v === "rujukan") renderRujukan();
  if (v === "rpt") renderRpt();
  if (v === "attend") { const info = attInfo(); for (const k of ["name", "id", "school", "start"]) $("#ai_" + k).value = info[k] || ""; renderAttend(); }
  if (v === "weekly") { wLoad(); renderWeeklyList(); }
  if (v === "portfolio") renderPortfolio();
  if (v === "evidence") renderEvidence();
  if (v === "timetable") showTimetable();
  if (v === "classes") showClasses();
  if (v === "settings") { $("#uname").value = localStorage.getItem("rph_uname") || ""; }
}
function cloudMsg(t, err) {
  for (const id of ["#cloudMsg", "#gateMsg"]) { $(id).textContent = t || ""; $(id).className = "note" + (err ? " err" : ""); }
}
let wantAdmin = false; // opened the admin link before logging in
let annLoaded = false;
function onCloudStatus({ state, msg, user }) {
  if (!user) { profPw = null; annLoaded = false; }
  if (user && state === "ok" && !annLoaded) { annLoaded = true; refreshAnn(); }
  if (state === "out") { notiAnn = []; try { localStorage.removeItem(NCACHE); } catch {} notiDot(); }
  if (location.hash === "#settings" && (state === "ok" || state === "out")) renderProfile();
  const chip = $("#cloudChip"), on = !!user, lock = cloud.restricted() && !on;
  chip.hidden = state === "off" || cloud.restricted();
  $("#cloudPanel").hidden = state === "off";
  // Login gate when only admin-created accounts may use the app
  document.body.classList.toggle("locked", lock);
  $("#gate").hidden = !lock;
  checkTerms(user);
  renderTempoh();
  if (lock && $("#acctOut").parentNode !== $("#gateSlot")) $("#gateSlot").appendChild($("#acctOut"));
  if (!lock && $("#acctOut").parentNode === $("#gateSlot")) $("#acctIn").before($("#acctOut"));
  document.querySelectorAll(".openOnly").forEach((el) => (el.hidden = cloud.restricted()));
  $("#cHintOpen").hidden = cloud.restricted();
  $("#acctOut").hidden = on || state === "loading"; $("#acctIn").hidden = !on;
  $("#cAdmin").hidden = !cloud.isAdmin();
  // Students keep the password the lecturer gave them (the lecturer's list stays correct).
  $("#acctIn details").hidden = cloud.restricted() && !cloud.isAdmin();
  if (user) $("#cWho").textContent = cloud.displayId(user) || "akaun anda";
  const T = { loading: "☁ Menyemak akaun…", out: "☁ Log masuk untuk sync telefon & laptop", denied: "☁ Log masuk untuk sync telefon & laptop", syncing: "☁ Sync…", ok: "☁ Sync ✓", warn: "☁ Sync ✓ (ada item terlalu besar)", error: "⚠ Sync gagal" };
  chip.textContent = T[state] || "";
  chip.className = "cloudChip" + (state === "ok" ? " ok" : state === "error" ? " err" : "");
  if (state === "loading") cloudMsg(lock ? "Memuatkan…" : "");
  else if (state === "out" && $("#gateMsg").textContent === "Memuatkan…") cloudMsg("");
  else if (state === "error" || state === "warn" || state === "denied") cloudMsg(msg, state !== "warn");
  else if (on) cloudMsg(state === "ok" ? "Semua data sudah sync ✓" : state === "syncing" ? "Sync…" : "");
  if (!on && state !== "loading" && location.hash === "#admin") { wantAdmin = true; show("home"); }
  if (wantAdmin && cloud.isAdmin()) { wantAdmin = false; show("admin"); }
  if (cloud.isAdmin() && location.hash === "#admin" && state === "ok" && !$("#sList table")) renderAdmin();
}
// ---------- Access period ----------
const dayGB = (t) => new Date(t).toLocaleDateString("en-GB");
const daysTo = (t) => Math.max(0, Math.round((new Date(t).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5));
const daysLeft = () => { const t = cloud.myExpiry(); return t ? daysTo(t) : null; };
function renderTempoh() {
  const n = daysLeft(), en = uiLang() === "en", box = $("#tempoh"), show = n != null && n <= 30;
  box.hidden = !show;
  if (!show) return;
  box.className = "tempoh" + (n <= 7 ? " full" : "");
  box.innerHTML = en ? `<b>⏳ Your access ends on ${dayGB(cloud.myExpiry())} (${n} day(s) left)</b><p>Download your e-Portfolio, Word files and Backup before that date. To continue, contact Nur Anis Ariffin.</p>`
    : `<b>⏳ Tempoh guna apps tamat pada ${dayGB(cloud.myExpiry())} (tinggal ${n} hari)</b><p>Muat turun e-Portfolio, fail Word dan Backup sebelum tarikh itu. Untuk sambung, hubungi Nur Anis Ariffin.</p>`;
}
// ---------- Storage space ----------
const mb = (n) => (n / 1048576).toFixed(n >= 104857600 ? 0 : 1);
function renderStorage() {
  const s = cloud.storage(), en = uiLang() === "en";
  for (const box of document.querySelectorAll(".ruang")) {
    box.hidden = !s;
    if (!s) continue;
    const p = s.limit ? Math.min(100, (s.used / s.limit) * 100) : 0, lv = !s.limit ? "" : p >= 99 ? "full" : p >= 80 ? "warn" : "";
    box.className = "ruang " + lv;
    box.innerHTML = `<b>💾 ${en ? "Storage" : "Ruang simpanan"}: ${mb(s.used)} MB${s.limit ? ` / ${mb(s.limit).replace(".0", "")} MB` : ""}</b>`
      + (s.limit ? `<div class="rbar"><i style="width:${p.toFixed(1)}%"></i></div>` : "")
      + (lv === "full" ? `<p>${en ? "⛔ Full. Delete some old photos or files to add new ones. Everything already saved is safe." : "⛔ Sudah penuh. Padam beberapa gambar atau fail lama untuk menambah yang baharu. Semua yang telah disimpan masih selamat."}</p>`
        : lv === "warn" ? `<p>${en ? `⚠️ Almost full. ${mb(s.limit - s.used)} MB left.` : `⚠️ Hampir penuh. Tinggal ${mb(s.limit - s.used)} MB lagi.`}</p>` : "")
      + (s.refused ? `<p>${en ? `⚠️ ${s.refused} item(s) are only on this device because the space is full. Do not log out before making room.` : `⚠️ ${s.refused} item hanya ada dalam peranti ini kerana ruang penuh. Jangan log keluar sebelum mengosongkan ruang.`}</p>` : "")
      + `<small class="note">${en ? "Counts photos and uploaded files. Lesson plans and journals you type are not counted." : "Dikira: gambar dan fail yang dimuat naik. RPH dan jurnal yang ditaip tidak dikira."}</small>`;
  }
  notiDot();
}
// Admin: space used by everyone, against the 1 GB that Firebase gives for free.
function adminStorage(list, use) {
  if (!use) return "";
  const FREE = 1024 ** 3, total = use.reduce((a, x) => a + x.n, 0), p = (total / FREE) * 100;
  const known = new Set(use.map((x) => x.e)), mails = new Set(list.map((x) => x.email)), wait = list.filter((x) => !known.has(x.email)).length;
  const gone = use.filter((x) => !mails.has(x.e) && x.e !== cloud.cloudUser()?.email?.toLowerCase()).reduce((a, x) => a + x.n, 0);
  return `<div class="ruang ${p >= 95 ? "full" : p >= 70 ? "warn" : ""}"><b>💾 Ruang semua pelajar: ${mb(total)} MB / 1 GB percuma (${p.toFixed(p < 10 ? 1 : 0)}%)</b><div class="rbar"><i style="width:${Math.min(100, p).toFixed(1)}%"></i></div>`
    + (p >= 70 ? `<p>⚠️ Ruang percuma hampir habis. Masa untuk naik taraf Firebase (bayar ikut guna).</p>` : "")
    + `<small class="note">Had setiap pelajar: ${mb(cloud.QUOTA).replace(".0", "")} MB. Dikira: gambar dan fail, tidak termasuk teks RPH dan jurnal.${wait ? ` ${wait} pelajar belum dikira kerana belum membuka versi baharu apps.` : ""}${gone ? ` Termasuk ${mb(gone)} MB daripada akaun yang telah dipadam.` : ""}</small></div>`;
}
async function renderAdmin() {
  if (!cloud.isAdmin()) return;
  const box = $("#sList");
  try {
    const [list, agreed, use] = await Promise.all([cloud.listStudents(), cloud.listConsents().catch(() => null), cloud.listUsage().catch(() => null)]);
    const uz = (x) => { const r = use.find((y) => y.e === x.email); return r ? `${mb(r.n)} MB` : "—"; };
    $("#sRuang").innerHTML = adminStorage(list, use);
    // null: rules not updated yet
    const agr = (x) => { const t = agreed?.[x.email]; return t ? new Date(t).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" }) : "Belum"; };
    const now = Date.now(), over = (x) => { const t = cloud.expiryOf(x); return !!t && now > t; };
    const tam = (x) => { const t = cloud.expiryOf(x); return `<td class="tamat ${over(x) ? "tm0" : t && daysTo(t) <= 30 ? "tm1" : ""}" data-tm="${esc(x.email)}" data-exp="${t || 0}">${t ? `${dayGB(t)}<small>${over(x) ? "Sudah tamat" : `${daysTo(t)} hari lagi`}</small>` : "Tiada had"}<button type="button" data-tmed="1">✏️ Ubah</button></td>`; };
    box.innerHTML = list.length ? `<table class="stu"><thead><tr><th>Nama</th><th>Username</th><th>Password</th><th>Tarikh dicipta</th><th>Tamat</th>${use ? "<th>Ruang</th>" : ""}${agreed ? "<th>Setuju terma</th>" : ""}<th>Status</th><th></th></tr></thead><tbody>${list.map((x) =>
      `<tr class="${x.active === false ? "off" : ""}"><td>${esc(x.name || "")}</td><td>${esc(x.username || x.email)}</td><td>${x.pw ? `<button type="button" class="pwbtn" data-pw="${esc(x.pw)}">••••••</button> <button type="button" class="pwbtn" data-cp="${esc(x.pw)}" title="Salin password">📋</button>` : "—"}</td><td>${x.at ? new Date(x.at).toLocaleDateString("en-GB") : "—"}</td>${tam(x)}${use ? `<td>${uz(x)}</td>` : ""}${agreed ? `<td>${agr(x)}</td>` : ""}<td>${x.active === false ? "Disekat" : over(x) ? "Tamat" : "Aktif"}</td><td><button type="button" data-stu="${esc(x.email)}" data-on="${x.active === false ? 1 : 0}">${x.active === false ? "Aktifkan" : "Sekat"}</button> <button type="button" data-sdel="${esc(x.email)}" title="Padam akaun">🗑</button></td></tr>`).join("")}</tbody></table><p class="note">${list.filter((x) => x.active !== false && !over(x)).length} akaun aktif.</p>`
      : `<div class="empty">Belum ada akaun pelajar.</div>`;
  } catch (e) { box.innerHTML = `<div class="empty">Tidak dapat memuatkan senarai. Semak sambungan internet.</div>`; }
}
function initCloudUi() {
  initTerms();
  const msg = cloudMsg;
  const busy = async (btn, fn) => { btn.disabled = true; try { const r = await fn(); if (r && !r.ok) msg(r.msg, true); return r; } finally { btn.disabled = false; } };
  const creds = () => [$("#cEmail").value, $("#cPass").value];
  $("#cLogin").onclick = (e) => busy(e.currentTarget, () => cloud.loginEmail(...creds()));
  $("#cRegister").onclick = (e) => busy(e.currentTarget, async () => {
    const r = await cloud.registerEmail(...creds());
    if (r.ok) msg("Akaun didaftarkan. Data peranti ini sedang dimuat naik ke awan.");
    return r;
  });
  $("#cGoogle").onclick = (e) => busy(e.currentTarget, () => cloud.loginGoogle());
  $("#cReset").onclick = (e) => {
    if (!$("#cEmail").value.trim()) { msg("Isi emel anda dahulu, kemudian tekan Lupa password.", true); return; }
    busy(e.currentTarget, async () => { const r = await cloud.resetPassword($("#cEmail").value); if (r.ok) msg("Pautan tukar password telah dihantar ke emel anda. Semak juga folder Spam."); return r; });
  };
  $("#cSync").onclick = () => cloud.syncNow();
  $("#cLogout").onclick = (e) => busy(e.currentTarget, async () => {
    // Logging out clears this device, so photos and files must reach the cloud first.
    if (navigator.onLine) await Promise.race([Promise.all([evFlush(), filesFlush(), classroomReady(), games.flush(), videoReady()]), new Promise((ok) => setTimeout(ok, 20000))]);
    const left = evPending() + filesPending() + classroomPending() + games.pending() + videos.pending();
    if (left && cloud.restricted() && !confirm(uiLang() === "en" ? `${left} photo(s), file(s), game(s) or video project(s) have not reached your account yet and will be lost if you log out now. Log out anyway?` : `${left} gambar, fail, game atau projek video belum sampai ke akaun anda dan akan hilang jika anda log keluar sekarang. Log keluar juga?`)) return { ok: true, stay: true };
    const r = await cloud.logout(); if (r.ok && !r.stay) { $("#cPass").value = ""; msg("Anda telah log keluar. Data masih ada dalam peranti ini."); } return r; });
  $("#pSave").onclick = (e) => busy(e.currentTarget, async () => {
    const r = await cloud.changePassword($("#pOld").value, $("#pNew").value);
    if (r.ok) { $("#pOld").value = $("#pNew").value = ""; msg("Password ditukar ✓"); }
    return r;
  });
  $("#sGen").onclick = () => { const c = "abcdefghjkmnpqrstuvwxyz23456789"; $("#sPass").value = Array.from(crypto.getRandomValues(new Uint32Array(8)), (n) => c[n % c.length]).join(""); };
  $("#sAdd").onclick = (e) => busy(e.currentTarget, async () => {
    const u = $("#sUser").value.trim().toLowerCase(), p = $("#sPass").value;
    if (!u || p.length < 6) { $("#sMsg").textContent = "Isi username dan password (sekurang-kurangnya 6 aksara)."; return; }
    $("#sMsg").textContent = "Mencipta…";
    const r = await cloud.createStudent(u, p, $("#sName").value);
    if (!r.ok) { $("#sMsg").textContent = r.msg; return; }
    $("#sMsg").textContent = r.existed ? `Akaun ${u} sudah wujud dan kini diaktifkan. Passwordnya kekal yang lama.` : `Akaun dicipta ✓ Beri pelajar: username ${u}, password ${p}`;
    $("#sName").value = $("#sUser").value = $("#sPass").value = "";
    renderAdmin();
  });
  $("#sCsv").onclick = (e) => busy(e.currentTarget, async () => {
    let list;
    try { list = await cloud.listStudents(); } catch { $("#sMsg").textContent = "Tidak dapat memuatkan senarai. Semak sambungan internet."; return; }
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const d2 = (t) => { if (!t) return ""; const d = new Date(t); return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`; };
    const rows = [["Bil", "Nama", "Username", "Password", "Status", "Tarikh dicipta", "Tarikh tamat"], ...list.map((x, i) => [i + 1, x.name || "", x.username || x.email, x.pw || "", x.active === false ? "Disekat" : cloud.expiryOf(x) && Date.now() > cloud.expiryOf(x) ? "Tamat" : "Aktif", d2(x.at), d2(cloud.expiryOf(x)) || "Tiada had"])];
    const csv = "\ufeff" + rows.map((r) => r.map(q).join(",")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = `senarai-akaun-pelajar-${iso(new Date())}.csv`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    $("#sMsg").textContent = `Senarai ${list.length} pelajar dimuat turun. Simpan fail ini di tempat selamat kerana ada password.`;
  });
  $("#sList").addEventListener("click", async (e) => {
    const cp = e.target.closest("[data-cp]");
    if (cp) {
      const t = cp.dataset.cp;
      try { await navigator.clipboard.writeText(t); }
      catch { const ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); } catch {} ta.remove(); }
      cp.textContent = "✓"; $("#sMsg").textContent = "Password disalin ✓ Tampal (paste) dalam mesej kepada pelajar.";
      setTimeout(() => { if (cp.isConnected) cp.textContent = "📋"; }, 1500);
      return;
    }
    const pw = e.target.closest("[data-pw]");
    if (pw) { const on = pw.textContent === pw.dataset.pw; pw.textContent = on ? "••••••" : pw.dataset.pw; return; }
    const del = e.target.closest("[data-sdel]");
    if (del) {
      if (!del.dataset.confirm) { del.dataset.confirm = "1"; del.textContent = "Padam?"; setTimeout(() => { if (del.isConnected) { delete del.dataset.confirm; del.textContent = "🗑"; } }, 3000); return; }
      del.disabled = true;
      const r = await cloud.deleteStudent(del.dataset.sdel);
      const u = del.dataset.sdel.split("@")[0];
      $("#sMsg").textContent = !r.ok ? r.msg : r.full ? `Akaun ${u} dipadam. Username ini boleh dicipta semula.` : `Akaun ${u} dibuang dari senarai dan tidak boleh log masuk lagi.`;
      renderAdmin();
      return;
    }
    const td = e.target.closest("[data-tm]");
    if (td) {
      const cur = Number(td.dataset.exp);
      if (e.target.closest("[data-tmed]")) {
        td.innerHTML = `<input type="date" value="${iso(new Date(cur || cloud.addMonths(Date.now(), cloud.PERIOD_MONTHS)))}"><button type="button" data-tms="d">Simpan</button><button type="button" data-tms="6">+${cloud.PERIOD_MONTHS} bulan</button><button type="button" data-tms="s2" title="6 bulan dari ${dayGB(cloud.SEM2_START)}">Sem 2</button><button type="button" data-tms="0">Tiada had</button><button type="button" data-tms="x">Batal</button>`;
        return;
      }
      const s = e.target.closest("[data-tms]")?.dataset.tms; if (!s) return;
      if (s === "x") return renderAdmin();
      const day = td.querySelector("input").value;
      if (s === "d" && !day) return;
      // A renewal continues from the current end date, or from today if it has already passed.
      const exp = s === "0" ? 0 : s === "s2" ? cloud.addMonths(cloud.SEM2_START, cloud.PERIOD_MONTHS) : s === "6" ? cloud.addMonths(Math.max(cur, Date.now()), cloud.PERIOD_MONTHS) : new Date(day + "T23:59:59.999").getTime();
      const r = await cloud.setStudentExpiry(td.dataset.tm, exp, s === "s2"), u = td.dataset.tm.split("@")[0];
      $("#sMsg").textContent = !r.ok ? r.msg : exp ? `Akaun ${u} boleh digunakan hingga ${dayGB(exp)}.` : `Akaun ${u} kini tiada had tempoh.`;
      renderAdmin();
      return;
    }
    const b = e.target.closest("[data-stu]"); if (!b) return;
    b.disabled = true;
    const r = await cloud.setStudentActive(b.dataset.stu, b.dataset.on === "1");
    if (!r.ok) $("#sMsg").textContent = r.msg;
    renderAdmin();
  });
  $("#cPass").addEventListener("keydown", (e) => { if (e.key === "Enter") $("#cLogin").click(); });
  cloud.initCloud({
    histKey: HKEY,
    kvKeys: [LS.logo, "rph_logo_ar", LS.kod, "rph_uname", LS.model, "rph_gaya", "rph_avatar", AKEY, AIKEY, WKEY, PKEY, TT_KEY, KL_KEY, RJ_KEY, RPT_KEY, RPT_LOGO, LOG],
    union: { [LOG]: mergeLog },
    mergeBy: { [AKEY]: "id", [WKEY]: "week", [RPT_KEY]: "id" },
    onRemote: onCloudRemote,
    onStatus: onCloudStatus,
    onUsage: renderStorage,
    onEvidence: (ch) => evApplyRemote(ch),
    onSaved: (list) => { games.remote(list.filter((x) => x.kind === "game")); videos.remote(list.filter((x) => x.kind === "video")); },
    onReady: () => { evFlush(); filesFlush(); classroomReady(); games.flush(); videos.flush(); },
    onWipe: () => { evClear().then(loadEv); filesClear(); classroomWipe(); gameWipe(); videoWipe(); drive.disconnect(); },
  });
}

if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}

// exposed for testing
window.__rph = { freePrompt, render, getForm, STEPS, parsePasted, attendDoc, weeklyDoc, htmlToDocx };
init();
