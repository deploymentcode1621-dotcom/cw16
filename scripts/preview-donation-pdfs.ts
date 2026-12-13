/* Generates sample PDFs so you can check the design without making a payment.
   Run from the project root:  npx tsx scripts/preview-donation-pdfs.ts
   Output: donation-preview/receipt.pdf and donation-preview/certificate.pdf */
import fs from "fs";
import { buildCertificatePdf, buildReceiptPdf, type DonationPdfData } from "../src/lib/donations/pdf";

async function main() {
  const name = process.argv[2] || "Aditya Raut";
  const sample: DonationPdfData = {
    receiptNo: "ASB/2026-27/0001",
    date: new Date(),
    donorName: name,
    email: "donor@example.com",
    phone: "9876543210",
    amount: 2500,
    paymentId: "pay_TEST1234567890",
    orderId: "order_TEST1234567890",
    method: "UPI (success@razorpay)",
  };
  fs.mkdirSync("donation-preview", { recursive: true });
  fs.writeFileSync("donation-preview/receipt.pdf", await buildReceiptPdf(sample));
  fs.writeFileSync("donation-preview/certificate.pdf", await buildCertificatePdf(sample));
  console.log("Saved donation-preview/receipt.pdf and donation-preview/certificate.pdf");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
