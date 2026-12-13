/* Small formatting helpers shared by the PDFs, the email and the sheet. */

const IST = "Asia/Kolkata";

/** "13 Dec 2026" */
export function formatDateIST(d: Date) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: IST, day: "2-digit", month: "short", year: "numeric" }).format(d);
}

/** "13 Dec 2026, 11:57 pm" */
export function formatDateTimeIST(d: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

/** "1,00,000.00" (Indian grouping) */
export function formatINR(rupees: number, decimals = 2) {
  return rupees.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

const ONES = [
  "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
  "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function belowHundred(n: number) {
  if (n < 20) return ONES[n];
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ""}`;
}

function belowThousand(n: number) {
  const h = Math.floor(n / 100);
  const r = n % 100;
  return [h ? `${ONES[h]} Hundred` : "", r ? belowHundred(r) : ""].filter(Boolean).join(" ");
}

/** Indian number system in words: 125050 -> "One Lakh Twenty Five Thousand Fifty" */
export function numberToWordsIN(num: number): string {
  num = Math.floor(num);
  if (num === 0) return "Zero";
  const parts: string[] = [];
  const crore = Math.floor(num / 1_00_00_000);
  num %= 1_00_00_000;
  const lakh = Math.floor(num / 1_00_000);
  num %= 1_00_000;
  const thousand = Math.floor(num / 1000);
  num %= 1000;
  if (crore) parts.push(`${numberToWordsIN(crore)} Crore`);
  if (lakh) parts.push(`${belowHundred(lakh)} Lakh`);
  if (thousand) parts.push(`${belowHundred(thousand)} Thousand`);
  if (num) parts.push(belowThousand(num));
  return parts.join(" ");
}

/** 1000.5 -> "Rupees One Thousand and Fifty Paise Only" */
export function amountInWords(rupees: number) {
  const whole = Math.floor(rupees);
  const paise = Math.round((rupees - whole) * 100);
  return `Rupees ${numberToWordsIN(whole)}${paise ? ` and ${belowHundred(paise)} Paise` : ""} Only`;
}

/** Razorpay payment.method -> readable text */
export function paymentMethodLabel(method?: string, extra?: string) {
  const map: Record<string, string> = {
    upi: "UPI",
    card: "Card",
    netbanking: "Net banking",
    wallet: "Wallet",
    emi: "EMI",
    paylater: "Pay later",
    cardless_emi: "Cardless EMI",
    bank_transfer: "Bank transfer",
  };
  const base = method ? (map[method] ?? method) : "Online";
  return extra ? `${base} (${extra})` : base;
}

export function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
