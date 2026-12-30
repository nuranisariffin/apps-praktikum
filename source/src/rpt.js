// RPT (Rancangan Pengajaran Tahunan 2027): the teacher picks Kumpulan A or B, a subject and a level;
// weeks and holidays come from rpt-cal.js, standards from the app's own DSKP. No AI is needed.
// Only what the teacher types is stored (edits by cell), so a saved RPT stays small and syncs as text.
import KPM from "./logo-kpm.png"; // built in at the owner's request (2026-12-30)
import DSKP from "./dskp.json";
import DSKP_EN from "./dskp_en.json";
import { GROUPS, YEAR, calendar, dm, label, notes, spread } from "./rpt-cal.js";
import { rptDocx } from "./rpt-word.js";
import { addDict, uiLang } from "./i18n.js";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

export const PKEY = "rph_rpt", LKEY = "rph_rpt_logo"; // saved plans; own logo in place of the KPM one (one for all plans)
// Kurikulum Persekolahan 2027 replaces KSSR/KSSM in these levels from January 2027 (SPI KPM Bil. 7/2026).
const NEW_2027 = ["Tahun 1", "Tingkatan 1"];
const SUBJ_EN = { Sains: "Science", Matematik: "Mathematics", "Bahasa Melayu": "Bahasa Melayu", "Pendidikan Islam": "Islamic Education" };
const HEAD = {
  ms: ["MINGGU", "TEMA / TAJUK", "STANDARD KANDUNGAN", "STANDARD PEMBELAJARAN", "OBJEKTIF", "CADANGAN AKTIVITI", "CATATAN"],
  en: ["WEEK", "THEME / TOPIC", "CONTENT STANDARD", "LEARNING STANDARD", "OBJECTIVES", "SUGGESTED ACTIVITIES", "NOTES"],
};

addDict({
  "RPT 2027": "Yearly Plan 2027", "RPT": "Yearly Plan",
  "Rancangan Pengajaran Tahunan ikut kalendar sekolah negeri anda. Minggu, cuti dan SK/SP disusun sendiri oleh apps, tanpa AI.": "A yearly plan that follows your state's school calendar. The app fills in the weeks, holidays and standards by itself, without AI.",
  "Pilih kumpulan negeri": "Choose your state group", "Minggu Ahad hingga Khamis": "Sunday to Thursday week", "Minggu Isnin hingga Jumaat": "Monday to Friday week", "✓ Dipilih": "✓ Selected",
  "Pilih subjek dan tahun": "Choose subject and level", "Bahasa RPT": "Plan language", "Tulisan SK/SP": "Script for the standards",
  "Tahun 1 dan Tingkatan 1 belum boleh dipilih kerana mulai 2027 kedua-duanya menggunakan Kurikulum Persekolahan 2027, dan dokumen kurikulum baharu itu belum ada dalam apps.": "Year 1 and Form 1 cannot be chosen yet: from 2027 they use the new 2027 School Curriculum, and those curriculum documents are not in the app yet.",
  "Maklumat pada muka depan": "Details on the cover", "Nama guru": "Teacher's name", "Kelas": "Class", "Sekolah": "School", "cth. 4 Bestari": "e.g. 4 Bestari",
  "Minggu ulang kaji dan peperiksaan ialah minggu terakhir persekolahan yang tiada tajuk baharu. Contohnya, jika pilih 2, dua minggu terakhir ditulis “Ulang kaji dan pentaksiran akhir tahun”, dan semua tajuk DSKP disusun supaya habis sebelum itu.": "Revision and exam weeks are the last school weeks with no new topics. For example, if you choose 2, the last two weeks say “Revision and year-end assessment”, and all DSKP topics are arranged to finish before then.",
  "Pilih 0 jika mahu mengajar hingga minggu terakhir. Lebih besar nombornya, lebih padat tajuk pada minggu lain. Ikut takwim peperiksaan sekolah anda. Selepas menukar nombor, tekan Jana RPT semula.": "Choose 0 to teach until the last week. The bigger the number, the more topics in the other weeks. Follow your school's exam calendar. After changing the number, tap Make the plan again.",
  "Minggu ulang kaji dan peperiksaan di hujung tahun": "Revision and exam weeks at the end of the year",
  "Jana RPT": "Make the plan", "Kemas kini RPT": "Update the plan", "RPT saya": "My yearly plans", "Belum ada RPT. Isi pilihan di atas dan tekan Jana RPT.": "No yearly plan yet. Fill in the choices above and tap Make the plan.",
  "Logo KPM sudah siap dalam RPT, di muka depan dan di atas jadual. Tukar hanya jika mahu guna logo sekolah.": "The KPM logo is already in the plan, on the cover and above the table. Change it only if you want to use your school logo.",
  "📤 Tukar kepada logo sekolah": "📤 Change to school logo", "Guna semula logo KPM": "Use the KPM logo again", "Gambar ini tidak dapat dibuka. Cuba fail PNG atau JPG.": "This picture could not be opened. Try a PNG or JPG file.",
  "Semak dan sunting": "Check and edit", "Klik pada mana-mana teks dalam jadual untuk menyuntingnya. Perubahan disimpan sendiri. Agihan minggu dan cadangan aktiviti ialah draf: semak dengan ketua panitia, dan tambah cuti negeri atau program sekolah dalam lajur Catatan.": "Click any text in the table to edit it. Changes are saved by themselves. The weekly split and the activities are drafts: check them with your head of panel, and add state holidays or school events in the Notes column.",
  "↺ Pulihkan teks asal": "↺ Restore original text", "Tekan lagi untuk pulihkan": "Tap again to restore", "＋ RPT baharu": "＋ New plan",
  "Pilih Kumpulan A atau Kumpulan B dahulu.": "Choose Kumpulan A or Kumpulan B first.", "Pilih subjek dan tahun dahulu.": "Choose the subject and level first.",
  "RPT siap. Semak di bawah.": "The plan is ready. Check it below.", "⏳ Menjana PDF…": "⏳ Making PDF…", "PDF gagal dijana. Cuba muat turun Word.": "The PDF could not be made. Try the Word file.", "Fail Word gagal dijana.": "The Word file could not be made.",
  "Pratonton": "Preview", "Buka": "Open",
});

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const loadJ = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const load = () => { const a = loadJ(PKEY, []); return Array.isArray(a) ? a : []; };
const store = (a) => localStorage.setItem(PKEY, JSON.stringify(a));
const title = (s) => String(s || "").toLowerCase().replace(/(^|[\s(\-/])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
const lower1 = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const lvlEn = (l) => l.replace("Tahun", "Year").replace("Tingkatan", "Form");
const isArab = (s) => /[؀-ۿ]/.test(s);

const hasEn = (mp, th) => !!DSKP_EN[mp]?.[th];
const onlyEn = (mp, th) => !!DSKP[mp]?.[th]?.en;
const isEn = (c) => c.lang === "en" && hasEn(c.mp, c.th) || onlyEn(c.mp, c.th);
const source = (c) => (c.lang === "en" && DSKP_EN[c.mp]?.[c.th]) || DSKP[c.mp]?.[c.th];

// ---------- suggested activities (own wording, picked by what the standard asks pupils to do) ----------
const OPEN = {
  ms: ["Guru bersoal jawab untuk menyemak pengetahuan sedia ada murid.", "Murid memerhati gambar atau objek dan berkongsi idea awal.", "Murid menonton klip pendek dan menyatakan perkara yang menarik.", "Guru mengaitkan tajuk dengan pengalaman harian murid."],
  en: ["Teacher asks questions to check what pupils already know.", "Pupils look at a picture or an object and share first ideas.", "Pupils watch a short clip and say what they noticed.", "Teacher links the topic to pupils' daily life."],
};
const CLOSE = {
  ms: ["Murid menjawab kuiz ringkas; guru merekod tahap penguasaan.", "Murid membuat rumusan dalam peta minda.", "Murid menyiapkan lembaran kerja mengikut aras.", "Murid membentangkan hasil dan memberi maklum balas rakan."],
  en: ["Pupils answer a short quiz; teacher records mastery levels.", "Pupils sum up the lesson in a mind map.", "Pupils complete a worksheet at their level.", "Pupils present their work and give peer feedback."],
};
// [pattern on the standard, activity in BM, activity in English]
const DO = [
  [/eksperimen|penyiasatan|menyiasat|experiment|investigat/i, "Murid menjalankan penyiasatan dalam kumpulan kecil dan merekod dapatan.", "Pupils carry out an investigation in small groups and record the results."],
  [/reka cipta|mereka|membina model|projek|design|build|project/i, "Murid merancang dan membina hasil dalam kumpulan, kemudian menambah baik hasil itu.", "Pupils plan and build a product in groups, then improve it."],
  [/menyelesaikan|masalah|solve|problem/i, "Murid menyelesaikan masalah berperingkat secara berpasangan dan menerangkan langkah kerja.", "Pupils solve graded problems in pairs and explain their steps."],
  [/hafaz|menghafaz|حفظ/i, "Murid mengulang bacaan bersama pasangan dan memperdengarkan hafazan kepada guru.", "Pupils repeat the recitation with a partner and recite it to the teacher."],
  [/tajwid|surah|hadis|ayat al|recit/i, "Guru memperdengarkan bacaan contoh; murid mengikuti bacaan dan membetulkan bacaan rakan.", "Teacher models the recitation; pupils follow and correct one another."],
  [/mendengar|bertutur|berbincang|berbual|bercerita|menceritakan|listen|speak/i, "Murid berbincang dan bertutur dalam kumpulan berdasarkan situasi yang diberikan.", "Pupils discuss and speak in groups about a given situation."],
  [/membaca|bacaan|read/i, "Murid membaca petikan secara mekanis dan mentalis, kemudian mengenal pasti isi penting.", "Pupils read a passage aloud and silently, then pick out the main points."],
  [/menulis|mencatat|menghasilkan penulisan|imlak|write/i, "Murid menulis draf, menyemak bersama rakan dan menulis semula dengan pembetulan.", "Pupils write a draft, check it with a friend and rewrite it."],
  [/lagu|pantun|sajak|syair|melafazkan|menyanyi|melakonkan|dialog|song|poem|act out/i, "Murid melafazkan atau melakonkan bahan sastera dengan intonasi yang sesuai.", "Pupils recite or act out the text with suitable intonation."],
  [/menghitung|mengira|menambah|menolak|mendarab|membahagi|menentukan nilai|calculat|add|subtract|multiply|divide/i, "Guru menunjukkan contoh pengiraan; murid berlatih dengan bahan konkrit dan kad soalan.", "Teacher works through an example; pupils practise with concrete materials and question cards.", "Matematik"],
  [/mengukur|menimbang|menyukat|melukis|graf|carta|measure|draw|graph|chart/i, "Murid mengukur, melukis atau mempersembahkan data, kemudian membandingkan hasil dengan rakan.", "Pupils measure, draw or present data, then compare results with a friend."],
  [/mengelas|membanding|membeza|classif|compar|contrast/i, "Murid mengelaskan contoh dalam jadual dan menerangkan persamaan serta perbezaan.", "Pupils sort examples in a table and explain similarities and differences."],
  [/menaakul|menganalisis|mewajarkan|menilai|merumus|menjana idea|mencerakin|reason|analys|justif|evaluat|conclude|generate/i, "Murid membincangkan soalan KBAT dalam kumpulan dan memberi alasan bagi jawapan.", "Pupils discuss a higher-order question in groups and justify their answers."],
  [/mengamalkan|menghayati|beradab|istiqamah|practise|appreciate/i, "Murid melakukan simulasi amalan dan membincangkan cara mengamalkannya setiap hari.", "Pupils act out the practice and discuss how to do it every day."],
];
const ANY = ["Murid meneroka maklumat dalam kumpulan dan berkongsi dapatan melalui jelajah galeri.", "Pupils explore the information in groups and share it in a gallery walk."];
function activities(sps, n, en, mp) {
  const L = en ? "en" : "ms", mid = [];
  for (const p of sps) {
    const hit = DO.find(([re, , , only]) => (!only || only === mp) && re.test(p.r || p.x)) || [0, ...ANY], t = hit[en ? 2 : 1];
    if (!mid.includes(t)) mid.push(t);
  }
  return [OPEN[L][n % 4], ...mid.slice(0, 2), CLOSE[L][(n + (n >> 2)) % 4]].map((x, i) => `${i + 1}. ${x}`).join("\n");
}

// ---------- the plan ----------
// Subjects whose strands are taught side by side get one row per strand in a week.
function lanes(c, t) {
  if (c.mp === "Bahasa Melayu") return t.map((_, i) => [i]);
  if (c.mp !== "Pendidikan Islam") return [t.map((_, i) => i)];
  const jawi = t.findIndex((x) => /^جاوي/.test(x[1]) || /^jawi/i.test(x[3] || ""));
  const rest = t.map((_, i) => i).filter((i) => i && i !== jawi);
  return [[0], rest, ...(jawi > 0 ? [[jawi]] : [])];
}
const objective = (x) => x.replace(/^\(\w+\)\s*/, "").split(/:\s|\s\(i\)/)[0].split(/(?<=\p{L}{3})\.\s/u)[0].replace(/[\s.:;,]+$/, "") + ".";

export function buildPlan(c) {
  const en = isEn(c), doc = source(c), rumi = !!doc.rumi && c.tul === "rumi";
  const cal = calendar(c.k), weeks = cal.filter((w) => w.wk).length, rev = Math.min(6, Math.max(0, Number(c.rev) || 0));
  const W = weeks - 1 - rev, name = (a, r) => (rumi && r ? r : a);
  const topic = (i) => { const t = doc.t[i]; return `${t[0]}.0 ${isArab(name(t[1], t[3])) ? name(t[1], t[3]) : title(name(t[1], t[3]) || (en ? "Topic " : "Tajuk ") + t[0])}`; };
  const plans = lanes(c, doc.t).map((ix) => spread(ix.flatMap((ti) => doc.t[ti][2].flatMap((s, ki) => s[2].map((p) => ({ t: ti, k: ki, n: p[0], x: name(p[1], p[2]), r: p[2] || "" })))), W));
  const rows = [];
  for (const w of cal) {
    const dates = `${dm(w.from)} – ${dm(w.to)}`;
    if (w.hol) { rows.push({ t: "hol", id: "h" + dm(w.from), dates, text: label(w.hol, en) }); continue; }
    const base = { id: "w" + w.wk, wk: "M" + w.wk, dates, cat: notes(w, en).join("\n") };
    if (w.wk === 1) rows.push({ t: "full", ...base, text: en ? "FIRST WEEK OF SCHOOL PROGRAMME" : "PROGRAM MINGGU PERTAMA PERSEKOLAHAN" });
    else if (w.wk > weeks - rev) rows.push({ t: "full", ...base, text: en ? "REVISION AND YEAR-END ASSESSMENT" : "ULANG KAJI DAN PENTAKSIRAN AKHIR TAHUN" });
    else rows.push({
      t: "wk", ...base, lanes: plans.map((p, li) => {
        const sp = p[w.wk - 2], uniq = (f) => [...new Set(sp.map(f))].join("\n");
        return {
          tema: uniq((x) => topic(x.t)),
          sk: uniq((x) => { const s = doc.t[x.t][2][x.k]; return `${s[0]} ${name(s[1], s[3])}`; }),
          sp: sp.map((x) => `${x.n} ${x.x}`).join("\n"),
          obj: (en ? "Pupils can:" : "Murid dapat:") + "\n" + sp.map((x, i) => `${i + 1}. ${isArab(x.x) ? objective(x.x) : lower1(objective(x.x))}`).join("\n"),
          akt: activities(sp, w.wk + li, en, c.mp),
        };
      }),
    });
  }
  // the teacher's own wording replaces the generated text, cell by cell
  const ed = c.ed || {};
  for (const r of rows) {
    r.own = `${c.k}:${r.id}`; // dates and holidays differ per group, so notes typed there belong to that group
    if (ed[r.own + ".text"] != null) r.text = ed[r.own + ".text"];
    if (ed[r.own + ".cat"] != null) r.cat = ed[r.own + ".cat"];
    r.lanes?.forEach((l, i) => { for (const f of Object.keys(l)) if (ed[`${r.id}.${f}.${i}`] != null) l[f] = ed[`${r.id}.${f}.${i}`]; });
  }
  return {
    en, rows, head: HEAD[en ? "en" : "ms"], group: GROUPS[c.k], year: YEAR,
    mp: en ? SUBJ_EN[c.mp] : c.mp, th: en ? lvlEn(c.th) : c.th, guru: c.guru || "", kelas: c.kelas || "", sek: c.sek || "",
    logo: localStorage.getItem(LKEY) || KPM,
    kur: (/^Tahun/.test(c.th) ? "KSSR (Semakan 2017)" : "KSSM"), src: doc.s, rumi, tr: !!(en && doc.tr),
    takwim: cal.map((w) => [w.wk ? "M" + w.wk : "–", `${dm(w.from)} – ${dm(w.to)}`, w.hol ? label(w.hol, en) : notes(w, en).join("; ")]),
  };
}

// ---------- pages (A4 landscape, 1123 x 794 px) for the preview and the PDF ----------
const COLS = [72, 135, 165, 230, 185, 170, 90];
const lines = (s) => String(s || "").split("\n").map((x) => `<div dir="auto">${esc(x) || "<br>"}</div>`).join("");
const cell = (k, s, cls = "", attr = "") => `<td class="rp-e ${cls}" contenteditable="true" spellcheck="false" data-k="${k}"${attr}>${lines(s)}</td>`;
const wkCell = (r, span = 1) => `<td class="rp-w" rowspan="${span}">${r.wk ? `<b>${r.wk}</b><br>` : ""}${r.dates}</td>`;
// One table row per strand; `i` is the strand and `span` how many of the week's rows share the week cell on this page.
function trHtml(r, i, span) {
  if (r.t === "hol") return `<tr class="rp-hol">${wkCell(r)}${cell(r.own + ".text", r.text, "c", ' colspan="6"')}</tr>`;
  if (r.t === "full") return `<tr class="rp-full">${wkCell(r)}${cell(r.own + ".text", r.text, "c", ' colspan="5"')}${cell(r.own + ".cat", r.cat)}</tr>`;
  const l = r.lanes[i];
  return `<tr>${span ? wkCell(r, span) : ""}${["tema", "sk", "sp", "obj", "akt"].map((f) => cell(`${r.id}.${f}.${i}`, l[f])).join("")}${span ? cell(r.own + ".cat", r.cat, "", ` rowspan="${span}"`) : ""}</tr>`;
}
const tableHtml = (P, body) => `<table class="rp-t"><colgroup>${COLS.map((w) => `<col style="width:${w}px">`).join("")}</colgroup><thead><tr>${P.head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table>`;

export const FRONT = {
  kpm: "KEMENTERIAN PENDIDIKAN MALAYSIA",
  isi: ["Rukun Negara", "Falsafah Pendidikan Kebangsaan", "Visi dan Misi Kementerian Pendidikan Malaysia", "Maklumat Guru", "Jadual Waktu Persendirian", "Takwim Persekolahan 2027", "Rancangan Pengajaran Tahunan 2027", "Pengesahan"],
  rn1: "BAHAWASANYA Negara kita Malaysia mendukung cita-cita hendak:",
  rn2: ["Mencapai perpaduan yang lebih erat dalam kalangan seluruh masyarakatnya;", "Memelihara satu cara hidup demokratik;", "Mencipta satu masyarakat yang adil di mana kemakmuran negara akan dapat dinikmati bersama secara adil dan saksama;", "Menjamin satu cara yang liberal terhadap tradisi-tradisi kebudayaannya yang kaya dan berbagai corak;", "Membina satu masyarakat progresif yang akan menggunakan sains dan teknologi moden;"],
  rn3: "MAKA KAMI, rakyat Malaysia, berikrar akan menumpukan seluruh tenaga dan usaha kami untuk mencapai cita-cita tersebut berdasarkan atas prinsip-prinsip yang berikut:",
  rn4: ["KEPERCAYAAN KEPADA TUHAN", "KESETIAAN KEPADA RAJA DAN NEGARA", "KELUHURAN PERLEMBAGAAN", "KEDAULATAN UNDANG-UNDANG", "KESOPANAN DAN KESUSILAAN"],
  fpk: "Pendidikan di Malaysia adalah suatu usaha berterusan ke arah lebih memperkembangkan lagi potensi individu secara menyeluruh dan bersepadu untuk mewujudkan insan yang seimbang dan harmonis dari segi intelek, rohani, emosi dan jasmani, berdasarkan kepercayaan dan kepatuhan kepada Tuhan. Usaha ini adalah bertujuan untuk melahirkan warganegara Malaysia yang berilmu pengetahuan, berketerampilan, berakhlak mulia, bertanggungjawab dan berkeupayaan mencapai kesejahteraan diri serta memberikan sumbangan terhadap keharmonian dan kemakmuran keluarga, masyarakat dan negara.",
  visi: "Pendidikan Berkualiti, Insan Terdidik, Negara Sejahtera",
  misi: "Melestarikan Sistem Pendidikan yang Berkualiti untuk Membangunkan Potensi Individu bagi Memenuhi Aspirasi Negara",
  guru: ["Nama", "No. Kad Pengenalan", "Jawatan / Gred", "Opsyen", "Tarikh Lantikan", "Tarikh Bertugas di Sekolah Ini", "Kelulusan Akademik", "Kelas Diajar", "Tugas Lain"],
  sah: [["Disediakan oleh:", "Guru Mata Pelajaran"], ["Disemak oleh:", "Ketua Panitia"], ["Disahkan oleh:", "Guru Besar / Pengetua"]],
};
export const takwimNote = (P) => `${P.group.name} (${P.group.states}). Cuti umum negeri ditambah sendiri oleh guru. Rujukan: Kalendar Akademik 2027, KPM.`;
export const headLine = (P) => `Kurikulum: ${P.kur}`;

const logoImg = (P) => (P.logo ? `<img src="${esc(P.logo)}" alt="">` : "");
function frontPages(P) {
  const F = FRONT, h = (t) => `<h2>${t}</h2>`;
  const half = Math.ceil(P.takwim.length / 2);
  const tk = (a) => `<table class="rp-tk"><tr><th>Minggu</th><th>Tarikh</th><th>Cuti / Catatan</th></tr>${a.map(([w, d, n]) => `<tr${w === "–" ? ' class="rp-hol"' : ""}><td>${w}</td><td>${d}</td><td class="l">${esc(n)}</td></tr>`).join("")}</table>`;
  return [
    `<div class="rp-lh"><span>${logoImg(P)}</span><b>${FRONT.kpm}</b><span></span></div><div class="rp-cover"><h1>RANCANGAN PENGAJARAN TAHUNAN</h1><p class="s">(RPT) SESI ${P.year}</p><p class="m">${esc(P.mp.toUpperCase())}</p><p class="n">${esc(P.th)}</p><p>${P.kur}</p><p><b>${P.group.name}</b></p>
      <table><tr><th>NAMA GURU</th><td>${esc(P.guru)}</td></tr><tr><th>KELAS</th><td>${esc(P.kelas)}</td></tr><tr><th>SEKOLAH</th><td>${esc(P.sek)}</td></tr></table></div>`,
    h("ISI KANDUNGAN") + `<table class="rp-b" style="width:640px">${F.isi.map((x, i) => `<tr><td class="c" style="width:60px">${i + 1}.</td><td>${x}</td></tr>`).join("")}</table>`,
    h("RUKUN NEGARA") + `<div class="rp-x"><p>${F.rn1}</p><ul>${F.rn2.map((x) => `<li>${x}</li>`).join("")}</ul><p>${F.rn3}</p><ol>${F.rn4.map((x) => `<li><b>${x}</b></li>`).join("")}</ol></div>`,
    h("FALSAFAH PENDIDIKAN KEBANGSAAN") + `<div class="rp-x"><p>${F.fpk}</p></div>` + `<div style="height:36px"></div>` + h("VISI DAN MISI KEMENTERIAN PENDIDIKAN MALAYSIA") + `<div class="rp-x c"><p><b>VISI</b><br>${F.visi}</p><p><b>MISI</b><br>${F.misi}</p></div>`,
    h("MAKLUMAT GURU") + `<table class="rp-b g" style="width:760px">${F.guru.map((x) => `<tr><th>${x}</th><td>${x === "Nama" ? esc(P.guru) : x === "Kelas Diajar" ? esc(P.kelas) : ""}</td></tr>`).join("")}</table>`,
    h("JADUAL WAKTU PERSENDIRIAN") + `<table class="rp-b j"><tr><th>Hari / Masa</th>${Array.from({ length: 10 }, (_, i) => `<th>${i + 1}</th>`).join("")}</tr>${["Waktu", ...P.group.days].map((d) => `<tr><th>${d}</th>${"<td></td>".repeat(10)}</tr>`).join("")}</table>`,
    h("TAKWIM PERSEKOLAHAN " + P.year) + `<p class="rp-n">${esc(takwimNote(P))}</p><div class="rp-2">${tk(P.takwim.slice(0, half))}${tk(P.takwim.slice(half))}</div>`,
  ];
}
const signPage = () => `<h2>PENGESAHAN</h2><div class="rp-3">${FRONT.sah.map(([a, b]) => `<div><p><b>${a}</b></p><p class="dots"></p><p>Nama:<br>Jawatan: ${b}<br>Tarikh:</p></div>`).join("")}</div>`;
const planHead = (P) => `<div class="rp-ph"><div class="rp-lh"><span>${logoImg(P)}</span><b>${FRONT.kpm}<br>RANCANGAN PENGAJARAN TAHUNAN ${P.year}<br>${esc(P.mp.toUpperCase())} · ${esc(P.th.toUpperCase())}</b><span></span></div><div class="rp-gk"><b>${P.group.name}</b><b>${headLine(P)}</b></div></div>`;

const PAGE_IN = 794 - 76 - 22; // page height without margins and page number
function pagesHtml(P) {
  // measure every row at its real width, then fill the pages
  const box = document.createElement("div");
  box.className = "rp-pages no-i18n"; box.style.cssText = "position:absolute;left:-20000px;top:0;visibility:hidden";
  const flat = P.rows.flatMap((r) => (r.lanes || [0]).map((_, i) => [r, i]));
  box.innerHTML = `<div class="rp-page">${planHead(P)}${tableHtml(P, flat.map(([r, i]) => trHtml(r, i, 1)).join(""))}</div>`;
  document.body.appendChild(box);
  const px = (el) => el.getBoundingClientRect().height;
  const headH = px($(".rp-ph", box)) + 10, thH = px($("thead", box)), hs = [...box.querySelectorAll("tbody > tr")].map(px);
  box.remove();
  const pages = [[]]; let room = PAGE_IN - headH - thH;
  flat.forEach((x, n) => {
    if (hs[n] > room && pages[pages.length - 1].length) { pages.push([]); room = PAGE_IN - thH; }
    pages[pages.length - 1].push(x); room -= hs[n];
  });
  const plan = pages.map((pg, pi) => (pi ? "" : planHead(P)) + tableHtml(P, pg.map(([r, i], n) => {
    const first = !n || pg[n - 1][0] !== r;
    return trHtml(r, i, first ? pg.filter(([q]) => q === r).length : 0);
  }).join("")));
  const all = [...frontPages(P), ...plan, signPage()];
  return all.map((h, i) => `<section class="rp-page">${h}${i ? `<div class="rp-no">${i + 1}</div>` : ""}</section>`).join("");
}

// ---------- view ----------
let cur = null; // id of the open plan
let form = { k: "", mp: "", th: "", lang: "ms", tul: "jawi", rev: 2 };
const item = () => load().find((x) => x.id === cur);
const msg = (t, k = "") => { const e = $("#rpMsg"); e.textContent = t; e.className = "status" + (k ? " " + k : ""); };
const fileBase = (c) => `RPT_${YEAR}_Kumpulan_${c.k}_${c.mp}_${c.th}`.replace(/\s+/g, "_");

function fit() {
  const box = $("#rpFit"), pp = $("#rpDoc");
  if (!box?.clientWidth) return;
  const z = Math.min(1, box.clientWidth / 1123);
  pp.style.transform = z < 1 ? `scale(${z.toFixed(4)})` : "";
  box.style.height = z < 1 ? Math.ceil(pp.offsetHeight * z) + "px" : "";
}
function drawDoc() {
  const c = item();
  $("#rpOut").hidden = !c;
  if (!c) { $("#rpDoc").innerHTML = ""; return; }
  $("#rpDoc").innerHTML = pagesHtml(buildPlan(c));
  $("#rpTitle").textContent = `${c.mp} · ${c.th} · ${GROUPS[c.k].name}`;
  fit();
}
function drawForm() {
  document.querySelectorAll("#rpGrp [data-k]").forEach((b) => { const on = b.dataset.k === form.k; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  const en = uiLang() === "en", opt = (v, t, d) => `<option value="${esc(v)}"${d ? " disabled" : ""}>${esc(t)}</option>`, ch = en ? "— choose —" : "— pilih —";
  $("#rpMp").innerHTML = opt("", ch) + Object.keys(DSKP).map((s) => opt(s, en ? SUBJ_EN[s] : s)).join("");
  $("#rpMp").value = form.mp;
  $("#rpTh").innerHTML = opt("", ch) + Object.keys(DSKP[form.mp] || {}).map((l) => opt(l, (en ? lvlEn(l) : l) + (NEW_2027.includes(l) ? (en ? " (2027 curriculum, not ready)" : " (kurikulum 2027, belum ada)") : ""), NEW_2027.includes(l))).join("");
  $("#rpTh").value = form.th; $("#rpTh").disabled = !form.mp;
  $("#rpLangW").hidden = !(form.mp && hasEn(form.mp, form.th)) || onlyEn(form.mp, form.th); $("#rpLang").value = form.lang;
  $("#rpTulW").hidden = form.mp !== "Pendidikan Islam"; $("#rpTul").value = form.tul;
  $("#rpRev").value = String(form.rev);
  const d = form.th && source(form);
  $("#rpSrc").textContent = !d ? "" : (en ? "Source: " : "Sumber: ") + d.s + (d.en ? (en ? " (English version; no Bahasa Melayu DSKP on the BPK website)" : " (versi Bahasa Inggeris; DSKP Bahasa Melayu tiada di laman BPK)") : d.rumi && form.tul === "rumi" ? (en ? " (Rumi is a transliteration by this app)" : " (Rumi ialah transliterasi oleh apps ini)") : "");
  $("#rpGo").textContent = cur ? "Kemas kini RPT" : "Jana RPT";
}
function drawLogo() {
  const l = localStorage.getItem(LKEY);
  $("#rpLogoPrev").innerHTML = `<img src="${esc(l || KPM)}" alt="Logo">`; $("#rpLogoDel").hidden = !l;
}
// Kept small (it syncs with the account): at most 420 px, PNG so that a see-through background stays.
function setLogo(file) {
  const u = URL.createObjectURL(file), im = new Image(), bad = () => { URL.revokeObjectURL(u); msg("Gambar ini tidak dapat dibuka. Cuba fail PNG atau JPG.", "err"); };
  im.onerror = bad;
  im.onload = () => {
    const w = im.naturalWidth || 400, h = im.naturalHeight || 400;
    for (const max of [420, 300, 200]) {
      const z = Math.min(1, max / Math.max(w, h)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(w * z)); c.height = Math.max(1, Math.round(h * z)); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      const d = c.toDataURL("image/png");
      if (d.length < 250000 || max === 200) { try { localStorage.setItem(LKEY, d); } catch { return bad(); } break; }
    }
    URL.revokeObjectURL(u); msg(""); saveEdit(); drawLogo(); drawDoc();
  };
  im.src = u;
}
function drawList() {
  const a = [...load()].sort((x, y) => (y.at || 0) - (x.at || 0));
  $("#rpList").innerHTML = a.length ? a.map((c) => `<div class="rp-li${c.id === cur ? " on" : ""}"><button type="button" class="rp-op no-i18n" data-open="${esc(c.id)}"><b>${esc(c.mp)} · ${esc(c.th)}</b><small>${GROUPS[c.k]?.name || ""}${c.kelas ? " · " + esc(c.kelas) : ""}</small></button><button type="button" class="ghost rp-x" data-rdel="${esc(c.id)}" aria-label="Padam">🗑</button></div>`).join("") : `<p class="note">Belum ada RPT. Isi pilihan di atas dan tekan Jana RPT.</p>`;
}
const PROF = [["guru", "name"], ["sek", "school"]];
function fillInfo(c) {
  const ai = loadJ("rph_att_info", {});
  for (const [f, k] of PROF) $("#rp_" + f).value = c?.[f] ?? (ai[k] || (f === "guru" ? localStorage.getItem("rph_uname") || "" : ""));
  $("#rp_kelas").value = c?.kelas || "";
}
export function renderRpt() {
  if (cur && !item()) cur = null;
  if (!cur) fillInfo(null);
  drawForm(); drawLogo(); drawList(); drawDoc();
}
function open(id) {
  cur = id; const c = item(); if (!c) return;
  form = { k: c.k, mp: c.mp, th: c.th, lang: c.lang, tul: c.tul, rev: c.rev };
  fillInfo(c); msg(""); drawForm(); drawList(); drawDoc();
}
function go() {
  if (!form.k) return msg("Pilih Kumpulan A atau Kumpulan B dahulu.", "err");
  if (!form.mp || !form.th) return msg("Pilih subjek dan tahun dahulu.", "err");
  saveEdit();
  const a = load(); let c = a.find((x) => x.id === cur);
  // Typed text belongs to its standards and weeks. When those change, an edited plan is kept and a new one is made.
  const sig = (x) => [x.mp, x.th, x.lang, x.tul, x.rev].join("|");
  if (c && sig(c) !== sig(form)) { if (Object.keys(c.ed || {}).length || c.mp !== form.mp || c.th !== form.th) c = null; else c.ed = {}; }
  if (!c) { c = { id: "rpt" + Date.now().toString(36) }; a.push(c); }
  Object.assign(c, form, { ed: c.ed || {}, at: Date.now() });
  for (const f of ["guru", "kelas", "sek"]) c[f] = $("#rp_" + f).value.trim();
  store(a); cur = c.id;
  try { localStorage.setItem("rph_rpt_k", form.k); } catch {}
  drawForm(); drawList(); drawDoc(); msg("RPT siap. Semak di bawah.", "ok");
  $("#rpOut").scrollIntoView({ behavior: "smooth", block: "start" });
}

const cellText = (td) => [...td.childNodes].map((n) => (n.nodeType === 3 ? n.data : n.tagName === "BR" ? "" : n.innerText ?? n.textContent).replace(/\n+$/, "")).join("\n").replace(/ /g, " ").trim();
let dirty = new Set(), timer;
function saveEdit() {
  clearTimeout(timer);
  if (!dirty.size) return;
  const a = load(), c = a.find((x) => x.id === cur);
  if (c) {
    c.ed ||= {};
    for (const td of dirty) c.ed[td.dataset.k] = cellText(td);
    c.at = Date.now(); store(a);
  }
  dirty = new Set();
}

function dl(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function word() {
  saveEdit(); const c = item(); if (!c) return;
  try { dl(await rptDocx(buildPlan(c)), fileBase(c) + ".docx"); } catch (e) { console.error(e); msg("Fail Word gagal dijana.", "err"); }
}
async function pdf() {
  saveEdit(); const c = item(), b = $("#rpPdf"); if (!c || b.disabled) return;
  const old = b.textContent; b.disabled = true;
  // full-size copy outside the screen: the preview may be scaled down on a phone
  const box = document.createElement("div");
  box.className = "rp-pages no-i18n"; box.style.cssText = "position:absolute;left:-20000px;top:0;width:1123px";
  try {
    box.innerHTML = pagesHtml(buildPlan(c)); document.body.appendChild(box);
    const pg = [...box.children], out = new jsPDF({ unit: "mm", format: "a4", orientation: "landscape", compress: true });
    // html2canvas copies the whole document for every call, so a few pages share one picture
    const N = 4;
    for (let i = 0; i < pg.length; i += N) {
      b.textContent = `⏳ PDF ${i + 1}/${pg.length}`;
      const part = document.createElement("div"); part.style.width = "1123px";
      part.append(...pg.slice(i, i + N)); box.appendChild(part);
      const cv = await html2canvas(part, { scale: 1.7, backgroundColor: "#ffffff", logging: false, windowWidth: 1200, ignoreElements: (e) => e.id === "rpDoc" || e.classList?.contains("icons") });
      const top = part.getBoundingClientRect().top, z = cv.width / 1123;
      [...part.children].forEach((el, j) => {
        const r = el.getBoundingClientRect(), h = Math.round(r.height * z), one = document.createElement("canvas");
        one.width = cv.width; one.height = h;
        one.getContext("2d").drawImage(cv, 0, -Math.round((r.top - top) * z));
        if (i + j) out.addPage("a4", "landscape");
        // a page that a very long cell made taller than A4 is shrunk to fit
        const k = Math.min(1, 210 / ((297 * h) / cv.width));
        out.addImage(one.toDataURL("image/jpeg", 0.75), "JPEG", (297 * (1 - k)) / 2, 0, 297 * k, k < 1 ? 210 : (297 * h) / cv.width);
      });
      part.remove();
    }
    dl(out.output("blob"), fileBase(c) + ".pdf");
  } catch (e) { console.error(e); msg("PDF gagal dijana. Cuba muat turun Word.", "err"); }
  finally { box.remove(); b.disabled = false; b.textContent = old; }
}

export function initRpt() {
  if (!$("#v-rpt")) return;
  form.k = localStorage.getItem("rph_rpt_k") || "";
  $("#rpGrp").addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (b) { form.k = b.dataset.k; drawForm(); } });
  $("#rpMp").onchange = (e) => { form.mp = e.target.value; if (!DSKP[form.mp]?.[form.th]) form.th = ""; drawForm(); };
  $("#rpTh").onchange = (e) => { form.th = e.target.value; drawForm(); };
  $("#rpLang").onchange = (e) => { form.lang = e.target.value; drawForm(); };
  $("#rpTul").onchange = (e) => { form.tul = e.target.value; drawForm(); };
  $("#rpRev").onchange = (e) => { form.rev = Number(e.target.value); };
  $("#rpLogo").onchange = (e) => { if (e.target.files[0]) setLogo(e.target.files[0]); e.target.value = ""; };
  $("#rpLogoDel").onclick = () => { localStorage.removeItem(LKEY); saveEdit(); drawLogo(); drawDoc(); };
  $("#rpGo").onclick = go; $("#rpWord").onclick = word; $("#rpPdf").onclick = pdf;
  $("#rpNew").onclick = () => { saveEdit(); cur = null; form = { ...form, mp: "", th: "" }; msg(""); renderRpt(); $("#v-rpt").scrollIntoView({ behavior: "smooth" }); };
  const ask = (b, txt, fn) => { if (b.dataset.sure) { delete b.dataset.sure; fn(); return; } const old = b.textContent; b.dataset.sure = "1"; b.textContent = txt; setTimeout(() => { if (b.dataset.sure) { delete b.dataset.sure; b.textContent = old; } }, 3000); };
  $("#rpUndo").onclick = (e) => { const b = e.currentTarget; ask(b, "Tekan lagi untuk pulihkan", () => { b.textContent = "↺ Pulihkan teks asal"; dirty = new Set(); const a = load(), c = a.find((x) => x.id === cur); if (c) { c.ed = {}; c.at = Date.now(); store(a); } drawDoc(); }); };
  $("#rpList").addEventListener("click", (e) => {
    const o = e.target.closest("[data-open]"), d = e.target.closest("[data-rdel]");
    if (o) { saveEdit(); open(o.dataset.open); $("#rpOut").scrollIntoView({ behavior: "smooth", block: "start" }); }
    if (d) ask(d, "Padam?", () => { dirty = new Set(); store(load().filter((x) => x.id !== d.dataset.rdel)); if (cur === d.dataset.rdel) cur = null; renderRpt(); });
  });
  const doc = $("#rpDoc");
  doc.addEventListener("input", (e) => { const td = e.target.closest?.("[data-k]"); if (td) { dirty.add(td); clearTimeout(timer); timer = setTimeout(saveEdit, 600); fit(); } });
  doc.addEventListener("focusout", saveEdit);
  doc.addEventListener("paste", (e) => { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain")); });
  addEventListener("pagehide", saveEdit);
  if (window.ResizeObserver) new ResizeObserver(fit).observe($("#rpFit")); else addEventListener("resize", fit);
}
