import fs from "fs";
import path from "path";
import PDFDocument from "pdfkit";
import { COLORS, TRUST } from "./config";
import { amountInWords, formatDateIST, formatDateTimeIST, formatINR } from "./format";

/* ------------------------------------------------------------------
   Builds the donation receipt (A4 portrait) and the certificate of
   appreciation (A4 landscape) as PDF Buffers, on the server.

   Fonts: Noto Serif (English) + Noto Serif Devanagari (Marathi), both
   in ./fonts (SIL Open Font License). Donor names typed in Marathi are
   rendered with the Devanagari font automatically.
------------------------------------------------------------------- */

export type DonationPdfData = {
  receiptNo: string;
  date: Date;
  donorName: string;
  email: string;
  phone: string;
  amount: number; // rupees
  paymentId: string;
  orderId: string;
  method: string; // e.g. "UPI (name@okbank)"
};

type Doc = PDFKit.PDFDocument;

const ROOT = process.cwd();
const FONT_DIR = path.join(ROOT, "src/lib/donations/fonts");
const FONTS = {
  latin: path.join(FONT_DIR, "NotoSerif-Regular.ttf"),
  latinBold: path.join(FONT_DIR, "NotoSerif-Bold.ttf"),
  latinItalic: path.join(FONT_DIR, "NotoSerif-Italic.ttf"),
  dev: path.join(FONT_DIR, "NotoSerifDevanagari-Regular.ttf"),
  devBold: path.join(FONT_DIR, "NotoSerifDevanagari-Bold.ttf"),
};

function readOptional(rel: string): Buffer | null {
  if (!rel) return null;
  try {
    return fs.readFileSync(path.join(ROOT, rel));
  } catch {
    console.warn(`[donations/pdf] Image not found: ${rel}`);
    return null;
  }
}

/* ---------------- document setup ---------------- */

function createDoc(layout: "portrait" | "landscape", title: string) {
  const doc = new PDFDocument({
    size: "A4",
    layout,
    margin: 0,
    // Setting a TTF as the default font stops pdfkit from loading its built-in Helvetica files
    font: FONTS.latin,
    info: { Title: title, Author: TRUST.name, Subject: title },
  });
  for (const [name, file] of Object.entries(FONTS)) doc.registerFont(name, file);

  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  return { doc, finish: () => (doc.end(), done) };
}

/* ---------------- mixed English / Marathi text ---------------- */

const DEVANAGARI = /[ऀ-ॿ᳐-᳿꣠-ꣿ‌‍]/;
const LATIN_ONLY = /[A-Za-zÀ-ɏ&]/;

type Seg = { dev: boolean; text: string };

/** Splits text into runs that use the Devanagari font or the Latin font. */
function segments(text: string): Seg[] {
  const segs: Seg[] = [];
  for (const ch of text) {
    const kind = DEVANAGARI.test(ch) ? true : LATIN_ONLY.test(ch) ? false : null; // null = neutral (space, digits, punctuation)
    const last = segs[segs.length - 1];
    if (!last) segs.push({ dev: kind ?? false, text: ch });
    else if (kind === null || kind === last.dev) last.text += ch;
    else segs.push({ dev: kind, text: ch });
  }
  // A leading neutral run takes the script of what follows it
  if (segs.length > 1 && !DEVANAGARI.test(segs[0].text) && !LATIN_ONLY.test(segs[0].text)) {
    segs[1].text = segs[0].text + segs[1].text;
    segs.shift();
  }
  return segs;
}

type TextOpts = {
  size: number;
  bold?: boolean;
  italic?: boolean;
  color?: string;
  align?: "left" | "center" | "right";
  /** For center: the box width starting at x. For right: x is the right edge. */
  width?: number;
  /** Shrinks the font until the text fits this width */
  maxWidth?: number;
  spacing?: number;
};

function fontFor(dev: boolean, o: TextOpts) {
  if (dev) return o.bold ? "devBold" : "dev";
  return o.bold ? "latinBold" : o.italic ? "latinItalic" : "latin";
}

function measure(doc: Doc, segs: Seg[], o: TextOpts, size: number) {
  return segs.reduce((w, s) => {
    doc.font(fontFor(s.dev, o)).fontSize(size);
    return w + doc.widthOfString(s.text, { characterSpacing: o.spacing ?? 0 });
  }, 0);
}

/** Draws one line of text with its baseline at y. Returns the width drawn. */
function line(doc: Doc, text: string, x: number, y: number, o: TextOpts) {
  const segs = segments(text);
  let size = o.size;
  let w = measure(doc, segs, o, size);
  if (o.maxWidth && w > o.maxWidth) {
    size = Math.max(6, (size * o.maxWidth) / w);
    w = measure(doc, segs, o, size);
  }
  let cx = x;
  if (o.align === "center") cx = x + ((o.width ?? 0) - w) / 2;
  if (o.align === "right") cx = x - w;

  doc.fillColor(o.color ?? COLORS.ink);
  for (const s of segs) {
    doc.font(fontFor(s.dev, o)).fontSize(size);
    doc.text(s.text, cx, y, { lineBreak: false, baseline: "alphabetic", characterSpacing: o.spacing ?? 0 });
    cx += doc.widthOfString(s.text, { characterSpacing: o.spacing ?? 0 });
  }
  return w;
}

/** Wrapped English paragraph. y is the top of the block. Returns the block height. */
function paragraph(
  doc: Doc,
  text: string,
  x: number,
  y: number,
  width: number,
  o: { size: number; color?: string; italic?: boolean; bold?: boolean; align?: "left" | "center" | "justify"; gap?: number }
) {
  const font = o.bold ? "latinBold" : o.italic ? "latinItalic" : "latin";
  doc.font(font).fontSize(o.size).fillColor(o.color ?? COLORS.ink);
  const opts = { width, align: o.align ?? "left", lineGap: o.gap ?? 2 } as const;
  const h = doc.heightOfString(text, opts);
  doc.text(text, x, y, opts);
  return h;
}

function hline(doc: Doc, x1: number, x2: number, y: number, color: string = COLORS.line, width = 0.8) {
  doc.save().moveTo(x1, y).lineTo(x2, y).lineWidth(width).strokeColor(color).stroke().restore();
}

function image(doc: Doc, buf: Buffer | null, x: number, y: number, w: number, h: number) {
  if (!buf) return;
  try {
    doc.image(buf, x, y, { fit: [w, h], align: "center", valign: "center" });
  } catch (err) {
    console.warn("[donations/pdf] Could not draw image:", err);
  }
}

function rupee(amount: number) {
  return `₹ ${formatINR(amount, Number.isInteger(amount) ? 0 : 2)}`;
}

/* =================================================================
   RECEIPT (A4 portrait)
================================================================= */

export async function buildReceiptPdf(d: DonationPdfData): Promise<Buffer> {
  const { doc, finish } = createDoc("portrait", `Donation receipt ${d.receiptNo}`);
  const W = doc.page.width; // 595
  const H = doc.page.height; // 842
  const M = 42;
  const trustLogo = readOptional(TRUST.trustLogo);
  const centreLogo = readOptional(TRUST.centreLogo);

  // Top bars
  doc.rect(0, 0, W, 9).fill(COLORS.secondary);
  doc.rect(0, 9, W, 3).fill(COLORS.gold);

  // Letterhead
  image(doc, trustLogo, M, 30, 72, 80);
  image(doc, centreLogo, W - M - 72, 34, 72, 72);
  const tx = M + 82;
  const tw = W - 2 * (M + 82);
  line(doc, TRUST.name, tx, 52, { size: 12.5, bold: true, color: COLORS.secondary, align: "center", width: tw, maxWidth: tw });
  line(doc, TRUST.nameMr, tx, 69, { size: 10.5, color: COLORS.secondary, align: "center", width: tw, maxWidth: tw });
  line(doc, TRUST.centre, tx, 85, { size: 10.5, bold: true, color: COLORS.primary, align: "center", width: tw, maxWidth: tw });
  line(doc, TRUST.address, tx, 99, { size: 7.8, color: COLORS.inkSoft, align: "center", width: tw, maxWidth: tw });
  const contact = [`Ph: ${TRUST.phone}`, TRUST.email, TRUST.website].filter(Boolean).join("  ·  ");
  line(doc, contact, tx, 110, { size: 7.8, color: COLORS.inkSoft, align: "center", width: tw, maxWidth: tw });
  line(doc, `Reg. No. ${TRUST.regNo}  ·  PAN ${TRUST.pan}`, tx, 121, {
    size: 7.8,
    color: COLORS.inkSoft,
    align: "center",
    width: tw,
    maxWidth: tw,
  });
  hline(doc, M, W - M, 134, COLORS.gold, 1.2);

  // Title
  line(doc, "DONATION RECEIPT", 0, 166, { size: 17, bold: true, color: COLORS.gold, align: "center", width: W, spacing: 3 });
  line(doc, "देणगी पावती", 0, 184, { size: 10, color: COLORS.inkSoft, align: "center", width: W });

  // Receipt number + date
  const metaY = 214;
  line(doc, "Receipt No.", M, metaY, { size: 9, color: COLORS.inkSoft });
  line(doc, d.receiptNo, M + 58, metaY, { size: 10, bold: true, color: COLORS.ink });
  line(doc, formatDateIST(d.date), W - M, metaY, { size: 10, bold: true, color: COLORS.ink, align: "right" });
  line(doc, "Date", W - M - doc.font("latinBold").fontSize(10).widthOfString(formatDateIST(d.date)) - 8, metaY, {
    size: 9,
    color: COLORS.inkSoft,
    align: "right",
  });

  // Details table
  const rows: { label: string; value: string; bold?: boolean; wrap?: boolean }[] = [
    { label: "Received with thanks from", value: d.donorName, bold: true },
    { label: "Email", value: d.email },
    { label: "Mobile", value: d.phone ? `+91 ${d.phone}` : "-" },
    { label: "Amount", value: `₹ ${formatINR(d.amount)}`, bold: true },
    { label: "Amount in words", value: amountInWords(d.amount), wrap: true },
    { label: "Mode of payment", value: `Online via Razorpay - ${d.method}`, wrap: true },
    { label: "Payment ID", value: d.paymentId },
    { label: "Order ID", value: d.orderId },
    { label: "Purpose", value: `Donation towards patient care at ${TRUST.centre}`, wrap: true },
  ];

  const labelW = 150;
  const valX = M + labelW + 12;
  const valW = W - M - valX - 10;
  let y = 230;
  hline(doc, M, W - M, y, COLORS.line);
  rows.forEach((r, i) => {
    doc.font(r.bold ? "latinBold" : "latin").fontSize(10.5);
    const textH = r.wrap ? doc.heightOfString(r.value, { width: valW, lineGap: 2 }) : 13;
    const rowH = Math.max(24, textH + 11);
    if (i % 2 === 0) doc.rect(M, y, W - 2 * M, rowH).fill("#F6F8FB");
    line(doc, r.label, M + 10, y + 16, { size: 9.5, color: COLORS.inkSoft });
    if (r.wrap) {
      paragraph(doc, r.value, valX, y + 5.5, valW, { size: 10.5, bold: r.bold });
    } else {
      line(doc, r.value, valX, y + 16, { size: r.label === "Amount" ? 12 : 10.5, bold: r.bold, maxWidth: valW });
    }
    y += rowH;
    hline(doc, M, W - M, y, COLORS.line);
  });

  // Tax box
  y += 18;
  const boxX = M;
  const boxW = W - 2 * M;
  const pad = 14;
  doc.font("latin").fontSize(8.5);
  const noteH = doc.heightOfString(TRUST.taxNote, { width: boxW - 2 * pad, lineGap: 1.5 });
  const boxH = 18 + 4 * 15 + noteH + 16;
  doc.roundedRect(boxX, y, boxW, boxH, 8).fill(COLORS.goldLight);
  doc.roundedRect(boxX, y, boxW, boxH, 8).lineWidth(0.8).strokeColor("#E8CFA8").stroke();
  let ty = y + 22;
  line(doc, "Income-tax details", boxX + pad, ty, { size: 10, bold: true, color: COLORS.gold });
  ty += 16;
  const taxRows = [
    ["Trust PAN", TRUST.pan],
    ["12A Unique Registration No.", TRUST.urn12A],
    ["80G Unique Registration No.", `${TRUST.urn80G}  (valid ${TRUST.taxApprovalValidity})`],
  ];
  for (const [k, v] of taxRows) {
    line(doc, k, boxX + pad, ty, { size: 9, color: COLORS.inkSoft });
    line(doc, v, boxX + pad + 160, ty, { size: 9, bold: true, color: COLORS.ink, maxWidth: boxW - 2 * pad - 160 });
    ty += 15;
  }
  paragraph(doc, TRUST.taxNote, boxX + pad, ty - 4, boxW - 2 * pad, { size: 8.5, color: COLORS.inkSoft, gap: 1.5 });
  y += boxH;

  // Thank you
  y += 18;
  const thanksH = paragraph(
    doc,
    "Thank you for your kind support. Your contribution helps us bring dignity, treatment and hope to patients and their families.",
    M,
    y,
    W - 2 * M,
    { size: 10, italic: true, color: COLORS.secondary, align: "center" }
  );
  y += thanksH;

  // Signature (right)
  const sigW = 210;
  const sigX = W - M - sigW;
  const sigLineY = Math.max(y + 70, H - 112);
  const sig = readOptional(TRUST.signatureImage);
  image(doc, sig, sigX + 40, sigLineY - 52, sigW - 80, 46);
  hline(doc, sigX, W - M, sigLineY, COLORS.ink, 0.6);
  let sy = sigLineY + 13;
  if (TRUST.signatoryName) {
    line(doc, TRUST.signatoryName, sigX, sy, { size: 9.5, bold: true, align: "center", width: sigW });
    sy += 12;
  }
  line(doc, TRUST.signatoryTitle, sigX, sy, { size: 9, color: COLORS.inkSoft, align: "center", width: sigW });
  line(doc, `For ${TRUST.name}`, sigX, sy + 12, { size: 7, color: COLORS.inkSoft, align: "center", width: sigW, maxWidth: sigW });

  // Footer
  hline(doc, M, W - M, H - 52, COLORS.line);
  line(doc, "This is a computer-generated receipt and does not require a physical signature.", 0, H - 37, {
    size: 7.8,
    color: COLORS.inkSoft,
    align: "center",
    width: W,
  });
  line(doc, `Generated on ${formatDateTimeIST(new Date())} IST`, 0, H - 26, {
    size: 7.3,
    color: COLORS.inkSoft,
    align: "center",
    width: W,
  });
  doc.rect(0, H - 6, W, 6).fill(COLORS.secondary);

  return finish();
}

/* =================================================================
   CERTIFICATE OF APPRECIATION (A4 landscape)
================================================================= */

export async function buildCertificatePdf(d: DonationPdfData): Promise<Buffer> {
  const { doc, finish } = createDoc("landscape", `Certificate of Appreciation - ${d.donorName}`);
  const W = doc.page.width; // 842
  const H = doc.page.height; // 595
  const trustLogo = readOptional(TRUST.trustLogo);
  const centreLogo = readOptional(TRUST.centreLogo);

  // Background + borders
  doc.rect(0, 0, W, H).fill("#FFFDF8");
  doc.rect(16, 16, W - 32, H - 32).lineWidth(4).strokeColor(COLORS.secondary).stroke();
  doc.rect(26, 26, W - 52, H - 52).lineWidth(1.2).strokeColor(COLORS.gold).stroke();
  doc.rect(31, 31, W - 62, H - 62).lineWidth(0.5).strokeColor(COLORS.gold).stroke();
  // Corner diamonds
  for (const [cx, cy] of [
    [26, 26],
    [W - 26, 26],
    [26, H - 26],
    [W - 26, H - 26],
  ]) {
    doc
      .save()
      .moveTo(cx, cy - 9)
      .lineTo(cx + 9, cy)
      .lineTo(cx, cy + 9)
      .lineTo(cx - 9, cy)
      .closePath()
      .fill(COLORS.gold)
      .restore();
  }

  // Header
  image(doc, trustLogo, 62, 50, 78, 86);
  image(doc, centreLogo, W - 62 - 78, 54, 78, 78);
  const hx = 150;
  const hw = W - 2 * hx;
  line(doc, TRUST.name, hx, 76, { size: 14, bold: true, color: COLORS.secondary, align: "center", width: hw, maxWidth: hw });
  line(doc, TRUST.nameMr, hx, 96, { size: 11.5, color: COLORS.secondary, align: "center", width: hw, maxWidth: hw });
  line(doc, TRUST.centre, hx, 114, { size: 11, bold: true, color: COLORS.primary, align: "center", width: hw, maxWidth: hw });

  // Title
  line(doc, "CERTIFICATE", 0, 186, { size: 40, bold: true, color: COLORS.secondary, align: "center", width: W, spacing: 7 });
  line(doc, "OF APPRECIATION", 0, 212, { size: 15, bold: true, color: COLORS.gold, align: "center", width: W, spacing: 6 });
  line(doc, "कृतज्ञता प्रमाणपत्र", 0, 234, { size: 12, color: COLORS.inkSoft, align: "center", width: W });

  // Presented to
  line(doc, "This certificate is proudly presented to", 0, 270, {
    size: 13,
    italic: true,
    color: COLORS.inkSoft,
    align: "center",
    width: W,
  });
  line(doc, d.donorName, 0, 316, { size: 30, bold: true, color: COLORS.secondary, align: "center", width: W, maxWidth: 620 });
  hline(doc, W / 2 - 220, W / 2 + 220, 330, COLORS.gold, 1.2);

  const amountText = TRUST.showAmountOnCertificate ? `generous donation of ${rupee(d.amount)}` : "generous donation";
  paragraph(
    doc,
    `in heartfelt gratitude for your ${amountText} towards the care of patients at ${TRUST.centre}. ` +
      "Your kindness brings dignity, treatment and hope to people fighting addiction and serious illness, and to their families.",
    150,
    346,
    W - 300,
    { size: 12, align: "center", gap: 3, color: COLORS.ink }
  );
  line(doc, "आपल्या उदार सहकार्याबद्दल आम्ही मनःपूर्वक आभारी आहोत.", 0, 432, {
    size: 12.5,
    color: COLORS.primary,
    align: "center",
    width: W,
  });

  // Footer: date (left), motto (centre), signature (right)
  const baseY = 512;
  const colW = 200;
  const leftX = 90;
  const rightX = W - 90 - colW;

  line(doc, formatDateIST(d.date), leftX, baseY - 8, { size: 11, bold: true, align: "center", width: colW });
  hline(doc, leftX, leftX + colW, baseY, COLORS.ink, 0.6);
  line(doc, "Date", leftX, baseY + 14, { size: 9, color: COLORS.inkSoft, align: "center", width: colW });
  line(doc, `Receipt No. ${d.receiptNo}`, leftX, baseY + 27, { size: 8, color: COLORS.inkSoft, align: "center", width: colW });

  line(doc, "‘स्मृतीतून सेवेकडे’", 0, baseY + 4, { size: 13, color: COLORS.gold, align: "center", width: W });

  const sig = readOptional(TRUST.signatureImage);
  image(doc, sig, rightX + 40, baseY - 50, colW - 80, 44);
  hline(doc, rightX, rightX + colW, baseY, COLORS.ink, 0.6);
  let sy = baseY + 14;
  if (TRUST.signatoryName) {
    line(doc, TRUST.signatoryName, rightX, sy, { size: 10, bold: true, align: "center", width: colW });
    sy += 13;
  }
  line(doc, TRUST.signatoryTitle, rightX, sy, { size: 9, color: COLORS.inkSoft, align: "center", width: colW });

  return finish();
}
