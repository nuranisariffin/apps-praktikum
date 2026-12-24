// Fills the original OUM form templates (.docx) directly, so the Word output keeps the
// template's header, fonts, sizes, spacing, shading and column widths exactly.
// The templates keep their own OUM logo; a logo chosen in Tetapan (other institutions) replaces it.
import { unzipSync, zipSync, strFromU8, strToU8 } from "fflate";
import DAILY from "../templates/daily.docx";
import WEEKLY from "../templates/weekly.docx";
import ATTEND from "../templates/attendance.docx";
import DAILY_MS from "../templates/daily_ms.docx";
import WEEKLY_MS from "../templates/weekly_ms.docx";
import ATTEND_MS from "../templates/attendance_ms.docx";
import FEEDBACK from "../templates/feedback.docx";

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const WP = "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing";
const A = "http://schemas.openxmlformats.org/drawingml/2006/main";
const kids = (el, name) => [...el.childNodes].filter((n) => n.namespaceURI === W && n.localName === name);
const all = (el, name, ns = W) => [...el.getElementsByTagNameNS(ns, name)];
const text = (el) => all(el, "t").map((t) => t.textContent).join("");

function open(bytes) {
  const files = unzipSync(bytes);
  const xml = new DOMParser().parseFromString(strFromU8(files["word/document.xml"]), "application/xml");
  return { files, xml };
}
function save({ files, xml }) {
  files["word/document.xml"] = strToU8(new XMLSerializer().serializeToString(xml));
  return new Blob([zipSync(files, { level: 6 })], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}

async function logoPng(dataUrl) {
  const im = new Image();
  im.src = dataUrl;
  await im.decode();
  const c = document.createElement("canvas");
  c.width = im.naturalWidth; c.height = im.naturalHeight;
  c.getContext("2d").drawImage(im, 0, 0);
  const b64 = c.toDataURL("image/png").split(",")[1];
  const bin = atob(b64), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return { bytes: out, ar: im.naturalWidth / im.naturalHeight };
}
// Put the user's logo where the template's logo was (same width, height from the logo's shape).
async function setLogo(doc, logo) {
  const body = all(doc.xml, "body")[0];
  const drawing = all(body, "drawing").find((d) => all(d, "inline", WP).length);
  if (!drawing) return;
  if (!logo) return; // keep the template's own OUM logo
  const { bytes, ar } = await logoPng(logo);
  doc.files["word/media/image1.png"] = bytes;
  const ext = all(drawing, "extent", WP)[0];
  const cx = Number(ext.getAttribute("cx")), cy = Math.round(cx / (ar || 3));
  ext.setAttribute("cy", String(cy));
  for (const e of all(drawing, "ext", A)) if (e.parentNode.localName === "xfrm") { e.setAttribute("cx", String(cx)); e.setAttribute("cy", String(cy)); }
}

function el(doc, name, attrs = {}) {
  const e = doc.xml.createElementNS(W, "w:" + name);
  for (const [k, v] of Object.entries(attrs)) e.setAttributeNS(W, "w:" + k, v);
  return e;
}
// Run properties: copy the paragraph-mark properties of the template paragraph, or use the given font.
function rPrFor(doc, p, def) {
  const pPr = kids(p, "pPr")[0];
  const mark = pPr && kids(pPr, "rPr")[0];
  if (mark && all(mark, "rFonts").length) return mark.cloneNode(true);
  const r = el(doc, "rPr");
  r.appendChild(el(doc, "rFonts", { ascii: def.font, eastAsia: def.font, hAnsi: def.font, cs: def.font }));
  if (def.bold) r.appendChild(el(doc, "b"));
  if (def.u) r.appendChild(el(doc, "u", { val: "single" }));
  r.appendChild(el(doc, "sz", { val: String(def.sz) }));
  r.appendChild(el(doc, "szCs", { val: String(def.sz) }));
  return r;
}
function run(doc, rPr, str) {
  const r = el(doc, "r");
  r.appendChild(rPr.cloneNode(true));
  const lines = String(str).split("\n");
  lines.forEach((ln, i) => {
    if (i) r.appendChild(el(doc, "br"));
    const t = el(doc, "t");
    t.setAttributeNS("http://www.w3.org/XML/1998/namespace", "xml:space", "preserve");
    t.textContent = ln;
    r.appendChild(t);
  });
  return r;
}
// Write text into the first paragraph of a table cell. The template's blank lines in that cell
// are used up by the text, so a cell keeps its printed height until the text is longer than it.
function fillCell(doc, tc, value, def, { center = false, keepBlank = false } = {}) {
  const ps = kids(tc, "p");
  const p = ps[0];
  for (const r of kids(p, "r")) p.removeChild(r);
  if (center) {
    let pPr = kids(p, "pPr")[0];
    if (!pPr) { pPr = el(doc, "pPr"); p.insertBefore(pPr, p.firstChild); }
    if (!kids(pPr, "jc").length) { const jc = el(doc, "jc", { val: "center" }); const rp = kids(pPr, "rPr")[0]; pPr.insertBefore(jc, rp || null); }
  }
  if (value === "" || value == null) return;
  p.appendChild(run(doc, rPrFor(doc, p, def), value));
  if (keepBlank) return;
  const tcW = Number(all(tc, "tcW")[0]?.getAttribute("w:w") || all(tc, "tcW")[0]?.getAttributeNS(W, "w")) || 2000;
  const perLine = Math.max(8, Math.floor(tcW / 20 / (def.sz / 2 * 0.52)));
  const used = String(value).split("\n").reduce((a, ln) => a + Math.max(1, Math.ceil(ln.length / perLine)), 0);
  const blanks = ps.slice(1).filter((x) => !text(x) && !kids(x, "r").length);
  for (let i = 0; i < Math.min(used - 1, blanks.length); i++) tc.removeChild(blanks[blanks.length - 1 - i]);
}

// ---- Daily / Weekly Reflective Journal (4 columns: Observation, Evaluation, Short-term, Long term) ----
async function journal(tpl, j, logo) {
  const doc = open(tpl);
  await setLogo(doc, logo);
  const tbl = all(doc.xml, "tbl")[0];
  const row = kids(tbl, "tr")[1];
  kids(row, "tc").forEach((tc, i) => fillCell(doc, tc, j[i] || "", { font: "Arial", sz: 22 }));
  return save(doc);
}
// ms = true: OUM's own Bahasa Melayu version of the form
export const dailyDocx = (j, logo, ms) => journal(ms ? DAILY_MS : DAILY, j, logo);
export const weeklyDocx = (j, logo, ms) => journal(ms ? WEEKLY_MS : WEEKLY, j, logo);

// ---- Attendance Form (PGDT) ----
// weeks: [[weekNo, [{date, day, tin, tout, hours}]]], info: {name, id, school}
export async function attendanceDocx(weeks, info, logo, ms) {
  const doc = open(ms ? ATTEND_MS : ATTEND);
  const WK = ms ? "MINGGU" : "WEEK", TOTAL = ms ? "Jumlah jam" : "Total hours";
  await setLogo(doc, logo);
  const def = { font: "Arial", sz: 20 };

  // Stud name / Stud ID / School: put the value on the line, underlined, in place of the blanks.
  for (const t of all(doc.xml, "t")) {
    const m = t.textContent.match(/^(Stud name: |Stud ID: |School: |Nama pelajar: |ID pelajar: |Sekolah: )_+$/);
    if (!m) continue;
    const v = { "Stud name: ": info.name, "Stud ID: ": info.id, "School: ": info.school, "Nama pelajar: ": info.name, "ID pelajar: ": info.id, "Sekolah: ": info.school }[m[1]];
    if (!v) continue;
    t.textContent = m[1];
    t.setAttributeNS("http://www.w3.org/XML/1998/namespace", "xml:space", "preserve");
    const r = t.parentNode, rPr = kids(r, "rPr")[0]?.cloneNode(true) || el(doc, "rPr");
    rPr.appendChild(el(doc, "u", { val: "single" }));
    const nr = run(doc, rPr, ` ${v} `);
    r.parentNode.insertBefore(nr, r.nextSibling);
    // a later tab/text in the same run (e.g. Stud ID) must stay after the value
    let after = t.nextSibling;
    if (after) {
      const rest = el(doc, "r");
      rest.appendChild(kids(r, "rPr")[0]?.cloneNode(true) || el(doc, "rPr"));
      while (after) { const nx = after.nextSibling; rest.appendChild(after); after = nx; }
      nr.parentNode.insertBefore(rest, nr.nextSibling);
    }
  }

  const tbl = all(doc.xml, "tbl")[0];
  let rows = kids(tbl, "tr");
  const label = (tr) => text(tr).trim();
  const isWeek = (tr) => /^(WEEK|MINGGU) \d+$/.test(label(tr));
  const isTotal = (tr) => label(tr) === TOTAL;
  const byWeek = new Map(weeks);
  const maxWeek = Math.max(12, ...weeks.map(([w]) => w));

  // More than 12 weeks: copy the last week block (its data rows + WEEK row) before the final Total row.
  const lastTotal = rows[rows.length - 1];
  for (let w = 13; w <= maxWeek; w++) {
    rows = kids(tbl, "tr");
    const wkRows = rows.filter(isWeek), lastWk = wkRows[wkRows.length - 1];
    const blank = rows[rows.indexOf(lastWk) - 1];
    for (let i = 0; i < 5; i++) tbl.insertBefore(blank.cloneNode(true), lastTotal);
    const wr = lastWk.cloneNode(true);
    all(wr, "t").forEach((t) => { if (t.textContent.includes(WK)) t.textContent = `${WK} ${w}`; });
    tbl.insertBefore(wr, lastTotal);
  }

  rows = kids(tbl, "tr");
  let n = 0, pageSum = 0, block = [];
  for (const tr of rows.slice(1)) {
    if (isWeek(tr)) {
      const w = Number(label(tr).split(" ")[1]);
      const list = byWeek.get(w) || [];
      // a week with more days than the printed rows gets extra rows
      while (block.length < list.length) { const c = block[block.length - 1].cloneNode(true); tbl.insertBefore(c, tr); block.push(c); }
      list.forEach((r, i) => {
        const cells = kids(block[i], "tc");
        [String(++n), r.date, r.day, r.tin, r.tout, r.hours].forEach((v, ci) => fillCell(doc, cells[ci], v, def, { center: true, keepBlank: true }));
        pageSum += Number(r.hours) || 0;
      });
      block = [];
    } else if (isTotal(tr)) {
      const cells = kids(tr, "tc");
      if (pageSum) fillCell(doc, cells[cells.length - 1], String(Math.round(pageSum * 100) / 100), { ...def, bold: true }, { center: true, keepBlank: true });
      pageSum = 0;
      block = [];
    } else block.push(tr);
  }
  return save(doc);
}

// Pupils' lesson feedback form (OUM template: primary + secondary versions). "ms" = Malay translation in place.
const FB_MS = [
  [/^Primary school Student Feedback Form$/, "Borang Maklum Balas Murid Sekolah Rendah"],
  [/^Secondary and higher teaching institution Student Feedback Form$/, "Borang Maklum Balas Pelajar Sekolah Menengah dan Institusi Pengajian Tinggi"],
  [/^Please tick \( √ \) only one for each question$/, "Tandakan ( √ ) satu sahaja bagi setiap soalan"],
  [/^No$/, "Bil."], [/^Item$/, "Perkara"],
  [/^Strongly Not Agree(\s+)Strongly Agree$/, (m, sp) => "Sangat Tidak Setuju" + sp.slice(Math.min(sp.length - 4, 6)) + "Sangat Setuju"],
  [/^The lesson topic was helpful$/, "Topik pelajaran ini berguna"],
  [/^The lesson attracts? my attention$/, "Pelajaran ini menarik perhatian saya"],
  [/^The lesson was essay to understand$/, "Pelajaran ini mudah difahami"],
  [/^What I like about this lesson\?$/, "Apakah yang saya suka tentang pelajaran ini?"],
  [/^What I do not like about this lesson\?$/, "Apakah yang saya tidak suka tentang pelajaran ini?"],
  [/^What would I suggest to improve the lesson\?$/, "Apakah cadangan saya untuk menambah baik pelajaran ini?"],
  [/^Note: You can the feedback form in Google Form$/, "Nota: Borang maklum balas ini juga boleh dibuat dalam Google Form."],
  [/^Teacher managed lesson time well$/, "Guru mengurus masa pelajaran dengan baik"],
  [/^The lesson was organized$/, "Pelajaran ini tersusun"],
  [/^Teacher encourage discussion$/, "Guru menggalakkan perbincangan"],
  [/^Teacher appeared enthusiastic$/, "Guru kelihatan bersemangat"],
  [/^Teacher used a variety of teaching methods$/, "Guru menggunakan pelbagai kaedah pengajaran"],
  [/^Teacher challenged student to do their best$/, "Guru mencabar murid untuk melakukan yang terbaik"],
];
export async function feedbackDocx(lang) {
  if (lang !== "ms") return new Blob([FEEDBACK], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  const doc = open(FEEDBACK);
  for (const p of all(doc.xml, "p")) {
    const ts = all(p, "t"), tx = ts.map((t) => t.textContent).join("");
    const rule = FB_MS.find(([re]) => re.test(tx));
    if (!rule) continue;
    ts[0].textContent = tx.replace(rule[0], rule[1]);
    ts[0].setAttribute("xml:space", "preserve");
    for (const t of ts.slice(1)) t.textContent = "";
  }
  return save(doc);
}
