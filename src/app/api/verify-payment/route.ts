import { NextResponse, after } from "next/server";
import crypto from "crypto";
import { processDonation } from "@/lib/donations/process";

/* ------------------------------------------------------------------
   POST /api/verify-payment
   Body: { razorpay_order_id, razorpay_payment_id, razorpay_signature }
   Signature = HMAC-SHA256(order_id + "|" + payment_id, KEY_SECRET)
   Returns 200 { success: true } only when the signature matches.

   After a valid signature, the donation is processed in the background
   (Google Sheet row + receipt/certificate email) using after(), so the
   donor sees the "Thank you" screen straight away and a problem in the
   sheet or email step can never turn a paid donation into an error.
------------------------------------------------------------------- */

export const runtime = "nodejs";
// Time allowed for the background work (Razorpay check + PDFs + email) on Vercel
export const maxDuration = 60;

export async function POST(req: Request) {
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keySecret) {
    console.error("[verify-payment] RAZORPAY_KEY_SECRET not set");
    return NextResponse.json({ success: false, error: "Payment gateway is not configured." }, { status: 500 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
  }

  const orderId = body.razorpay_order_id;
  const paymentId = body.razorpay_payment_id;
  const signature = body.razorpay_signature;

  if (
    typeof orderId !== "string" || !orderId ||
    typeof paymentId !== "string" || !paymentId ||
    typeof signature !== "string" || !signature
  ) {
    return NextResponse.json({ success: false, error: "Missing payment details." }, { status: 400 });
  }

  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  const valid = a.length === b.length && crypto.timingSafeEqual(a, b);

  if (!valid) {
    // Do NOT treat this as paid.
    console.warn("[verify-payment] Signature mismatch for order", orderId);
    return NextResponse.json({ success: false, error: "Payment verification failed." }, { status: 400 });
  }

  // Runs after the response has been sent. processDonation never throws, but guard anyway.
  after(async () => {
    try {
      await processDonation({ orderId, paymentId });
    } catch (err) {
      console.error("[verify-payment] Background donation processing failed:", err);
    }
  });

  return NextResponse.json({ success: true, order_id: orderId, payment_id: paymentId });
}
