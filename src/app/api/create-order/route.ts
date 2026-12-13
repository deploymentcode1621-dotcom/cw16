
import { NextResponse } from "next/server";

export const runtime = "nodejs";

const MIN_AMOUNT_PAISE = 100;
const MAX_AMOUNT_PAISE = 10000000;

export async function POST(req: Request) {
  try {
    // 1. Read credentials
    const keyId = process.env.RAZORPAY_KEY_ID?.trim();
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

    if (!keyId || !keySecret) {
      console.error("[Razorpay] Server credentials are missing");

      return NextResponse.json(
        { success: false, error: "Payment gateway is not configured." },
        { status: 500 }
      );
    }

    // 2. Safely read request body
    const rawBody = await req.text();

    if (!rawBody.trim()) {
      return NextResponse.json(
        { success: false, error: "Request body is empty." },
        { status: 400 }
      );
    }

    let body: Record<string, unknown>;

    try {
      const parsed = JSON.parse(rawBody);

      if (
        !parsed ||
        typeof parsed !== "object" ||
        Array.isArray(parsed)
      ) {
        throw new Error("Invalid request format");
      }

      body = parsed as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    // 3. Validate amount (amount must be in paise)
    const amount = Number(body.amount);

    if (
      !Number.isSafeInteger(amount) ||
      amount < MIN_AMOUNT_PAISE ||
      amount > MAX_AMOUNT_PAISE
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid donation amount." },
        { status: 400 }
      );
    }

    // 4. Validate donor details
    const name =
      typeof body.name === "string"
        ? body.name.trim().slice(0, 100)
        : "";

    const phone =
      typeof body.phone === "string"
        ? body.phone.replace(/\D/g, "").slice(-10)
        : "";

    if (!name) {
      return NextResponse.json(
        { success: false, error: "Donor name is required." },
        { status: 400 }
      );
    }

    if (phone.length !== 10) {
      return NextResponse.json(
        { success: false, error: "Enter a valid 10-digit phone number." },
        { status: 400 }
      );
    }

    // Email is where the receipt + certificate are sent (stored in the order notes,
    // so verify-payment reads it from Razorpay instead of trusting the browser later)
    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase().slice(0, 120)
        : "";

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return NextResponse.json(
        { success: false, error: "Enter a valid email address." },
        { status: 400 }
      );
    }

    // 5. Generate Razorpay Basic Authentication
    const credentials = Buffer.from(
      `${keyId}:${keySecret}`,
      "utf8"
    ).toString("base64");

    // 6. Create Razorpay order
    const response = await fetch(
      "https://api.razorpay.com/v1/orders",
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${credentials}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount,
          currency: "INR",
          receipt: `don_${Date.now()}`,
          notes: {
            purpose: "Donation",
            donor_name: name,
            donor_phone: phone,
            donor_email: email,
          },
        }),
        signal: AbortSignal.timeout(15000),
        cache: "no-store",
      }
    );

    const data = await response.json().catch(() => null);

    // 7. Handle Razorpay API errors
    if (!response.ok) {
      console.error("[Razorpay API Error]", {
        status: response.status,
        code: data?.error?.code,
        description: data?.error?.description,
      });

      return NextResponse.json(
        {
          success: false,
          error:
            data?.error?.description ||
            "Unable to create Razorpay order.",
        },
        { status: response.status }
      );
    }

    // 8. Confirm successful order creation
    console.log("[Razorpay] Order created:", data.id);

    return NextResponse.json({
      success: true,
      key_id: keyId,
      order_id: data.id,
      amount: data.amount,
      currency: data.currency,
    });

  } catch (error: unknown) {
    console.error("[Create Order Error]", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to connect to Razorpay.",
      },
      { status: 500 }
    );
  }
}
