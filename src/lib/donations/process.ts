/* ------------------------------------------------------------------
   Runs after a payment signature has been verified:
   1. Re-fetch the payment + order from Razorpay and check the amount
   2. Add a row to the Google Sheet (gets a receipt number)
   3. Build the receipt + certificate PDFs
   4. Email them to the donor and tick the two checkboxes in the sheet

   Every step logs its own errors and never throws to the caller, so the
   donor's "Thank you" screen is never affected. Safe to run twice for
   the same payment (the sheet step detects duplicates).
------------------------------------------------------------------- */
import { buildDonationEmail } from "./email";
import { paymentMethodLabel } from "./format";
import { buildCertificatePdf, buildReceiptPdf, type DonationPdfData } from "./pdf";
import { fetchOrder, fetchPayment, paymentMethodDetail } from "./razorpay";
import { addDonationNote, logDonation, sendDonationEmail, sheetConfigured, type EmailAttachment } from "./sheet";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function safeFileName(s: string) {
  return s.replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "donation";
}

export async function processDonation({ orderId, paymentId }: { orderId: string; paymentId: string }) {
  const tag = `[donation ${paymentId}]`;

  if (!sheetConfigured()) {
    console.warn(`${tag} DONATIONS_SCRIPT_URL / DONATIONS_SCRIPT_SECRET not set: skipping sheet + email.`);
    return;
  }

  // 1) Confirm the payment with Razorpay (never trust the browser for the amount)
  let payment, order;
  try {
    [payment, order] = await Promise.all([fetchPayment(paymentId), fetchOrder(orderId)]);
  } catch (err) {
    console.error(`${tag} Could not fetch payment/order from Razorpay:`, err);
    return;
  }

  const problems: string[] = [];
  if (payment.order_id !== orderId) problems.push(`payment belongs to order ${payment.order_id}`);
  if (payment.amount !== order.amount) problems.push(`paid ${payment.amount / 100} but order was ${order.amount / 100}`);
  if (payment.currency !== "INR") problems.push(`currency ${payment.currency}`);
  if (payment.status !== "captured" && payment.status !== "authorized") problems.push(`payment status is ${payment.status}`);

  const notes = Array.isArray(order.notes) ? {} : order.notes;
  const rzpEmail = payment.email && payment.email !== "void@razorpay.com" ? payment.email : "";
  const donorName = (notes.donor_name || "Donor").trim();
  const email = (notes.donor_email || rzpEmail).trim();
  const phone = (notes.donor_phone || payment.contact || "").replace(/\D/g, "").slice(-10);
  const amount = payment.amount / 100;
  const date = new Date(payment.created_at * 1000);
  const method = paymentMethodLabel(payment.method, paymentMethodDetail(payment));

  if (!EMAIL_RE.test(email)) problems.push("no valid email address, receipt not sent");

  // 2) Add the row to the sheet
  let log;
  try {
    log = await logDonation({
      paymentId,
      orderId,
      timestamp: date.getTime(),
      donorName,
      email,
      phone,
      amount,
      method,
      status: payment.status,
      note: problems.length ? `CHECK: ${problems.join("; ")}` : "",
    });
  } catch (err) {
    console.error(`${tag} Could not add the row to the Google Sheet:`, err);
    return; // the email step also goes through the sheet's script
  }

  if (problems.length) {
    console.error(`${tag} Not emailing because: ${problems.join("; ")}`);
    return;
  }
  if (log.receiptSent && log.certificateSent) {
    console.info(`${tag} Already emailed earlier, nothing to do.`);
    return;
  }

  // 3) Build the PDFs (each one separately, so one failing doesn't block the other)
  const pdfData: DonationPdfData = {
    receiptNo: log.receiptNo,
    date,
    donorName,
    email,
    phone,
    amount,
    paymentId,
    orderId,
    method,
  };
  const fileBase = safeFileName(log.receiptNo);
  const attachments: EmailAttachment[] = [];
  const pdfErrors: string[] = [];

  if (!log.receiptSent) {
    try {
      const buf = await buildReceiptPdf(pdfData);
      attachments.push({ kind: "receipt", fileName: `Donation-Receipt-${fileBase}.pdf`, base64: buf.toString("base64") });
    } catch (err) {
      console.error(`${tag} Receipt PDF failed:`, err);
      pdfErrors.push("receipt PDF failed");
    }
  }
  if (!log.certificateSent) {
    try {
      const buf = await buildCertificatePdf(pdfData);
      attachments.push({
        kind: "certificate",
        fileName: `Certificate-of-Appreciation-${fileBase}.pdf`,
        base64: buf.toString("base64"),
      });
    } catch (err) {
      console.error(`${tag} Certificate PDF failed:`, err);
      pdfErrors.push("certificate PDF failed");
    }
  }

  if (attachments.length === 0) {
    await addDonationNote(paymentId, `ERROR: ${pdfErrors.join("; ")}`).catch(() => {});
    return;
  }

  // 4) Email + tick the checkboxes
  const mail = buildDonationEmail({
    donorName,
    amount,
    receiptNo: log.receiptNo,
    paymentId,
    date,
    hasReceipt: attachments.some((a) => a.kind === "receipt"),
    hasCertificate: attachments.some((a) => a.kind === "certificate"),
  });

  try {
    await sendDonationEmail({ paymentId, to: email, ...mail, attachments });
    if (pdfErrors.length) await addDonationNote(paymentId, `ERROR: ${pdfErrors.join("; ")}`).catch(() => {});
    console.info(`${tag} Receipt ${log.receiptNo} emailed to ${email}`);
  } catch (err) {
    // The script writes its own error note in the sheet when Gmail refuses the email
    console.error(`${tag} Sending the email failed:`, err);
  }
}
