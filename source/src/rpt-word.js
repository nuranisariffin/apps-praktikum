// Word file of the yearly plan (RPT): A4 landscape, same order of parts as the preview.
import {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, BorderStyle,
  ShadingType, TableLayoutType, VerticalAlign, HeightRule, PageOrientation, Footer, PageNumber, ImageRun,
} from "docx";
import { FRONT, takwimNote, headLine } from "./rpt.js";

const LINE = { style: BorderStyle.SINGLE, size: 4, color: "000000" }, NONE = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const ALL = { top: LINE, bottom: LINE, left: LINE, right: LINE }, NO = { top: NONE, bottom: NONE, left: NONE, right: NONE };
const FULL = 15700; // text width in twips
const C = AlignmentType.CENTER, isArab = (s) => /[؀-ۿ]/.test(s) && !/^[A-Za-z]/.test(s);
const para = (t, o = {}) => {
  const rtl = isArab(t);
  return new Paragraph({ alignment: o.c ? C : undefined, bidirectional: rtl, spacing: { before: o.before || 0, after: o.after || 0, line: o.line }, pageBreakBefore: o.pb, keepNext: o.keep,
    children: [new TextRun({ text: t, bold: o.b, size: o.size, rightToLeft: rtl || undefined })] });
};
const paras = (s, o) => String(s || "").split("\n").map((x) => para(x, o));
const td = (w, s, o = {}) => new TableCell({
  width: { size: w, type: WidthType.DXA }, borders: o.no ? NO : o.under ? { ...NO, bottom: LINE } : ALL, columnSpan: o.span, rowSpan: o.rows > 1 ? o.rows : undefined,
  verticalAlign: o.mid ? VerticalAlign.CENTER : VerticalAlign.TOP, shading: o.fill ? { type: ShadingType.CLEAR, color: "auto", fill: o.fill } : undefined,
  margins: { top: 30, bottom: 30, left: 70, right: 70 }, children: Array.isArray(s) ? s : paras(s, o),
});
const table = (cols, rows, o = {}) => new Table({
  layout: TableLayoutType.FIXED, columnWidths: cols, width: { size: cols.reduce((a, b) => a + b, 0), type: WidthType.DXA }, alignment: o.left ? undefined : C, rows,
});
const row = (cells, o = {}) => new TableRow({ children: cells, tableHeader: o.head, cantSplit: true, height: o.h ? { value: o.h, rule: HeightRule.ATLEAST } : undefined });
const h = (t) => para(t, { b: true, size: 26, c: true, pb: true, after: 200 });
const gap = (n = 0) => para("", { after: n });

// Logo at the left, text in the middle, as on the cover and above the plan table.
async function logoRun(P, maxW, maxH) {
  const m = /^data:image\/png;base64,(.*)$/.exec(P.logo || "");
  if (!m) return null;
  const im = new Image(); im.src = P.logo; await im.decode();
  const z = Math.min(maxW / im.naturalWidth, maxH / im.naturalHeight);
  return new ImageRun({ type: "png", data: Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0)), transformation: { width: Math.round(im.naturalWidth * z), height: Math.round(im.naturalHeight * z) } });
}
const logoHead = (img, lines, size, w) => table([w, FULL - 2 * w, w], [row([
  td(w, [new Paragraph({ children: img ? [img] : [] })], { no: true, mid: true }),
  td(FULL - 2 * w, lines.map((t) => para(t, { b: true, c: true, size })), { no: true, mid: true }), td(w, "", { no: true }),
])]);

function planTable(P) {
  const W = [1080, 2020, 2470, 3450, 2780, 2550, 1350], z = 15, G = "E4EEDC";
  const wk = (r, rows) => td(W[0], [...(r.wk ? [para(r.wk, { b: true, c: true, size: z })] : []), para(r.dates, { c: true, size: z })], { rows, fill: r.t === "hol" ? G : undefined });
  const out = [row(P.head.map((t, i) => td(W[i], t, { b: true, c: true, size: z, mid: true, fill: "CFE0C3" })), { head: true })];
  const sum = (a, b) => W.slice(a, b).reduce((x, y) => x + y, 0);
  for (const r of P.rows) {
    if (r.t === "hol") out.push(row([wk(r), td(sum(1, 7), r.text, { span: 6, c: true, b: true, size: z, mid: true, fill: G })]));
    else if (r.t === "full") out.push(row([wk(r), td(sum(1, 6), r.text, { span: 5, c: true, b: true, size: z, mid: true }), td(W[6], r.cat, { size: z })]));
    else r.lanes.forEach((l, i) => out.push(row([
      ...(i ? [] : [wk(r, r.lanes.length)]),
      ...["tema", "sk", "sp", "obj", "akt"].map((f, j) => td(W[j + 1], l[f], { size: z })),
      ...(i ? [] : [td(W[6], r.cat, { size: z, rows: r.lanes.length })]),
    ])));
  }
  return table(W, out);
}

export async function rptDocx(P) {
  const F = FRONT, half = Math.ceil(P.takwim.length / 2), rest = P.takwim.slice(half);
  const tkW = [900, 1650, 5150], tkRow = (x) => (x ? x.map((t, i) => td(tkW[i], t, { size: 14, c: i < 2, fill: x[0] === "–" ? "E4EEDC" : undefined })) : tkW.map((w) => td(w, "", { no: true })));
  const tkHead = ["Minggu", "Tarikh", "Cuti / Catatan"].map((t, i) => td(tkW[i], t, { b: true, c: true, size: 14, fill: "CFE0C3" }));
  const jw = [1700, ...Array(10).fill(1380)];
  const body = [
    logoHead(await logoRun(P, 160, 96), [F.kpm], 22, 2600),
    para("RANCANGAN PENGAJARAN TAHUNAN", { b: true, size: 52, c: true, before: 600, after: 80 }),
    para(`(RPT) SESI ${P.year}`, { size: 28, c: true, after: 360 }),
    para(P.mp.toUpperCase(), { b: true, size: 40, c: true, after: 80 }), para(P.th, { b: true, size: 30, c: true, after: 80 }),
    para(P.kur, { size: 22, c: true, after: 40 }), para(P.group.name, { b: true, size: 22, c: true, after: 500 }),
    table([2400, 6600], [["NAMA GURU", P.guru], ["KELAS", P.kelas], ["SEKOLAH", P.sek]].map(([a, b]) => row([td(2400, a, { b: true, no: true, size: 22 }), td(6600, b, { under: true, size: 22 })], { h: 460 }))),
    h("ISI KANDUNGAN"), table([800, 8200], F.isi.map((x, i) => row([td(800, `${i + 1}.`, { c: true, size: 22 }), td(8200, x, { size: 22 })], { h: 400 }))),
    h("RUKUN NEGARA"), para(F.rn1, { size: 22, after: 120 }), ...F.rn2.map((x) => para("•  " + x, { size: 22, after: 60 })), para(F.rn3, { size: 22, before: 120, after: 120 }), ...F.rn4.map((x, i) => para(`${i + 1}.  ${x}`, { b: true, size: 22, after: 60 })),
    h("FALSAFAH PENDIDIKAN KEBANGSAAN"), para(F.fpk, { size: 22, line: 360, after: 500 }),
    para("VISI DAN MISI KEMENTERIAN PENDIDIKAN MALAYSIA", { b: true, size: 26, c: true, after: 200 }),
    para("VISI", { b: true, size: 22, c: true }), para(F.visi, { size: 22, c: true, after: 200 }), para("MISI", { b: true, size: 22, c: true }), para(F.misi, { size: 22, c: true }),
    h("MAKLUMAT GURU"), table([3600, 7600], F.guru.map((x) => row([td(3600, x, { b: true, size: 22, fill: "E4EEDC", mid: true }), td(7600, x === "Nama" ? P.guru : x === "Kelas Diajar" ? P.kelas : "", { size: 22, mid: true })], { h: 480 }))),
    h("JADUAL WAKTU PERSENDIRIAN"), table(jw, [["Hari / Masa", 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], ...["Waktu", ...P.group.days].map((d) => [d, ...Array(10).fill("")])].map((r, i) => row(r.map((t, j) => td(jw[j], String(t), { b: !i || !j, c: true, mid: true, size: 20, fill: !i || !j ? "E4EEDC" : undefined })), { h: i ? 800 : 440 }))),
    h("TAKWIM PERSEKOLAHAN " + P.year), para(takwimNote(P), { size: 15, c: true, after: 120 }),
    table([...tkW, 250, ...tkW], [row([...tkHead, td(250, "", { no: true }), ...tkHead]), ...P.takwim.slice(0, half).map((x, i) => row([...tkRow(x), td(250, "", { no: true }), ...tkRow(rest[i])]))]),
    para("", { pb: true, size: 2, line: 20 }), logoHead(await logoRun(P, 110, 62), [F.kpm, `RANCANGAN PENGAJARAN TAHUNAN ${P.year}`, `${P.mp.toUpperCase()} · ${P.th.toUpperCase()}`], 19, 1900),
    para("", { size: 2, line: 20 }), table([FULL / 2, FULL / 2], [row([td(FULL / 2, P.group.name, { b: true, size: 18, no: true }), td(FULL / 2, headLine(P), { b: true, size: 18, no: true })])]), para("", { size: 2, line: 20 }),
    planTable(P),
    h("PENGESAHAN"), table([5200, 5200, 5200], [row(F.sah.map(([a, b]) => td(5200, [para(a, { b: true, size: 22, after: 1100 }), para("....................................................", { size: 22 }), ...["Nama:", "Jawatan: " + b, "Tarikh:"].map((x) => para(x, { size: 22 }))], { no: true })))]),
    gap(),
  ];
  return Packer.toBlob(new Document({
    creator: "Apps Praktikum", title: `RPT ${P.year} ${P.mp} ${P.th} ${P.group.name}`,
    styles: { default: { document: { run: { font: "Arial", size: 20 } } } },
    sections: [{
      properties: { titlePage: true, page: { size: { width: 11906, height: 16838, orientation: PageOrientation.LANDSCAPE }, margin: { top: 567, bottom: 567, left: 567, right: 567, footer: 300, header: 300, gutter: 0 } } },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: C, children: [new TextRun({ children: [PageNumber.CURRENT], size: 16 })] })] }), first: new Footer({ children: [new Paragraph("")] }) },
      children: body,
    }],
  }));
}
