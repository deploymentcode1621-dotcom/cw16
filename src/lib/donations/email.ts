/* The thank-you email sent with the receipt and certificate (English + Marathi). */
import { COLORS, TRUST } from "./config";
import { escapeHtml, formatDateIST, formatINR } from "./format";

export function buildDonationEmail(d: {
  donorName: string;
  amount: number;
  receiptNo: string;
  paymentId: string;
  date: Date;
  hasReceipt: boolean;
  hasCertificate: boolean;
}) {
  const amount = `₹${formatINR(d.amount, Number.isInteger(d.amount) ? 0 : 2)}`;
  const date = formatDateIST(d.date);
  const name = escapeHtml(d.donorName);

  const attachedEn = [d.hasReceipt && "your donation receipt", d.hasCertificate && "a certificate of appreciation"]
    .filter(Boolean)
    .join(" and ");
  const attachedMr = [d.hasReceipt && "देणगी पावती", d.hasCertificate && "कृतज्ञता प्रमाणपत्र"].filter(Boolean).join(" आणि ");

  const subject = `Thank you for your donation - Receipt ${d.receiptNo}`;

  const text = [
    `Dear ${d.donorName},`,
    "",
    `Thank you for your generous donation of ${amount} to ${TRUST.name}.`,
    `Please find attached ${attachedEn}.`,
    "",
    `Receipt No.: ${d.receiptNo}`,
    `Payment ID: ${d.paymentId}`,
    `Date: ${date}`,
    "",
    `Your support helps ${TRUST.centre} bring dignity, treatment and hope to patients and their families.`,
    "",
    `प्रिय ${d.donorName},`,
    `आपल्या ${amount} च्या उदार देणगीबद्दल मनःपूर्वक धन्यवाद. आपली ${attachedMr} सोबत जोडले आहे.`,
    "",
    "With gratitude,",
    TRUST.name,
    TRUST.centre,
    `${TRUST.phone} | ${TRUST.email}`,
  ].join("\n");

  const row = (k: string, v: string) =>
    `<tr><td style="padding:6px 0;color:${COLORS.inkSoft};font-size:13px;">${k}</td>` +
    `<td style="padding:6px 0;color:${COLORS.ink};font-size:13px;font-weight:600;text-align:right;">${escapeHtml(v)}</td></tr>`;

  const html = `<!doctype html>
<html><body style="margin:0;background:#F1F5F9;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F1F5F9;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;">
  <tr><td style="background:${COLORS.secondary};padding:20px 24px;color:#ffffff;">
    <div style="font-size:16px;font-weight:700;">${escapeHtml(TRUST.name)}</div>
    <div style="font-size:13px;opacity:.85;margin-top:4px;">${escapeHtml(TRUST.centre)}</div>
  </td></tr>
  <tr><td style="height:4px;background:${COLORS.gold};"></td></tr>
  <tr><td style="padding:24px;color:${COLORS.ink};font-size:14px;line-height:1.6;">
    <p style="margin:0 0 12px;">Dear <strong>${name}</strong>,</p>
    <p style="margin:0 0 12px;">Thank you for your generous donation of <strong>${amount}</strong>.
      Please find attached ${attachedEn}.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${COLORS.line};border-bottom:1px solid ${COLORS.line};margin:16px 0;">
      ${row("Receipt No.", d.receiptNo)}
      ${row("Amount", amount)}
      ${row("Payment ID", d.paymentId)}
      ${row("Date", date)}
    </table>
    <p style="margin:0 0 12px;">Your support helps us bring dignity, treatment and hope to patients and their families.</p>
    <p style="margin:18px 0 12px;color:${COLORS.primary};">प्रिय ${name},<br>
      आपल्या <strong>${amount}</strong> च्या उदार देणगीबद्दल मनःपूर्वक धन्यवाद. आपली ${attachedMr} या ईमेलसोबत जोडले आहे.</p>
    <p style="margin:18px 0 0;">With gratitude,<br><strong>${escapeHtml(TRUST.name)}</strong><br>
      <span style="color:${COLORS.inkSoft};font-size:13px;">${escapeHtml(TRUST.phone)} · ${escapeHtml(TRUST.email)}</span></p>
  </td></tr>
</table>
</td></tr>
</table>
</body></html>`;

  return { subject, html, text };
}
