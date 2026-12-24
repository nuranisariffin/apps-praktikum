// Real .docx export that follows the OUM templates (page size, margins, fonts,
// column widths, and the template code in the Word header).
// It converts the rendered #doc HTML, so manual edits made in the app are kept.
import {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType,
  BorderStyle, ShadingType, Header, ImageRun, TableLayoutType, VerticalAlign, HeightRule,
} from "docx";

const A4 = { width: 11906, height: 16838 };
// Widths are in twips (1/20 pt), measured from the OUM template files.
export const SPECS = {
  // OUM Lesson Plan V2 (2026), English: PGDT HPGD4606_APPENDIX 1_V2(2026).docx
  v3: {
    page: { width: 11909, height: 16834 }, margin: { top: 720, right: 720, bottom: 720, left: 720, header: 720 },
    font: "Arial", size: 20, line: 276, kodHeader: true, logoPt: 109,
    widths: {
      "r-title": [10745], "r-head": [1875, 255, 2685, 2730, 285, 2955], "r-lo": [2400, 255, 8090],
      "r-steps": [1877, 2342, 2552, 1417, 2410],
    },
    headLine: 360,
  },
  // OUM V2 (2026), Bahasa Melayu (template-rph-v3-2)
  v2: {
    page: A4, margin: { top: 720, right: 700, bottom: 720, left: 440, header: 720 },
    font: "Times New Roman", size: 24, line: 276, kodHeader: true, logoPt: 145,
    widths: {
      "r-title": [10760], "r-head#0": [2620, 240, 2020, 3060, 240, 2580], "r-head#1": [2620, 240, 7900],
      "r-steps": [1880, 2360, 2540, 2020, 1960],
    },
    headLine: 300,
  },
  // OUM Format 1 (template-rph-v3-1), HP Kognitif/Psikomotor/Afektif
  v1: {
    page: A4, margin: { top: 720, right: 690, bottom: 720, left: 440, header: 720 },
    font: "Times New Roman", size: 24, line: 276, kodHeader: true, logoPt: 208,
    widths: {
      "r-title": [10780], "r-head": [1700, 280, 1700, 2560, 280, 4260], "r-hp": [3593, 3593, 3594],
      "r-steps": [1980, 2840, 1980, 2400, 1580],
    },
    headLine: 300,
  },
  // 2. TEMPLATE_ ATTENDANCE SHEET.docx (US Letter)
  att: {
    page: { width: 12240, height: 15840 }, margin: { top: 851, right: 900, bottom: 1134, left: 1170, header: 720 },
    font: "Arial", size: 20, line: 240, kodHeader: false, logoPt: 109,
    widths: { "r-att": [662, 2027, 1583, 1300, 1300, 1705, 1583] },
    rowHeight: { "r-att": 512 }, center: { "r-att": true }, thPlain: true,
  },
  // 6. TEMPLATE WEEKLY JOURNAL.docx
  wj: {
    page: A4, margin: { top: 1135, right: 1440, bottom: 1440, left: 1440, header: 708 },
    font: "Arial", size: 22, line: 240, kodHeader: true, logoPt: 109,
    widths: { "r-wj": [2943, 2552, 2268, 2268] },
    rowHeight: { "r-wj": 467, "r-wj-body": 8500 }, thPlain: true,
  },
};

const LINE = { style: BorderStyle.SINGLE, size: 4, color: "000000" };
const NONE = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const ALL = { top: LINE, bottom: LINE, left: LINE, right: LINE };
const NO = { top: NONE, bottom: NONE, left: NONE, right: NONE };

// ---- inline HTML -> runs / paragraphs ----
function blocks(node, sp, base = {}) {
  const out = [];
  let runs = [];
  const flush = (opts = {}) => {
    if (runs.length || opts.force) out.push(new Paragraph({ children: runs, spacing: { after: 0, line: sp.line }, ...base.para, ...opts.para }));
    runs = [];
  };
  const inline = (n, fmt) => {
    if (n.nodeType === 3) {
      let t = n.textContent.replace(/\s+/g, " ");
      if (!runs.length) t = t.replace(/^ /, "");
      if (t) runs.push(new TextRun({ text: t, ...fmt }));
      return;
    }
    if (n.nodeType !== 1) return;
    const tag = n.tagName;
    if (tag === "BR") { runs.push(new TextRun({ text: "", break: 1, ...fmt })); return; }
    if (["P", "DIV", "OL", "UL", "LI", "TABLE"].includes(tag)) { block(n, fmt); return; }
    const f = { ...fmt };
    if (tag === "B" || tag === "STRONG") f.bold = true;
    if (tag === "I" || tag === "EM") f.italics = true;
    if (tag === "U") f.underline = {};
    n.childNodes.forEach((c) => inline(c, f));
  };
  const block = (n, fmt) => {
    flush();
    if (n.tagName === "OL" || n.tagName === "UL") {
      let i = 0;
      for (const li of n.children) {
        if (li.tagName !== "LI") continue;
        i++;
        runs.push(new TextRun({ text: n.tagName === "OL" ? `${i}.\t` : "•\t", ...fmt }));
        li.childNodes.forEach((c) => inline(c, fmt));
        flush({ para: { indent: { left: 300, hanging: 300 }, tabStops: [{ type: "left", position: 300 }] } });
      }
      return;
    }
    n.childNodes.forEach((c) => inline(c, fmt));
    flush();
  };
  node.childNodes.forEach((c) => inline(c, base.run || {}));
  flush();
  if (!out.length) out.push(new Paragraph({ children: [], spacing: { after: 0 }, ...base.para }));
  return out;
}

function widthsFor(sp, cls, idx, ncols) {
  const w = sp.widths[`${cls}#${idx}`] || sp.widths[cls];
  if (w && w.length === ncols) return w;
  const total = (w || [sp.page.width - sp.margin.left - sp.margin.right]).reduce((a, b) => a + b, 0);
  return Array.from({ length: ncols }, () => Math.floor(total / ncols));
}

function convTable(t, sp, counters) {
  const cls = ["r-steps", "r-hp", "r-head", "r-lo", "r-att", "r-wj"].find((c) => t.classList.contains(c)) || "r-head";
  const idx = (counters[cls] = (counters[cls] ?? -1) + 1);
  const bare = t.classList.contains("bare") || t.classList.contains("line") || cls === "r-lo";
  const trs = [...t.querySelectorAll(":scope > thead > tr, :scope > tbody > tr, :scope > tr")];
  const ncols = Math.max(...trs.map((tr) => [...tr.cells].reduce((a, c) => a + (c.colSpan || 1), 0)));
  const widths = widthsFor(sp, cls, idx, ncols);
  const line = bare ? sp.headLine || sp.line : sp.line;
  const rows = trs.map((tr, ri) => {
    let col = 0;
    const isHead = tr.parentElement.tagName === "THEAD";
    const cells = [...tr.cells].map((c) => {
      const span = c.colSpan || 1;
      const w = widths.slice(col, col + span).reduce((a, b) => a + b, 0);
      col += span;
      const th = c.tagName === "TH";
      const dark = th && !sp.thPlain;
      const center = th || (sp.center?.[cls]) || c.classList.contains("c");
      const wk = c.classList.contains("wk");
      let borders = bare ? NO : ALL;
      if (t.classList.contains("line") && c.classList.contains("v")) borders = { ...NO, bottom: LINE };
      return new TableCell({
        width: { size: w, type: WidthType.DXA },
        columnSpan: span > 1 ? span : undefined,
        borders,
        verticalAlign: th || cls === "r-att" ? VerticalAlign.CENTER : VerticalAlign.TOP,
        shading: dark ? { type: ShadingType.CLEAR, color: "auto", fill: "000000" } : undefined,
        margins: { top: 40, bottom: 40, left: 100, right: 100 },
        children: blocks(c, { ...sp, line }, {
          run: dark ? { bold: true, color: "FFFFFF" } : th ? { bold: true } : c.classList.contains("lbl") || wk ? { bold: true } : {},
          para: { ...(center ? { alignment: AlignmentType.CENTER } : {}), ...(isHead ? { keepNext: true } : {}) },
        }),
      });
    });
    let h = sp.rowHeight?.[cls];
    if (cls === "r-wj" && !isHead) h = sp.rowHeight["r-wj-body"];
    return new TableRow({ children: cells, tableHeader: isHead && cls === "r-att", cantSplit: isHead || cls === "r-att", height: h ? { value: h, rule: HeightRule.ATLEAST } : undefined });
  });
  return new Table({
    rows, layout: TableLayoutType.FIXED, columnWidths: widths,
    width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA },
    borders: bare ? { ...NO, insideHorizontal: NONE, insideVertical: NONE } : { ...ALL, insideHorizontal: LINE, insideVertical: LINE },
  });
}

function titleBar(text, sp) {
  const w = sp.widths["r-title"]?.[0] || sp.page.width - sp.margin.left - sp.margin.right;
  return new Table({
    layout: TableLayoutType.FIXED, columnWidths: [w], width: { size: w, type: WidthType.DXA },
    borders: { ...ALL, insideHorizontal: LINE, insideVertical: LINE },
    rows: [new TableRow({ height: { value: 400, rule: HeightRule.ATLEAST }, children: [new TableCell({
      width: { size: w, type: WidthType.DXA }, borders: ALL, verticalAlign: VerticalAlign.CENTER,
      shading: { type: ShadingType.CLEAR, color: "auto", fill: "000000" },
      children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text, bold: true, color: "FFFFFF" })] })],
    })] })],
  });
}

async function logoPara(img, sp) {
  const src = img.getAttribute("src") || "";
  const m = src.match(/^data:image\/(png|jpe?g|gif|bmp);base64,(.*)$/i);
  if (!m) return null;
  const bin = atob(m[2]);
  const data = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i);
  const ar = (img.naturalWidth && img.naturalHeight) ? img.naturalWidth / img.naturalHeight
    : (Number(img.getAttribute("width")) / Number(img.getAttribute("height"))) || 3;
  let wPt = sp.logoPt, hPt = wPt / ar;
  if (hPt > 70) { hPt = 70; wPt = hPt * ar; }
  const px = (pt) => Math.round((pt * 96) / 72);
  return new Paragraph({
    alignment: AlignmentType.CENTER, spacing: { after: 60 },
    children: [new ImageRun({ type: m[1].toLowerCase().replace("jpeg", "jpg"), data, transformation: { width: px(wPt), height: px(hPt) } })],
  });
}

export async function htmlToDocx(html, specKey) {
  const sp = SPECS[specKey] || SPECS.v3;
  const root = document.createElement("div");
  root.innerHTML = html;
  const body = [];
  const counters = {};
  let kod = "";
  for (const el of root.children) {
    const c = el.classList;
    if (c.contains("r-kod")) { if (sp.kodHeader) { kod = el.textContent.trim(); continue; } }
    if (c.contains("r-kodbox")) {
      body.push(new Table({
        alignment: AlignmentType.RIGHT, layout: TableLayoutType.FIXED, columnWidths: [2000], width: { size: 2000, type: WidthType.DXA },
        borders: { ...ALL, insideHorizontal: LINE, insideVertical: LINE },
        rows: [new TableRow({ children: [new TableCell({ width: { size: 2000, type: WidthType.DXA }, borders: ALL,
          children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: el.textContent.trim(), bold: true, size: 16, font: "Arial" })] })] })] })],
      }));
      continue;
    }
    if (c.contains("r-logo")) { const img = el.querySelector("img"); const p = img && (await logoPara(img, sp)); if (p) body.push(p); continue; }
    if (c.contains("r-title") && !c.contains("plain")) { body.push(titleBar(el.textContent.trim(), sp)); body.push(new Paragraph({ children: [], spacing: { after: 0 } })); continue; }
    if (c.contains("r-title") || c.contains("r-ftitle")) {
      body.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60, line: 360 }, children: [new TextRun({ text: el.textContent.trim(), bold: true, size: c.contains("r-ftitle") ? 24 : undefined })] }));
      continue;
    }
    if (el.tagName === "TABLE") { body.push(convTable(el, sp, counters)); body.push(new Paragraph({ children: [], spacing: { after: 0 } })); continue; }
    const center = el.style?.textAlign === "center" || el.getAttribute("align") === "center";
    body.push(...blocks(el, sp, { para: { spacing: { before: 60, after: 60, line: sp.line }, ...(center ? { alignment: AlignmentType.CENTER } : {}) } }));
  }
  const headers = kod ? { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: kod, bold: true, size: 18, font: "Arial" })] })] }) } : undefined;
  const doc = new Document({
    styles: { default: { document: { run: { font: sp.font, size: sp.size } } } },
    sections: [{
      properties: { page: { size: sp.page, margin: { ...sp.margin, footer: 720, gutter: 0 } } },
      headers,
      children: body,
    }],
  });
  return Packer.toBlob(doc);
}
