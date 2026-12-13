// e-Portfolio: fills the original OUM template (1. TEMPLATE EPORTFOLIO.docx) and merges the
// app's own documents (attendance, lesson plans, daily and weekly journals) into one .docx.
// Every merged document keeps its own page size, margins, header and styles (one Word section each).
import { unzipSync, zipSync, strFromU8, strToU8 } from "fflate";
import TPL from "../templates/eportfolio.docx";

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const WP = "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing";
const A = "http://schemas.openxmlformats.org/drawingml/2006/main";
const PR = "http://schemas.openxmlformats.org/package/2006/relationships";
const CT = "http://schemas.openxmlformats.org/package/2006/content-types";
const W14 = "http://schemas.microsoft.com/office/word/2010/wordml";
const XMLNS = "http://www.w3.org/XML/1998/namespace";
const HDR_T = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/header";
const FTR_T = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer";
const IMG_T = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image";
const HDR_CT = "application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml";
const FTR_CT = "application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml";

const kids = (el, name, ns = W) => [...el.childNodes].filter((n) => n.nodeType === 1 && n.namespaceURI === ns && (!name || n.localName === name));
const all = (el, name, ns = W) => [...el.getElementsByTagNameNS(ns, name)];
const wa = (el, name) => el.getAttributeNS(W, name) ?? el.getAttribute("w:" + name);
const text = (el) => all(el, "t").map((t) => t.textContent).join("");
const norm = (s) => s.replace(/[\s ]+/g, " ").trim().toLowerCase();
const parse = (bytes) => new DOMParser().parseFromString(strFromU8(bytes), "application/xml");
const ser = (doc) => strToU8(new XMLSerializer().serializeToString(doc));
function mk(doc, name, attrs = {}, ...children) {
  const e = doc.createElementNS(W, "w:" + name);
  for (const [k, v] of Object.entries(attrs)) e.setAttributeNS(W, "w:" + k, String(v));
  for (const c of children) if (c) e.appendChild(c);
  return e;
}
function tNode(doc, s) {
  const t = mk(doc, "t");
  t.setAttributeNS(XMLNS, "xml:space", "preserve");
  t.textContent = s;
  return t;
}
const relsPath = (part) => part.replace(/([^/]+)$/, "_rels/$1.rels");

// ---------------------------------------------------------------------------------------------
// Item list (template order). `auto` items are filled by the app.
export const ITEMS = [
  { n: 1, en: "Table of Content", ms: "Isi Kandungan", auto: "toc" },
  { n: 2, en: "Attendance sheet", ms: "Borang Kehadiran", auto: "attend" },
  { n: 3, en: "Practicum Sign off form", ms: "Borang Pengesahan Tamat Praktikum (Sign off)" },
  { n: 4, en: "School Orientation Programme (SOP) report", ms: "Laporan Program Orientasi Sekolah (SOP)", subs: [["Management", "Pengurusan"], ["Curriculum", "Kurikulum"], ["Infrastructure", "Infrastruktur"]] },
  { n: 5, en: "Lesson Plans", ms: "Rancangan Pengajaran Harian (RPH)", auto: "rph" },
  { n: 6, en: "Daily Journal", ms: "Jurnal Harian", auto: "daily" },
  { n: 7, en: "Weekly Journal", ms: "Jurnal Mingguan", auto: "weekly" },
  { n: 8, en: "Teaching materials", ms: "Bahan Bantu Mengajar (BBM)" },
  { n: 9, en: "Teaching practicum observation form by the co-teacher", ms: "Borang Pemerhatian Pengajaran Praktikum oleh Guru Pembimbing" },
  { n: 10, en: "Student’s feedback form (10 to 15 as example)", ms: "Borang Maklum Balas Murid (10 hingga 15 sebagai contoh)" },
  { n: 11, en: "Photographs of school activities and samples of students’ work (10 to 15 as example)", ms: "Gambar aktiviti sekolah dan sampel hasil kerja murid (10 hingga 15 sebagai contoh)" },
  { n: 12, en: "Co-teacher information form", ms: "Borang Maklumat Guru Pembimbing" },
  { n: 13, en: "Any other relevant document", ms: "Dokumen lain yang berkaitan" },
  { n: 14, en: "Co teacher completed claim form with copy of IC upload to the link given via your email", ms: "Borang tuntutan guru pembimbing yang lengkap bersama salinan kad pengenalan dimuat naik ke pautan yang diberikan melalui e-mel anda", link: true },
];

// Template text -> Bahasa Melayu (whole paragraphs, matched without case/spacing differences).
const MS = {
  "portfolio": "PORTFOLIO",
  "programme": "PROGRAM",
  "postgraduate diploma in teaching (pgdt)": "DIPLOMA PASCASISWAZAH PENGAJARAN (PGDT)",
  "course code": "KOD KURSUS",
  "hpgd4606- practicum": "HPGD4606- PRAKTIKUM",
  "practicum checklist": "SENARAI SEMAK PRAKTIKUM",
  "instructions:": "Arahan:",
  "the student must duly complete the portfolio checklist. the checklist is merely a guide for quick reference of the portfolio component. please refer to the hpgd4606 practicum guide for a more detailed explanation.":
    "Pelajar mesti melengkapkan senarai semak portfolio ini dengan sewajarnya. Senarai semak ini hanyalah panduan rujukan pantas bagi komponen portfolio. Sila rujuk Panduan Praktikum HPGD4606 untuk penerangan yang lebih terperinci.",
  "please tick (√ ) in the “student” column to indicate the completion of each item.": "Sila tandakan (√ ) dalam lajur “Pelajar” untuk menunjukkan setiap item telah dilengkapkan.",
  "no": "Bil", "item": "Item", "student": "Pelajar", "for e-grader use only": "Untuk kegunaan e-Grader SAHAJA",
  // divider headings (worded a little differently in the template)
  "attendance sheet": "Borang Kehadiran", "practicum sign off form": "Borang Pengesahan Tamat Praktikum (Sign off)",
  "school orientation programme (sop)": "Program Orientasi Sekolah (SOP)", "lesson plan": "Rancangan Pengajaran Harian (RPH)",
  "teaching observation form by the co- teacher": "Borang Pemerhatian Pengajaran oleh Guru Pembimbing",
  "photographs of school activities and samples of students’ work (10 to 15 as example)": "Gambar aktiviti sekolah dan sampel hasil kerja murid (10 hingga 15 sebagai contoh)",
  "co teacher information form": "Borang Maklumat Guru Pembimbing",
  // forms merged into the portfolio
  "daily reflective journal": "Jurnal Refleksi Harian", "weekly reflective journal": "Jurnal Refleksi Mingguan",
  "observation": "Pemerhatian", "evaluation": "Penilaian", "short-term action": "Tindakan jangka pendek", "long term action": "Tindakan jangka panjang",
};
for (const it of ITEMS) { MS[norm(it.en)] = it.ms; (it.subs || []).forEach(([e, m]) => (MS[norm(e)] = m)); }
const FIELDS = [["student name", "NAMA PELAJAR", "name"], ["matric no", "NO. MATRIK", "matric"], ["phone no", "NO. TELEFON", "phone"], ["email", "E-MEL", "email"], ["learning centre", "PUSAT PEMBELAJARAN", "centre"]];

// Replace a paragraph's whole text, keeping the first run's formatting.
function setParaText(p, s) {
  const ts = all(p, "t");
  if (!ts.length) return;
  ts[0].textContent = s;
  ts[0].setAttributeNS(XMLNS, "xml:space", "preserve");
  for (const t of ts.slice(1)) t.textContent = "";
  for (const tab of all(p, "tab").filter((x) => x.parentNode.localName === "r")) tab.parentNode.removeChild(tab);
}
export function translateParas(root, dict = MS) {
  const ps = root.localName === "p" && root.namespaceURI === W ? [root] : all(root, "p");
  for (const p of ps) {
    const k = norm(text(p));
    if (k && dict[k] != null) setParaText(p, dict[k]);
  }
  for (const t of all(root, "t")) { const m = t.textContent.match(/^WEEK (\d+)$/); if (m) t.textContent = "MINGGU " + m[1]; }
}

// ---------------------------------------------------------------------------------------------
// Package helpers
class Pkg {
  constructor(bytes) {
    this.files = unzipSync(bytes);
    this.doc = parse(this.files["word/document.xml"]);
    this.rels = parse(this.files["word/_rels/document.xml.rels"]);
    this.ct = parse(this.files["[Content_Types].xml"]);
    this.styles = parse(this.files["word/styles.xml"]);
    this.n = 0;
  }
  uid() { return ++this.n; }
  addRel(relsDoc, type, target, external) {
    const id = "rIdPf" + this.uid();
    const r = relsDoc.createElementNS(PR, "Relationship");
    r.setAttribute("Id", id); r.setAttribute("Type", type); r.setAttribute("Target", target);
    if (external) r.setAttribute("TargetMode", "External");
    relsDoc.documentElement.appendChild(r);
    return id;
  }
  ensureDefault(ext, type) {
    const root = this.ct.documentElement;
    if ([...root.getElementsByTagNameNS(CT, "Default")].some((d) => d.getAttribute("Extension").toLowerCase() === ext)) return;
    const d = this.ct.createElementNS(CT, "Default");
    d.setAttribute("Extension", ext); d.setAttribute("ContentType", type);
    root.insertBefore(d, root.firstChild);
  }
  addOverride(part, type) {
    const o = this.ct.createElementNS(CT, "Override");
    o.setAttribute("PartName", "/" + part); o.setAttribute("ContentType", type);
    this.ct.documentElement.appendChild(o);
  }
  // an empty header/footer, so a section never shows the header of the document before it
  emptyPart(kind) {
    this._empty = this._empty || {};
    if (this._empty[kind]) return this._empty[kind];
    const part = `word/pf_empty_${kind}.xml`, tag = kind === "header" ? "hdr" : "ftr";
    this.files[part] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:${tag} xmlns:w="${W}" xmlns:r="${R}"><w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:rPr><w:sz w:val="2"/></w:rPr></w:pPr></w:p></w:${tag}>`);
    this.addOverride(part, kind === "header" ? HDR_CT : FTR_CT);
    return (this._empty[kind] = this.addRel(this.rels, kind === "header" ? HDR_T : FTR_T, `pf_empty_${kind}.xml`));
  }
  save() {
    this.files["word/document.xml"] = ser(this.doc);
    this.files["word/_rels/document.xml.rels"] = ser(this.rels);
    this.files["[Content_Types].xml"] = ser(this.ct);
    this.files["word/styles.xml"] = ser(this.styles);
    return new Blob([zipSync(this.files, { level: 6 })], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  }
}

// Give a section explicit header/footer references of every kind (missing ones = empty).
function completeHeaders(M, sectPr) {
  const doc = sectPr.ownerDocument;
  for (const [tag, kind] of [["headerReference", "header"], ["footerReference", "footer"]]) {
    const have = new Set(kids(sectPr, tag).map((h) => wa(h, "type") || "default"));
    for (const type of ["default", "first", "even"]) {
      if (have.has(type)) continue;
      const ref = doc.createElementNS(W, "w:" + tag);
      ref.setAttributeNS(W, "w:type", type);
      ref.setAttributeNS(R, "r:id", M.emptyPart(kind));
      sectPr.insertBefore(ref, sectPr.firstChild);
    }
  }
  for (const pn of kids(sectPr, "pgNumType")) sectPr.removeChild(pn);
}

// pPr children must keep the schema order; insert `el` before the first child named in `before`.
const PPR_ORDER = ["pStyle", "keepNext", "keepLines", "pageBreakBefore", "framePr", "widowControl", "numPr", "suppressLineNumbers", "pBdr", "shd", "tabs", "suppressAutoHyphens", "kinsoku", "wordWrap", "overflowPunct", "topLinePunct", "autoSpaceDE", "autoSpaceDN", "bidi", "adjustRightInd", "snapToGrid", "spacing", "ind", "contextualSpacing", "mirrorIndents", "suppressOverlap", "jc", "textDirection", "textAlignment", "textboxTightWrap", "outlineLvl", "divId", "cnfStyle", "rPr", "sectPr", "pPrChange"];
function pPrOf(p) {
  let pPr = kids(p, "pPr")[0];
  if (!pPr) { pPr = mk(p.ownerDocument, "pPr"); p.insertBefore(pPr, p.firstChild); }
  return pPr;
}
function setPPr(p, el) {
  const pPr = pPrOf(p), name = el.localName;
  for (const old of kids(pPr, name)) pPr.removeChild(old);
  const at = PPR_ORDER.indexOf(name);
  const next = kids(pPr).find((c) => PPR_ORDER.indexOf(c.localName) > at);
  pPr.insertBefore(el, next || null);
}

// ---------------------------------------------------------------------------------------------
// Import another .docx: returns its body nodes (already adopted into M.doc), ending with its section.
const RESET = {
  pPr: { spacing: { before: "0", after: "0", line: "240", lineRule: "auto" }, ind: { left: "0", hanging: "0" } },
  rPr: { rFonts: { ascii: "Times New Roman", hAnsi: "Times New Roman", eastAsia: "Times New Roman", cs: "Times New Roman" }, sz: { val: "20" }, szCs: { val: "20" } },
};
function importDocx(M, bytes, { dict, bookmark } = {}) {
  const k = M.uid(), P = `Pf${k}`;
  const f = unzipSync(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
  const d = parse(f["word/document.xml"]);
  const relMapOf = (part) => {
    const m = new Map();
    const rp = relsPath(part);
    if (f[rp]) for (const r of parse(f[rp]).getElementsByTagNameNS(PR, "Relationship")) m.set(r.getAttribute("Id"), { type: r.getAttribute("Type"), target: r.getAttribute("Target"), ext: r.getAttribute("TargetMode") === "External" });
    return m;
  };
  const sty = f["word/styles.xml"] ? parse(f["word/styles.xml"]) : null;
  const styleEls = sty ? kids(sty.documentElement, "style") : [];
  const byId = new Map(styleEls.map((s) => [wa(s, "styleId"), s]));
  const isDef = (s) => ["1", "true", "on"].includes(wa(s, "default"));
  const defPara = styleEls.find((s) => wa(s, "type") === "paragraph" && isDef(s));
  const defTable = styleEls.find((s) => wa(s, "type") === "table" && isDef(s));
  const used = new Set();
  const ren = (id) => { used.add(id); return P + id; };
  const BASE = P + "Base";

  if (dict) translateParas(d.documentElement, dict);

  // fix one part (body or header/footer): styles, relationships, ids
  function fix(root, srcPart, outRels) {
    const rmap = relMapOf(srcPart);
    for (const p of all(root, "p")) {
      const pPr = pPrOf(p);
      const ps = kids(pPr, "pStyle")[0];
      if (ps) { const id = wa(ps, "val"); ps.setAttributeNS(W, "w:val", byId.has(id) ? ren(id) : BASE); }
      else { const s = mk(p.ownerDocument, "pStyle", { val: defPara ? ren(wa(defPara, "styleId")) : BASE }); pPr.insertBefore(s, pPr.firstChild); }
      for (const np of kids(pPr, "numPr")) pPr.removeChild(np);
    }
    for (const tbl of all(root, "tbl")) {
      let tblPr = kids(tbl, "tblPr")[0];
      if (!tblPr) { tblPr = mk(tbl.ownerDocument, "tblPr"); tbl.insertBefore(tblPr, tbl.firstChild); }
      const ts = kids(tblPr, "tblStyle")[0];
      if (ts) { const id = wa(ts, "val"); if (byId.has(id)) ts.setAttributeNS(W, "w:val", ren(id)); else tblPr.removeChild(ts); }
      else if (defTable) tblPr.insertBefore(mk(tbl.ownerDocument, "tblStyle", { val: ren(wa(defTable, "styleId")) }), tblPr.firstChild);
    }
    for (const rs of all(root, "rStyle")) { const id = wa(rs, "val"); if (byId.has(id)) rs.setAttributeNS(W, "w:val", ren(id)); else rs.parentNode.removeChild(rs); }
    for (const tag of ["bookmarkStart", "bookmarkEnd", "commentRangeStart", "commentRangeEnd", "commentReference", "footnoteReference", "endnoteReference", "proofErr"]) for (const e of all(root, tag)) e.parentNode.removeChild(e);
    for (const e of all(root, "*", "*")) {
      for (const a of [...e.attributes]) if (a.namespaceURI === W14 && (a.localName === "paraId" || a.localName === "textId")) e.removeAttributeNode(a);
    }
    for (const id of all(root, "id").filter((x) => x.parentNode.localName === "sdtPr")) id.setAttributeNS(W, "w:val", String(100000 + M.uid()));
    // relationships (images, links); header/footer references are handled with the sections
    for (const e of all(root, "*", "*")) {
      for (const a of [...e.attributes]) {
        if (a.namespaceURI !== R) continue;
        if (e.localName === "headerReference" || e.localName === "footerReference") continue;
        const rel = rmap.get(a.value);
        if (!rel) continue;
        if (rel.ext) { a.value = M.addRel(outRels, rel.type, rel.target, true); continue; }
        const src = ("word/" + rel.target).replace(/word\/\.\.\//, "");
        if (!f[src]) continue;
        const ext = (src.split(".").pop() || "bin").toLowerCase();
        const name = `media/pf${k}_${M.uid()}.${ext}`;
        M.files["word/" + name] = f[src];
        if (rel.type === IMG_T) M.ensureDefault(ext, ext === "png" ? "image/png" : ext === "gif" ? "image/gif" : ext === "bmp" ? "image/bmp" : ext === "emf" ? "image/x-emf" : ext === "wmf" ? "image/x-wmf" : "image/jpeg");
        a.value = M.addRel(outRels, rel.type, name);
      }
    }
  }

  const body = kids(d.documentElement, "body")[0];
  fix(body, "word/document.xml", M.rels);
  // sections: copy their headers/footers
  for (const sp of all(body, "sectPr")) {
    const rmap = relMapOf("word/document.xml");
    for (const ref of [...kids(sp, "headerReference"), ...kids(sp, "footerReference")]) {
      const rel = rmap.get(ref.getAttributeNS(R, "id"));
      const src = rel && "word/" + rel.target;
      if (!src || !f[src]) { sp.removeChild(ref); continue; }
      const hdr = ref.localName === "headerReference";
      const part = `word/pf${k}_${src.split("/").pop()}`;
      const hd = parse(f[src]);
      if (dict) translateParas(hd.documentElement, dict);
      const outRels = new DOMParser().parseFromString(`<Relationships xmlns="${PR}"/>`, "application/xml");
      fix(hd.documentElement, src, outRels);
      M.files[part] = ser(hd);
      M.files[relsPath(part)] = ser(outRels);
      M.addOverride(part, hdr ? HDR_CT : FTR_CT);
      ref.setAttributeNS(R, "r:id", M.addRel(M.rels, hdr ? HDR_T : FTR_T, part.slice(5)));
    }
    completeHeaders(M, sp);
  }

  // styles: copy the used ones (and what they are based on) under new names
  const sroot = M.styles.documentElement;
  const want = [...used];
  for (let i = 0; i < want.length; i++) { const b = byId.get(want[i]); const on = b && kids(b, "basedOn")[0]; if (on && byId.has(wa(on, "val")) && !want.includes(wa(on, "val"))) want.push(wa(on, "val")); }
  // synthetic base: the imported document's defaults, so the portfolio's defaults never leak in
  const base = mk(M.styles, "style", { type: "paragraph", customStyle: "1", styleId: BASE }, mk(M.styles, "name", { val: `${P} Base` }), mk(M.styles, "semiHidden"));
  const dd = sty && kids(sty.documentElement, "docDefaults")[0];
  for (const [box, inner] of [["pPrDefault", "pPr"], ["rPrDefault", "rPr"]]) {
    const src = dd && kids(dd, box)[0] && kids(kids(dd, box)[0], inner)[0];
    const out = mk(M.styles, inner);
    if (src) for (const c of kids(src)) out.appendChild(M.styles.importNode(c, true));
    for (const [name, attrs] of Object.entries(RESET[inner])) if (!kids(out, name).length) out.appendChild(mk(M.styles, name, attrs));
    base.appendChild(out);
  }
  sroot.appendChild(base);
  for (const id of want) {
    const s = M.styles.importNode(byId.get(id), true);
    s.setAttributeNS(W, "w:styleId", P + id);
    s.removeAttributeNS(W, "default"); s.removeAttribute("w:default");
    const nm = kids(s, "name")[0];
    if (nm) nm.setAttributeNS(W, "w:val", `${P} ${wa(nm, "val")}`); else s.insertBefore(mk(M.styles, "name", { val: P + id }), s.firstChild);
    for (const tag of ["next", "link", "aliases"]) for (const e of kids(s, tag)) s.removeChild(e);
    for (const pp of kids(s, "pPr")) for (const np of kids(pp, "numPr")) pp.removeChild(np);
    const on = kids(s, "basedOn")[0];
    if (on) on.setAttributeNS(W, "w:val", byId.has(wa(on, "val")) ? P + wa(on, "val") : BASE);
    else if (wa(s, "type") === "paragraph") s.insertBefore(mk(M.styles, "basedOn", { val: BASE }), nm ? nm.nextSibling : s.firstChild);
    sroot.appendChild(s);
  }

  // body nodes; the final sectPr goes into the last paragraph so the section ends there
  const nodes = kids(body).filter((n) => n.localName !== "sectPr");
  const sect = kids(body, "sectPr")[0];
  let last = nodes[nodes.length - 1];
  if (!last || last.localName !== "p") {
    last = mk(d, "p", {}, mk(d, "pPr", {}, mk(d, "pStyle", { val: BASE }), mk(d, "spacing", { before: 0, after: 0, line: 240, lineRule: "auto" }), mk(d, "rPr", {}, mk(d, "sz", { val: 2 }), mk(d, "szCs", { val: 2 }))));
    nodes.push(last);
  }
  if (sect) setPPr(last, sect);
  if (bookmark) {
    const p0 = nodes.find((n) => n.localName === "p") || all(nodes[0], "p")[0];
    addBookmark(M, p0, bookmark);
  }
  return nodes.map((n) => M.doc.importNode(n, true));
}

function addBookmark(M, p, name) {
  const id = String(5000 + M.uid());
  const s = mk(p.ownerDocument, "bookmarkStart", { id, name }), e = mk(p.ownerDocument, "bookmarkEnd", { id });
  const pPr = kids(p, "pPr")[0];
  p.insertBefore(s, pPr ? pPr.nextSibling : p.firstChild);
  p.appendChild(e);
}

// ---------------------------------------------------------------------------------------------
// The portfolio skeleton: cover, checklist and the 13 divider headings (filled, optionally in BM)
function rPrClone(p) {
  const r = all(p, "r").find((x) => kids(x, "rPr").length);
  if (r) return kids(r, "rPr")[0].cloneNode(true);
  const mark = kids(pPrOf(p), "rPr")[0];
  return mark ? mark.cloneNode(true) : mk(p.ownerDocument, "rPr");
}
function addRun(p, rPr, s) {
  const doc = p.ownerDocument;
  const r = mk(doc, "r", {}, rPr.cloneNode(true));
  r.appendChild(tNode(doc, s));
  p.appendChild(r);
  return r;
}

export function skeleton({ lang = "en", info = {}, ticks = {} }) {
  const M = new Pkg(TPL);
  const ms = lang === "ms";
  const doc = M.doc, body = kids(doc.documentElement, "body")[0];
  const els = kids(body);
  const tables = els.filter((e) => e.localName === "tbl");
  const check = tables.find((t) => /^No\s*Item/.test(text(t).trim())) || tables[tables.length - 1];

  // Cover fields
  for (const p of els.filter((e) => e.localName === "p")) {
    const t = norm(text(p));
    const fld = FIELDS.find(([en]) => t.replace(/[\s:]+$/, "") === en);
    if (fld) {
      const rPr = rPrClone(p);
      if (ms) {
        // one tab stop for all labels, so the colons still line up with the longer Malay words
        for (const r of all(p, "r")) r.parentNode.removeChild(r);
        setPPr(p, mk(doc, "tabs", {}, mk(doc, "tab", { val: "left", pos: 2880 })));
        const r = mk(doc, "r", {}, rPr.cloneNode(true)); r.appendChild(tNode(doc, fld[1])); r.appendChild(mk(doc, "tab")); r.appendChild(tNode(doc, ":")); p.appendChild(r);
      }
      if (info[fld[2]]) addRun(p, rPr, " " + info[fld[2]]);
    }
    if (t === "semester" && info.semester) {
      const v = p.nextSibling && p.nextSibling.localName === "p" ? p.nextSibling : null;
      if (v && !text(v).trim()) { setPPr(v, mk(doc, "jc", { val: "center" })); addRun(v, rPrClone(v), info.semester); }
    }
  }
  if (ms) for (const e of els.filter((x) => x !== body.lastChild)) if (e.localName !== "sectPr") translateParas(e);

  // Checklist ticks (Student column)
  for (const tr of kids(check, "tr").slice(1)) {
    const tcs = kids(tr, "tc");
    const n = parseInt(text(tcs[0]), 10);
    if (!ticks[n] || !tcs[2]) continue;
    const p = kids(tcs[2], "p")[0];
    setPPr(p, mk(doc, "jc", { val: "center" }));
    const rPr = rPrClone(p);
    for (const b of kids(rPr, "b")) rPr.removeChild(b);
    addRun(p, rPr, "√");
  }

  // Divider headings (numbered list 1-13) and the SOP sub-items
  const after = els.slice(els.indexOf(check) + 1).filter((e) => e.localName !== "sectPr");
  const groups = [];
  for (const e of after) {
    const np = e.localName === "p" && all(e, "numPr")[0];
    if (np && text(e).trim()) {
      const lvl = Number(wa(kids(np, "ilvl")[0] || np, "val") || 0);
      if (lvl === 0) groups.push({ head: e, subs: [] }); else groups[groups.length - 1]?.subs.push(e);
    }
    body.removeChild(e);
  }
  return { M, doc, body, sect: kids(body, "sectPr")[0], groups, ms };
}

// ---------------------------------------------------------------------------------------------
// Word: the whole portfolio in one .docx
// content: { [itemNo]: [{ bytes, title }] }
export async function portfolioDocx(opts, content) {
  const S = skeleton(opts);
  const { M, doc, body, sect, groups, ms } = S;
  const dict = ms ? MS : null;
  let prevSection = false;
  const sectBreak = () => {
    const sp = sect.cloneNode(true);
    completeHeaders(M, sp);
    return mk(doc, "p", {}, mk(doc, "pPr", {}, mk(doc, "spacing", { before: 0, after: 0, line: 240, lineRule: "auto" }), mk(doc, "rPr", {}, mk(doc, "sz", { val: 2 }), mk(doc, "szCs", { val: 2 })), sp));
  };
  const toc = [];
  groups.forEach((g, gi) => {
    const n = gi + 1;
    if (!prevSection) setPPr(g.head, mk(doc, "pageBreakBefore"));
    addBookmark(M, g.head, `_PfSec${n}`);
    body.insertBefore(g.head, sect);
    g.subs.forEach((s) => body.insertBefore(s, sect));
    toc.push({ lvl: 0, no: `${n}.`, title: text(g.head).trim(), bm: `_PfSec${n}` });
    g.subs.forEach((s, i) => toc.push({ lvl: 1, no: `${n}.${i + 1}`, title: text(s).trim(), bm: `_PfSec${n}` }));
    prevSection = false;
    for (const node of figures(M, opts.evidence?.[n] || [])) body.insertBefore(node, sect);
    if (n === 1) { S.tocAt = g.head; return; }
    const docs = content[n] || [];
    if (!docs.length) return;
    body.insertBefore(sectBreak(), sect);
    docs.forEach((x, i) => {
      const bm = `_PfDoc${n}_${i + 1}`;
      const nodes = x.pages ? pagePics(M, x.pages, sect, bm) : importDocx(M, x.bytes, { dict: x.translate ? dict : null, bookmark: bm });
      for (const node of nodes) body.insertBefore(node, sect);
      if (x.title) toc.push({ lvl: 2, title: x.title, bm });
    });
    prevSection = true;
  });
  completeHeaders(M, sect);

  // Table of content with page numbers (Word fills them in when the file is opened)
  let at = S.tocAt.nextSibling;
  const R2 = (rPr) => rPr.cloneNode(true);
  const rPr = mk(doc, "rPr", {}, mk(doc, "rFonts", { ascii: "Arial", hAnsi: "Arial", eastAsia: "Arial", cs: "Arial" }), mk(doc, "sz", { val: 22 }), mk(doc, "szCs", { val: 22 }));
  const blank = mk(doc, "p", {}, mk(doc, "pPr", {}, mk(doc, "spacing", { after: 0 }), R2(rPr)));
  body.insertBefore(blank, at);
  for (const e of toc) {
    const indent = e.lvl ? 567 : 0, txt = 567;
    const r = R2(rPr);
    if (e.lvl === 2) r.insertBefore(mk(doc, "i"), r.firstChild.nextSibling);
    const p = mk(doc, "p", {}, mk(doc, "pPr", {},
      mk(doc, "tabs", {}, mk(doc, "tab", { val: "left", pos: indent + txt }), mk(doc, "tab", { val: "right", leader: "dot", pos: 9016 })),
      mk(doc, "spacing", { before: 0, after: e.lvl === 2 ? 40 : 120, line: 240, lineRule: "auto" }),
      mk(doc, "ind", { left: indent + txt, hanging: txt }), R2(rPr)));
    const run = (child) => { const x = mk(doc, "r", {}, R2(r)); x.appendChild(child); p.appendChild(x); return x; };
    if (e.no) { run(tNode(doc, e.no)); run(mk(doc, "tab")); } else run(mk(doc, "tab"));
    run(tNode(doc, e.title));
    run(mk(doc, "tab"));
    run(mk(doc, "fldChar", { fldCharType: "begin", dirty: "true" }));
    const it = mk(doc, "instrText"); it.setAttributeNS(XMLNS, "xml:space", "preserve"); it.textContent = ` PAGEREF ${e.bm} \\h `; run(it);
    run(mk(doc, "fldChar", { fldCharType: "separate" }));
    run(tNode(doc, e.page ? String(e.page) : " "));
    run(mk(doc, "fldChar", { fldCharType: "end" }));
    body.insertBefore(p, at);
  }

  // unique drawing ids across the merged document
  let id = 1;
  for (const dp of all(doc, "docPr", WP)) dp.setAttribute("id", String(id++));
  for (const [path, bytes] of Object.entries(M.files)) {
    if (!/^word\/pf\d+_(header|footer)\d*\.xml$/.test(path)) continue;
    const hd = parse(bytes);
    const dps = all(hd, "docPr", WP);
    if (!dps.length) continue;
    for (const dp of dps) dp.setAttribute("id", String(id++));
    M.files[path] = ser(hd);
  }
  // ask Word to fill in the page numbers of the table of content
  const st = parse(M.files["word/settings.xml"]);
  const sr = st.documentElement;
  if (!kids(sr, "updateFields").length) {
    const before = kids(sr).find((c) => ["hdrShapeDefaults", "footnotePr", "endnotePr", "compat", "docVars", "rsids"].includes(c.localName));
    sr.insertBefore(mk(st, "updateFields", { val: "true" }), before || null);
  }
  M.files["word/settings.xml"] = ser(st);
  return M.save();
}


// Evidence photos under a divider heading: picture centred (at most 15 x 10.5 cm), caption below.
const PIC = "http://schemas.openxmlformats.org/drawingml/2006/picture";
function picPara(M, f, maxW, maxH, pPr) {
  const k = M.uid();
  const name = `media/pf_ev${k}.jpg`;
  M.files["word/" + name] = f.bytes;
  M.ensureDefault("jpg", "image/jpeg");
  const rid = M.addRel(M.rels, IMG_T, name);
  let wcm = maxW, hcm = (maxW * f.h) / f.w;
  if (hcm > maxH) { hcm = maxH; wcm = (maxH * f.w) / f.h; }
  const cx = Math.round(wcm * 360000), cy = Math.round(hcm * 360000);
  const xml = `<w:p xmlns:w="${W}" xmlns:r="${R}" xmlns:wp="${WP}" xmlns:a="${A}" xmlns:pic="${PIC}"><w:pPr>${pPr}</w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="1" name="Gambar ${k}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="${PIC}"><pic:pic><pic:nvPicPr><pic:cNvPr id="0" name="gambar${k}.jpg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
  return M.doc.importNode(new DOMParser().parseFromString(xml, "application/xml").documentElement, true);
}
// Pages of an uploaded PDF, one picture per page, ending its own section.
function pagePics(M, pages, sect, bookmark) {
  const nodes = pages.map((pg, i) => picPara(M, pg, 15.9, 24.6, `${i ? "<w:pageBreakBefore/>" : ""}<w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:ind w:left="0" w:hanging="0"/><w:jc w:val="center"/>`));
  if (!nodes.length) return nodes;
  const sp = sect.cloneNode(true);
  completeHeaders(M, sp);
  setPPr(nodes[nodes.length - 1], sp);
  if (bookmark) addBookmark(M, nodes[0], bookmark);
  return nodes;
}
function figures(M, list) {
  const doc = M.doc, out = [];
  list.forEach((f) => {
    const k = M.uid();
    const name = `media/pf_ev${k}.jpg`;
    M.files["word/" + name] = f.bytes;
    M.ensureDefault("jpg", "image/jpeg");
    const rid = M.addRel(M.rels, IMG_T, name);
    let wcm = 15, hcm = (15 * f.h) / f.w;
    if (hcm > 10.5) { hcm = 10.5; wcm = (10.5 * f.w) / f.h; }
    const cx = Math.round(wcm * 360000), cy = Math.round(hcm * 360000);
    const xml = `<w:p xmlns:w="${W}" xmlns:r="${R}" xmlns:wp="${WP}" xmlns:a="${A}" xmlns:pic="${PIC}"><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="60" w:line="240" w:lineRule="auto"/><w:ind w:left="0" w:hanging="0"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="1" name="Evidens ${k}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="${PIC}"><pic:pic><pic:nvPicPr><pic:cNvPr id="0" name="evidens${k}.jpg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
    out.push(doc.importNode(new DOMParser().parseFromString(xml, "application/xml").documentElement, true));
    const rPr = mk(doc, "rPr", {}, mk(doc, "rFonts", { ascii: "Arial", hAnsi: "Arial", eastAsia: "Arial", cs: "Arial" }), mk(doc, "i"), mk(doc, "sz", { val: 20 }), mk(doc, "szCs", { val: 20 }));
    const cap = mk(doc, "p", {}, mk(doc, "pPr", {}, mk(doc, "spacing", { before: 0, after: 240, line: 240, lineRule: "auto" }), mk(doc, "ind", { left: 0, hanging: 0 }), mk(doc, "jc", { val: "center" }), rPr.cloneNode(true)));
    addRun(cap, rPr, f.caption);
    out.push(cap);
  });
  return out;
}

// ---------------------------------------------------------------------------------------------
// PDF: the same filled template, drawn as HTML (sizes taken from the .docx itself)
const EMU_PT = 12700;
let measureCtx;
function textWidthPt(s, ptSize, bold, font) {
  measureCtx = measureCtx || document.createElement("canvas").getContext("2d");
  measureCtx.font = `${bold ? "bold " : ""}${ptSize}pt ${font}`;
  return measureCtx.measureText(s).width * 0.75; // px -> pt
}
function runProps(rPr, def) {
  const o = { ...def };
  if (!rPr) return o;
  const sz = kids(rPr, "sz")[0]; if (sz) o.sz = Number(wa(sz, "val")) / 2;
  const b = kids(rPr, "b")[0]; if (b) o.b = wa(b, "val") !== "0" && wa(b, "val") !== "false";
  const u = kids(rPr, "u")[0]; if (u) o.u = wa(u, "val") !== "none";
  const i = kids(rPr, "i")[0]; if (i) o.i = wa(i, "val") !== "0";
  const f = kids(rPr, "rFonts")[0]; if (f && wa(f, "ascii")) o.font = wa(f, "ascii");
  const c = kids(rPr, "color")[0]; if (c && /^[0-9A-F]{6}$/i.test(wa(c, "val"))) o.color = "#" + wa(c, "val");
  return o;
}
const fontCss = (f) => `'${f.replace(/'/g, "")}', ${/times/i.test(f) ? "serif" : "Arial, Helvetica, sans-serif"}`;
const escH = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function paraHtml(p, ctx) {
  const pPr = kids(p, "pPr")[0];
  const mark = runProps(pPr && kids(pPr, "rPr")[0], ctx.def);
  const sp = pPr && kids(pPr, "spacing")[0];
  const after = sp && wa(sp, "after") != null ? Number(wa(sp, "after")) : ctx.after;
  const before = sp && wa(sp, "before") != null ? Number(wa(sp, "before")) : 0;
  const line = sp && wa(sp, "line") != null ? Number(wa(sp, "line")) : ctx.line;
  const rule = (sp && wa(sp, "lineRule")) || "auto";
  const jc = pPr && kids(pPr, "jc")[0] && wa(kids(pPr, "jc")[0], "val");
  const align = { center: "center", both: "justify", right: "right", end: "right" }[jc] || "left";
  let left = 0, first = 0;
  let html = "", x = 0, maxSz = mark.sz;
  const np = pPr && kids(pPr, "numPr")[0];
  if (np && text(p).trim()) {
    const lvl = Number(wa(kids(np, "ilvl")[0], "val") || 0), nid = wa(kids(np, "numId")[0], "val");
    const c = (ctx.num[nid] = ctx.num[nid] || [0, 0]);
    if (lvl === 0) { c[0]++; c[1] = 0; } else c[1]++;
    const label = lvl === 0 ? `${c[0]}.` : `${c[0] || 1}.${c[1]}`;
    const r0 = runProps(kids(all(p, "r")[0] || p, "rPr")[0], mark);
    const pos = 36;
    html += `<span style="display:inline-block;width:${pos}pt;font-size:${r0.sz}pt;font-family:${fontCss(r0.font)}">${label}</span>`;
    x = pos;
  }
  const tabs = pPr && kids(pPr, "tabs")[0] ? kids(kids(pPr, "tabs")[0], "tab").map((t) => Number(wa(t, "pos")) / 20) : [];
  for (const r of all(p, "r")) {
    const o = runProps(kids(r, "rPr")[0], mark);
    maxSz = Math.max(maxSz, o.sz);
    const st = `font-family:${fontCss(o.font)};font-size:${o.sz}pt;${o.b ? "font-weight:bold;" : ""}${o.u ? "text-decoration:underline;" : ""}${o.i ? "font-style:italic;" : ""}${o.color ? `color:${o.color};` : ""}`;
    for (const c of kids(r)) {
      if (c.localName === "t") { html += `<span style="${st}">${escH(c.textContent).replace(/ {2,}/g, (m) => "&nbsp;".repeat(m.length))}</span>`; x += textWidthPt(c.textContent, o.sz, o.b, o.font); }
      else if (c.localName === "tab") { const stop = tabs.find((t) => t > x + 1) ?? (Math.floor(x / 36) + 1) * 36; html += `<span style="display:inline-block;width:${Math.max(0, stop - x)}pt"></span>`; x = stop; }
      else if (c.localName === "br") html += "<br>";
      else if (c.localName === "drawing") {
        const ext = all(c, "extent", WP)[0], blip = all(c, "blip", A)[0];
        const rid = blip && blip.getAttributeNS(R, "embed");
        const src = rid && ctx.img(rid);
        if (ext && src) html += `<img src="${src}" style="width:${Number(ext.getAttribute("cx")) / EMU_PT}pt;height:${Number(ext.getAttribute("cy")) / EMU_PT}pt;vertical-align:bottom">`;
      }
    }
  }
  const lh = rule === "auto" ? `${(line / 240) * 1.15}` : `${line / 20}pt`;
  return `<p style="margin:${before / 20}pt 0 ${after / 20}pt ${left}pt;text-indent:${first}pt;text-align:${align};line-height:${lh};font-family:${fontCss(mark.font)};font-size:${maxSz}pt;white-space:pre-wrap;min-height:${maxSz}pt">${html || "&nbsp;"}</p>`;
}
function tableHtml(t, ctx) {
  const grid = kids(kids(t, "tblGrid")[0] || t, "gridCol").map((g) => Number(wa(g, "w")) / 20);
  const tblPr = kids(t, "tblPr")[0];
  const ind = tblPr && kids(tblPr, "tblInd")[0] ? Number(wa(kids(tblPr, "tblInd")[0], "w")) / 20 : 0;
  let h = `<table style="border-collapse:collapse;table-layout:fixed;margin-left:${ind}pt;width:${grid.reduce((a, b) => a + b, 0)}pt">`;
  h += `<colgroup>${grid.map((w) => `<col style="width:${w}pt">`).join("")}</colgroup>`;
  for (const tr of kids(t, "tr")) {
    const trPr = kids(tr, "trPr")[0], th = trPr && kids(trPr, "trHeight")[0];
    h += `<tr style="${th ? `height:${Number(wa(th, "val")) / 20}pt` : ""}">`;
    for (const tc of kids(tr, "tc")) {
      const tcPr = kids(tc, "tcPr")[0];
      const span = tcPr && kids(tcPr, "gridSpan")[0] ? Number(wa(kids(tcPr, "gridSpan")[0], "val")) : 1;
      const vm = tcPr && kids(tcPr, "vMerge")[0];
      if (vm && wa(vm, "val") !== "restart") { h += ""; continue; }
      const bd = tcPr && kids(tcPr, "tcBorders")[0];
      const side = (s) => { const b = bd && kids(bd, s)[0]; return b && !["nil", "none"].includes(wa(b, "val")) ? `${Math.max(0.5, Number(wa(b, "sz") || 4) / 8)}pt solid #000` : "none"; };
      const va = tcPr && kids(tcPr, "vAlign")[0] ? wa(kids(tcPr, "vAlign")[0], "val") : "top";
      h += `<td colspan="${span}" style="vertical-align:${va === "center" ? "middle" : va};padding:0 5.4pt;border-top:${side("top")};border-left:${side("left")};border-bottom:${side("bottom")};border-right:${side("right")}">`;
      for (const c of kids(tc)) if (c.localName === "p") h += paraHtml(c, ctx); else if (c.localName === "tbl") h += tableHtml(c, ctx);
      h += "</td>";
    }
    h += "</tr>";
  }
  return h + "</table>";
}
function u8ToB64(u8) { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }

// Returns HTML pages for the PDF: { front: cover + checklist, heads: [13 divider pages], tocAt }
export function skeletonHtml(opts) {
  const S = skeleton(opts);
  const rels = new Map([...S.M.rels.getElementsByTagNameNS(PR, "Relationship")].map((r) => [r.getAttribute("Id"), r.getAttribute("Target")]));
  const ctx = {
    def: { sz: 11, font: "Calibri" }, after: 160, line: 259, num: {},
    img: (rid) => { const t = rels.get(rid); const b = t && S.M.files["word/" + t]; return b ? `data:image/${t.split(".").pop()};base64,${u8ToB64(b)}` : null; },
  };
  const body = S.body;
  const parts = [];
  for (const e of kids(body)) {
    if (e.localName === "p") {
      // the cover ends at the page break Word made from its blank lines: start the checklist
      // (its logo line and title) on a new page, without the cover's trailing blank lines
      if (/^(PRACTICUM CHECKLIST|SENARAI SEMAK PRAKTIKUM)$/.test(text(e).trim())) {
        const blank = (h) => h.endsWith(">&nbsp;</p>");
        let at = parts.length;
        while (at > 0 && blank(parts[at - 1])) at--;
        if (at && parts[at - 1].includes("<img")) at--; else at = parts.length;
        let cut = at;
        while (cut > 0 && parts[cut - 1].endsWith(">&nbsp;</p>")) cut--;
        parts.splice(cut, at - cut, `<div class="html2pdf__page-break"></div>`);
      }
      parts.push(paraHtml(e, ctx));
    } else if (e.localName === "tbl") parts.push(tableHtml(e, ctx));
  }
  const front = parts.join("");
  const heads = S.groups.map((g) => [g.head, ...g.subs].map((p) => paraHtml(p, ctx)).join(""));
  const titles = S.groups.map((g) => ({ title: text(g.head).trim(), subs: g.subs.map((s) => text(s).trim()) }));
  return { front, heads, titles };
}
