import "server-only";
import path from "node:path";
import PDFDocument from "pdfkit";
import bidiFactory from "bidi-js";
import { translate, RTL, type Locale } from "@/i18n/dict";
import { formatMoney } from "./money";

const bidi = bidiFactory();
const FONT_DIR = path.join(process.cwd(), "assets/fonts");
const LOGO = path.join(process.cwd(), "assets/logo.png");

type Doc = InstanceType<typeof PDFDocument>;

/**
 * PDFKit's own line wrapping is not bidi-aware, so we lay out each line ourselves:
 * resolve embedding levels with bidi-js, reorder into visual runs, and draw each run separately.
 * fontkit shapes Arabic and emits it right-to-left when given the logical string.
 */
function visualRuns(text: string, rtl: boolean) {
  const levels = bidi.getEmbeddingLevels(text, rtl ? "rtl" : "ltr");
  const idx = bidi.getReorderedIndices(text, levels);
  const mirrored = bidi.getMirroredCharactersMap(text, levels as unknown as Uint8Array);
  const runs: { text: string; rtl: boolean }[] = [];
  for (const i of idx) {
    const odd = (levels.levels[i] & 1) === 1;
    const ch = mirrored.get(i) ?? text[i];
    const last = runs[runs.length - 1];
    if (last && last.rtl === odd) last.text += ch;
    else runs.push({ text: ch, rtl: odd });
  }
  // RTL runs are currently in visual order; give fontkit the logical order back.
  return runs.map((r) => (r.rtl ? { ...r, text: [...r.text].reverse().join("") } : r));
}

// An explicit empty feature list keeps fontkit's default Arabic shaping but stops PDFKit from re-running its own bidi.
const SHAPE = { features: [] as never[] };

function drawLine(doc: Doc, text: string, x: number, y: number, width: number, align: "left" | "right" | "center", rtl: boolean) {
  const runs = visualRuns(text, rtl);
  const widths = runs.map((r) => doc.widthOfString(r.text, SHAPE));
  const total = widths.reduce((a, b) => a + b, 0);
  let cx = align === "right" ? x + width - total : align === "center" ? x + (width - total) / 2 : x;
  runs.forEach((r, i) => {
    doc.text(r.text, cx, y, { lineBreak: false, ...SHAPE });
    cx += widths[i];
  });
}

function wrap(doc: Doc, text: string, width: number) {
  const out: string[] = [];
  for (const para of String(text ?? "").split(/\n/)) {
    let line = "";
    for (const w of para.split(/\s+/).filter(Boolean)) {
      const tryLine = line ? `${line} ${w}` : w;
      if (doc.widthOfString(tryLine, SHAPE) > width && line) { out.push(line); line = w; } else line = tryLine;
    }
    out.push(line);
  }
  return out;
}

/** Writes wrapped bidi text, returns the y below it. */
function para(doc: Doc, text: string, x: number, y: number, width: number, opts: { rtl: boolean; align?: "left" | "right" | "center"; size?: number; font?: string; color?: string; gap?: number }) {
  doc.font(opts.font ?? "reg").fontSize(opts.size ?? 10).fillColor(opts.color ?? "#0d1b2e");
  const align = opts.align ?? (opts.rtl ? "right" : "left");
  const lh = (opts.size ?? 10) * 1.45;
  for (const l of wrap(doc, text, width)) { drawLine(doc, l, x, y, width, align, opts.rtl); y += lh; }
  return y + (opts.gap ?? 0);
}

export type PdfLine = { name: string; sku: string; qty: number; unit: number; total: number };
export type PdfInput = {
  kind: "invoice" | "quote";
  locale: Locale;
  number: string;
  orderNumber?: string;
  date: string;
  validUntil?: string;
  store: { name: string; slogan: string; phone: string; email: string; address: string };
  customer: { name: string; phone: string; address: string };
  meta: [string, string][];
  lines: PdfLine[];
  subtotal: number;
  shipping: number;
  discount: number;
  total: number;
  rate: number;
  currency: "USD" | "SYP";
  notes?: string;
  footer?: string;
};

export function renderPdf(input: PdfInput): Promise<Buffer> {
  const { locale } = input;
  const rtl = !!RTL[locale];
  const t = (k: string, p?: Record<string, string | number>) => translate(locale, k, p);
  const m = (usd: number) => formatMoney(usd, input.currency, input.rate, locale === "ar" ? "en" : locale).replace(/\u00a0/g, " ");
  const doc = new PDFDocument({ size: "A4", margin: 36, info: { Title: `${input.kind === "invoice" ? "Invoice" : "Quotation"} ${input.number}`, Author: input.store.name } });
  doc.registerFont("reg", path.join(FONT_DIR, "Tajawal-Regular.ttf"));
  doc.registerFont("bold", path.join(FONT_DIR, "Tajawal-Bold.ttf"));
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((res) => doc.on("end", () => res(Buffer.concat(chunks))));

  const L = 36, W = doc.page.width - 72;
  const start = rtl ? "right" : "left";
  const end = rtl ? "left" : "right";
  // Header band
  doc.rect(0, 0, doc.page.width, 92).fill("#0b2d5b");
  doc.rect(0, 92, doc.page.width, 4).fill("#f5b800");
  const logoX = rtl ? L + W - 60 : L;
  doc.image(LOGO, logoX, 16, { width: 60 });
  const tx = rtl ? L : L + 70;
  para(doc, input.store.name, tx, 20, W - 70, { rtl, size: 16, font: "bold", color: "#ffffff" });
  para(doc, input.store.slogan, tx, 44, W - 70, { rtl, size: 10, color: "#f5b800" });
  para(doc, `${input.store.phone}  ·  ${input.store.email}  ·  ${input.store.address}`, tx, 62, W - 70, { rtl, size: 8.5, color: "#cfe3f7" });

  let y = 112;
  const title = input.kind === "invoice" ? t("pdf.invoice") : t("pdf.quote");
  para(doc, title, L, y, W, { rtl, size: 20, font: "bold", color: "#0b2d5b", align: start });
  const metaRows: [string, string][] = [[t("pdf.number"), input.number], [t("pdf.date"), input.date], ...(input.orderNumber ? [[t("o.number"), input.orderNumber] as [string, string]] : []), ...(input.validUntil ? [[t("pdf.validUntil"), input.validUntil] as [string, string]] : []), ...input.meta];
  let my = y + 4;
  const metaX = rtl ? L : L + W - 240;
  for (const [k, v] of metaRows) my = para(doc, `${k}: ${v}`, metaX, my, 240, { rtl, size: 9.5, align: start }) + 1;
  y = Math.max(y + 34, my) + 6;

  // Customer box
  doc.roundedRect(L, y, W, 58, 6).fill("#eaf3fc");
  para(doc, t("pdf.billTo"), L + 10, y + 7, W - 20, { rtl, size: 9, color: "#5b6b80" });
  para(doc, `${input.customer.name}  ·  ${input.customer.phone}`, L + 10, y + 21, W - 20, { rtl, size: 11, font: "bold" });
  para(doc, input.customer.address, L + 10, y + 38, W - 20, { rtl, size: 9 });
  y += 72;

  // Items table – columns in logical order, mirrored for RTL
  const cols = [
    { key: "#", w: 24, align: "center" as const },
    { key: t("pdf.item"), w: W - 24 - 80 - 40 - 75 - 85, align: start as "left" | "right" },
    { key: t("p.sku"), w: 80, align: "center" as const },
    { key: t("pdf.qty"), w: 40, align: "center" as const },
    { key: t("pdf.unit"), w: 75, align: "center" as const },
    { key: t("c.total"), w: 85, align: "center" as const },
  ];
  const xs: number[] = [];
  let acc = 0;
  for (const c of cols) { xs.push(rtl ? L + W - acc - c.w : L + acc); acc += c.w; }
  const header = () => {
    doc.rect(L, y, W, 22).fill("#0b2d5b");
    cols.forEach((c, i) => { doc.font("bold").fontSize(9).fillColor("#ffffff"); drawLine(doc, c.key, xs[i] + 4, y + 6, c.w - 8, c.align, rtl); });
    y += 22;
  };
  header();
  input.lines.forEach((ln, n) => {
    doc.font("reg").fontSize(9);
    const nameLines = wrap(doc, ln.name, cols[1].w - 8);
    const h = Math.max(20, nameLines.length * 13 + 8);
    if (y + h > doc.page.height - 160) { doc.addPage(); y = 40; header(); }
    if (n % 2) doc.rect(L, y, W, h).fill("#f5f8fc");
    doc.fillColor("#0d1b2e").font("reg").fontSize(9);
    const cells = [String(n + 1), "", ln.sku, String(ln.qty), m(ln.unit), m(ln.total)];
    cells.forEach((v, i) => {
      if (i === 1) nameLines.forEach((l, j) => drawLine(doc, l, xs[i] + 4, y + 5 + j * 13, cols[i].w - 8, cols[i].align, rtl));
      else drawLine(doc, v, xs[i] + 4, y + 5, cols[i].w - 8, cols[i].align, rtl);
    });
    y += h;
    doc.moveTo(L, y).lineTo(L + W, y).lineWidth(0.5).strokeColor("#dbe3ee").stroke();
  });

  // Totals
  y += 10;
  if (y > doc.page.height - 170) { doc.addPage(); y = 40; }
  const tw = 230, tX = rtl ? L : L + W - tw;
  const rows: [string, string, boolean][] = [[t("c.subtotal"), m(input.subtotal), false], [t("co.shippingFee"), m(input.shipping), false]];
  if (input.discount) rows.push([t("pdf.discount"), "- " + m(input.discount), false]);
  rows.push([t("c.total"), m(input.total), true]);
  for (const [k, v, strong] of rows) {
    if (strong) doc.roundedRect(tX, y - 3, tw, 22, 4).fill("#f5b800");
    doc.font(strong ? "bold" : "reg").fontSize(strong ? 12 : 10).fillColor("#0d1b2e");
    drawLine(doc, k, rtl ? tX + tw / 2 : tX + 8, y + 1, tw / 2 - 8, start, rtl);
    drawLine(doc, v, rtl ? tX + 8 : tX + tw / 2, y + 1, tw / 2 - 8, end, rtl);
    y += strong ? 24 : 17;
  }
  const alt = input.currency === "USD" ? formatMoney(input.total, "SYP", input.rate, "en") : formatMoney(input.total, "USD", input.rate, "en");
  para(doc, `${t("o.rate")}: 1 USD = ${input.rate.toLocaleString("en")} SYP  ·  ${alt}`, L, y + 4, W, { rtl, size: 8.5, color: "#5b6b80" });
  y += 24;
  if (input.notes) y = para(doc, input.notes, L, y, W, { rtl, size: 9, gap: 6 });
  if (input.footer) para(doc, input.footer, L, doc.page.height - 70, W, { rtl, size: 8, color: "#5b6b80", align: "center" });
  doc.end();
  return done;
}
