/* Server-side Razorpay helpers (REST API with Basic auth, same style as create-order). */

export type RazorpayPayment = {
  id: string;
  amount: number; // paise
  currency: string;
  status: "created" | "authorized" | "captured" | "refunded" | "failed";
  order_id: string | null;
  method?: string;
  email?: string;
  contact?: string;
  vpa?: string | null;
  bank?: string | null;
  wallet?: string | null;
  card?: { network?: string; last4?: string } | null;
  created_at: number; // unix seconds
};

export type RazorpayOrder = {
  id: string;
  amount: number; // paise
  currency: string;
  status: string;
  notes: Record<string, string> | []; // Razorpay returns [] when there are no notes
};

async function razorpayGet<T>(path: string): Promise<T> {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) throw new Error("RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET not set");

  const res = await fetch(`https://api.razorpay.com/v1/${path}`, {
    headers: { Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}` },
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(`Razorpay GET ${path} failed (${res.status}): ${data?.error?.description ?? "unknown error"}`);
  }
  return data as T;
}

export function fetchPayment(paymentId: string) {
  return razorpayGet<RazorpayPayment>(`payments/${encodeURIComponent(paymentId)}?expand[]=card`);
}

export function fetchOrder(orderId: string) {
  return razorpayGet<RazorpayOrder>(`orders/${encodeURIComponent(orderId)}`);
}

/** Extra detail for the receipt: UPI ID, bank, wallet, or card network + last 4 digits */
export function paymentMethodDetail(p: RazorpayPayment) {
  if (p.method === "upi" && p.vpa) return p.vpa;
  if (p.method === "netbanking" && p.bank) return p.bank;
  if (p.method === "wallet" && p.wallet) return p.wallet;
  if (p.method === "card" && p.card) return [p.card.network, p.card.last4 && `xxxx ${p.card.last4}`].filter(Boolean).join(" ");
  return "";
}
