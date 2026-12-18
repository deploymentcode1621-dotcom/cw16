"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { X, Heart, ArrowLeft, Copy, Check, CheckCircle2, Loader2, QrCode } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { siteInfo } from "@/lib/dictionary";

/* ------------------------------------------------------------------
   Any "Donate Now" button on the site calls openDonateModal().
   The single <DonateModal /> (mounted in FloatingActions) listens
   for that event and opens the form.

   While the modal is open the URL shows "#donate" (e.g. /#donate),
   and visiting any page with #donate opens the modal directly.

   Payment options:
   1. "Donate online" -> Razorpay Standard Checkout (UPI / cards /
      netbanking / wallets). Order is created on the server and the
      payment signature is verified on the server.
   2. "Pay with UPI QR" -> the original direct UPI flow (QR on
      laptop, PhonePe deep link on mobile), kept as a fallback.
------------------------------------------------------------------- */
const OPEN_EVENT = "open-donate-modal";
const DONATE_HASH = "#donate";

export function openDonateModal() {
  if (window.location.hash !== DONATE_HASH) {
    window.history.replaceState(window.history.state, "", DONATE_HASH);
  }
  window.dispatchEvent(new Event(OPEN_EVENT));
}

function clearDonateHash() {
  if (window.location.hash === DONATE_HASH) {
    window.history.replaceState(
      window.history.state,
      "",
      window.location.pathname + window.location.search
    );
  }
}

const PAYEE_NAME = "S.S. De-Addiction Centre";
const QUICK_AMOUNTS = [500, 1000, 2000, 5000];
const MAX_AMOUNT = 100000; // UPI per-transaction limit for most apps
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const RAZORPAY_SRC = "https://checkout.razorpay.com/v1/checkout.js";
// const RAZORPAY_KEY_ID = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID; // public key only, never the secret

const LABELS = {
  en: {
    title: "Donate Now",
    subtitle: "Your contribution gives dignity, treatment and hope to those in need.",
    name: "Your name",
    phone: "Mobile number",
    email: "Email address",
    emailHint: "Your receipt and certificate of appreciation will be emailed here.",
    amount: "Amount (₹)",
    payOnline: "Donate online",
    payOnlineHint: "UPI, cards, netbanking & wallets via Razorpay",
    processing: "Please wait…",
    or: "or",
    pay: "Pay with UPI QR",
    close: "Close",
    errName: "Please enter your name.",
    errPhone: "Enter a valid 10-digit mobile number.",
    errEmail: "Please enter a valid email address.",
    errAmount: "Enter an amount between ₹1 and ₹1,00,000.",
    errScript: "Could not load the payment window. Check your internet connection and try again.",
    errOrder: "Could not start the payment. Please try again or use UPI QR.",
    errCancelled: "Payment was cancelled. You can try again whenever you are ready.",
    errFailed: "Payment failed",
    errVerify: "We could not confirm this payment. If money was debited, please contact us with the payment ID.",
    successTitle: "Thank you for your donation!",
    successBody: "Your payment was received successfully. Your receipt and certificate of appreciation will be emailed to you in a few minutes.",
    sentTo: "Email",
    paymentId: "Payment ID",
    done: "Done",
    scanTitle: "Scan to pay",
    scanBody: "Open any UPI app (PhonePe, Google Pay, Paytm, BHIM) and scan this QR code.",
    payingFor: "Amount",
    upiId: "UPI ID",
    copy: "Copy",
    copied: "Copied",
    back: "Change details",
    openingTitle: "Opening PhonePe…",
    openingBody: "If PhonePe did not open, tap the button below to choose any UPI app.",
    otherApp: "Pay with another UPI app",
    bankLink: "Prefer bank transfer? View bank details",
    note: "All donors receive an official receipt by email.",
  },
  mr: {
    title: "देणगी द्या",
    subtitle: "आपली देणगी गरजू रुग्णांना सन्मान, उपचार आणि आशा देते.",
    name: "आपले नाव",
    phone: "मोबाईल नंबर",
    email: "ईमेल पत्ता",
    emailHint: "आपली पावती आणि कृतज्ञता प्रमाणपत्र या ईमेलवर पाठवले जाईल.",
    amount: "रक्कम (₹)",
    payOnline: "ऑनलाइन देणगी द्या",
    payOnlineHint: "Razorpay द्वारे UPI, कार्ड, नेटबँकिंग आणि वॉलेट",
    processing: "कृपया थांबा…",
    or: "किंवा",
    pay: "UPI QR ने पैसे द्या",
    close: "बंद करा",
    errName: "कृपया आपले नाव लिहा.",
    errPhone: "कृपया १० अंकी मोबाईल नंबर लिहा.",
    errEmail: "कृपया योग्य ईमेल पत्ता लिहा.",
    errAmount: "₹१ ते ₹१,००,००० दरम्यान रक्कम लिहा.",
    errScript: "पेमेंट विंडो उघडता आली नाही. इंटरनेट तपासा आणि पुन्हा प्रयत्न करा.",
    errOrder: "पेमेंट सुरू करता आले नाही. पुन्हा प्रयत्न करा किंवा UPI QR वापरा.",
    errCancelled: "पेमेंट रद्द झाले. आपण कधीही पुन्हा प्रयत्न करू शकता.",
    errFailed: "पेमेंट अयशस्वी झाले",
    errVerify: "हे पेमेंट निश्चित करता आले नाही. पैसे कपात झाले असल्यास कृपया पेमेंट आयडीसह आमच्याशी संपर्क साधा.",
    successTitle: "आपल्या देणगीबद्दल धन्यवाद!",
    successBody: "आपले पेमेंट यशस्वीरित्या मिळाले. आपली पावती आणि कृतज्ञता प्रमाणपत्र काही मिनिटांत आपल्या ईमेलवर पाठवले जाईल.",
    sentTo: "ईमेल",
    paymentId: "पेमेंट आयडी",
    done: "ठीक आहे",
    scanTitle: "स्कॅन करून पैसे द्या",
    scanBody: "कोणतेही UPI अ‍ॅप (PhonePe, Google Pay, Paytm, BHIM) उघडा आणि हा QR कोड स्कॅन करा.",
    payingFor: "रक्कम",
    upiId: "UPI आयडी",
    copy: "कॉपी",
    copied: "कॉपी झाले",
    back: "माहिती बदला",
    openingTitle: "PhonePe उघडत आहे…",
    openingBody: "PhonePe उघडले नाही तर खालील बटण दाबून कोणतेही UPI अ‍ॅप निवडा.",
    otherApp: "दुसऱ्या UPI अ‍ॅपने पैसे द्या",
    bankLink: "बँक ट्रान्सफर करायचे आहे? बँक तपशील पहा",
    note: "सर्व देणगीदारांना अधिकृत पावती ईमेलद्वारे दिली जाईल.",
  },
} as const;

/* ---------------- Razorpay types (minimal) ---------------- */
type RazorpaySuccess = {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
};

type RazorpayFailure = {
  error: { code?: string; description?: string; reason?: string; metadata?: { payment_id?: string } };
};

type RazorpayOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description?: string;
  order_id: string;
  prefill?: { name?: string; contact?: string; email?: string };
  notes?: Record<string, string>;
  theme?: { color?: string };
  handler: (res: RazorpaySuccess) => void;
  modal?: { ondismiss?: () => void };
};

type RazorpayInstance = {
  open: () => void;
  on: (event: "payment.failed", cb: (res: RazorpayFailure) => void) => void;
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

let razorpayScriptPromise: Promise<boolean> | null = null;

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = RAZORPAY_SRC;
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      razorpayScriptPromise = null; // allow a retry
      script.remove();
      resolve(false);
    };
    document.body.appendChild(script);
  });
  return razorpayScriptPromise;
}

function upiQuery(amount: number, name: string) {
  const params: Record<string, string> = {
    pa: siteInfo.bank.upi,
    pn: PAYEE_NAME,
    am: amount.toFixed(2),
    cu: "INR",
    tn: `Donation by ${name}`.slice(0, 50),
  };
  // encodeURIComponent (not URLSearchParams) so spaces become %20, not "+"
  return Object.entries(params)
    .map(([k, v]) => `${k}=${encodeURIComponent(v).replace(/%40/g, "@")}`)
    .join("&");
}

function isMobileDevice() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const iPadOS = /Macintosh/i.test(ua) && navigator.maxTouchPoints > 1;
  return /Android|iPhone|iPad|iPod/i.test(ua) || iPadOS;
}

type Step = "form" | "qr" | "app" | "success";

export default function DonateModal() {
  const { locale } = useLanguage();
  const L = LABELS[locale];

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("form");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [paying, setPaying] = useState(false);
  const [paymentId, setPaymentId] = useState("");

  // Listen for "open" events from any Donate button, and for #donate in the URL
  useEffect(() => {
    const onOpen = () => {
      setStep("form");
      setError("");
      setPaying(false);
      setOpen(true);
    };
    const onHash = () => {
      if (window.location.hash === DONATE_HASH) onOpen();
    };
    onHash(); // page was opened directly with /#donate
    window.addEventListener(OPEN_EVENT, onOpen);
    window.addEventListener("hashchange", onHash);
    return () => {
      window.removeEventListener(OPEN_EVENT, onOpen);
      window.removeEventListener("hashchange", onHash);
    };
  }, []);

  // Preload checkout.js when the modal opens so the Razorpay window appears instantly
  useEffect(() => {
    if (open) void loadRazorpayScript();
  }, [open]);

  // Escape to close + lock page scroll while open
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      // Don't close underneath the Razorpay window while a payment is in progress
      if (e.key === "Escape" && !paying) {
        setOpen(false);
        clearDonateHash();
      }
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, paying]);

  if (!open) return null;

  const amountNum = Number(amount);

  const closeModal = () => {
    if (paying) return;
    setOpen(false);
    clearDonateHash();
  };

  // Shared validation for both payment options. Returns true when the form is valid.
  const validate = () => {
    let msg = "";
    if (name.trim().length < 2) msg = L.errName;
    else if (!/^[6-9]\d{9}$/.test(phone)) msg = L.errPhone;
    else if (!EMAIL_RE.test(email.trim())) msg = L.errEmail;
    else if (!Number.isFinite(amountNum) || amountNum < 1 || amountNum > MAX_AMOUNT) msg = L.errAmount;
    setError(msg);
    return msg === "";
  };

  /* ---------------- Option 1: Razorpay checkout ---------------- */
  const handleRazorpay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (paying || !validate()) return;

    // if (!RAZORPAY_KEY_ID) {
    //   console.error("NEXT_PUBLIC_RAZORPAY_KEY_ID is not set");
    //   return setError(L.errOrder);
    // }

    setPaying(true);
    const donorName = name.trim();
    const donorEmail = email.trim().toLowerCase();

    try {
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setPaying(false);
        return setError(L.errScript);
      }

      // 1) Create the order on the server (amount in paise)
      const orderRes = await fetch("/api/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: Math.round(amountNum * 100), name: donorName, phone, email: donorEmail }),
      });
      const order = await orderRes.json().catch(() => null);

      if (!orderRes.ok || !order?.order_id || !order?.key_id || !order?.amount || !order?.currency) {
        setPaying(false);
        return setError(L.errOrder);
      }

      // 2) Open the Razorpay modal
      const rzp = new window.Razorpay({
        key: order.key_id,
        amount: order.amount,
        currency: order.currency,
        name: PAYEE_NAME,
        description: "Donation",
        order_id: order.order_id,
        prefill: { name: donorName, contact: `+91${phone}`, email: donorEmail },
        notes: { donor_name: donorName, donor_phone: phone, donor_email: donorEmail },
        theme: { color: "#0f766e" }, // TODO: match your Tailwind "primary" colour
        // 3) On success, verify the signature on the server
        handler: async (res) => {
          try {
            const verifyRes = await fetch("/api/verify-payment", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpay_order_id: res.razorpay_order_id,
                razorpay_payment_id: res.razorpay_payment_id,
                razorpay_signature: res.razorpay_signature,
              }),
            });
            const data = await verifyRes.json().catch(() => null);
            if (verifyRes.ok && data?.success) {
              setPaymentId(res.razorpay_payment_id);
              setStep("success");
            } else {
              setError(`${L.errVerify} (${L.paymentId}: ${res.razorpay_payment_id})`);
            }
          } catch {
            setError(`${L.errVerify} (${L.paymentId}: ${res.razorpay_payment_id})`);
          } finally {
            setPaying(false);
          }
        },
        modal: {
          ondismiss: () => {
            setPaying(false);
            setError(L.errCancelled);
          },
        },
      });

      rzp.on("payment.failed", (res) => {
        // Razorpay keeps its window open so the donor can retry; we just show the reason.
        const reason = res.error?.description;
        setError(reason ? `${L.errFailed}: ${reason}` : `${L.errFailed}.`);
      });

      rzp.open();
    } catch {
      setPaying(false);
      setError(L.errOrder);
    }
  };

  /* ---------------- Option 2: direct UPI (fallback) ---------------- */
  const handleUpi = () => {
    if (paying || !validate()) return;

    /* TODO (optional): save the donor here so your team can send receipts, e.g.
       fetch("/api/donations", { method: "POST", body: JSON.stringify({ name, phone, amount: amountNum }) });
    */

    if (isMobileDevice()) {
      setStep("app");
      // Opens PhonePe directly with amount + UPI ID filled in
      window.location.href = `phonepe://pay?${upiQuery(amountNum, name.trim())}`;
    } else {
      setStep("qr");
    }
  };

  const copyUpi = async () => {
    try {
      await navigator.clipboard.writeText(siteInfo.bank.upi);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked — ignore */
    }
  };

  const upiLink = `upi://pay?${upiQuery(amountNum || 0, name.trim())}`;

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-ink outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20";

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={closeModal}
      role="dialog"
      aria-modal="true"
      aria-label={L.title}
    >
      <div
        className="relative max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:max-w-md sm:rounded-3xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={closeModal}
          disabled={paying}
          aria-label={L.close}
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full text-ink-soft transition hover:bg-slate-100 disabled:opacity-40"
        >
          <X size={20} />
        </button>

        {/* ---------------- STEP 1: FORM ---------------- */}
        {step === "form" && (
          <form onSubmit={handleRazorpay} noValidate>
            <div className="mb-5 flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gold/15 text-gold">
                <Heart size={22} />
              </span>
              <div>
                <h2 className="font-display text-xl font-bold text-secondary">{L.title}</h2>
              </div>
            </div>
            <p className="mb-5 text-sm leading-relaxed text-ink-soft">{L.subtitle}</p>

            <label className="mb-1 block text-xs font-medium text-ink-soft">{L.name}</label>
            <input
              className={inputClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              disabled={paying}
            />

            <label className="mb-1 mt-4 block text-xs font-medium text-ink-soft">{L.phone}</label>
            <input
              className={inputClass}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="9876543210"
              disabled={paying}
            />

            <label className="mb-1 mt-4 block text-xs font-medium text-ink-soft">{L.email}</label>
            <input
              className={inputClass}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value.slice(0, 120))}
              inputMode="email"
              autoComplete="email"
              placeholder="name@example.com"
              disabled={paying}
            />
            <p className="mt-1 text-[11px] text-ink-soft">{L.emailHint}</p>

            <label className="mb-1 mt-4 block text-xs font-medium text-ink-soft">{L.amount}</label>
            <input
              className={inputClass}
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              placeholder="1000"
              disabled={paying}
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {QUICK_AMOUNTS.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setAmount(String(a))}
                  disabled={paying}
                  className={`rounded-full border px-4 py-1.5 text-sm font-medium transition ${
                    amountNum === a
                      ? "border-primary bg-primary text-white"
                      : "border-primary/25 text-primary hover:bg-primary-light"
                  }`}
                >
                  ₹{a.toLocaleString("en-IN")}
                </button>
              ))}
            </div>

            {error && (
              <p className="mt-4 text-sm font-medium text-red-600" role="alert">
                {error}
              </p>
            )}

            {/* Primary: Razorpay */}
            <button
              type="submit"
              disabled={paying}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-gold px-6 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:brightness-110 disabled:cursor-wait disabled:opacity-70"
            >
              {paying ? <Loader2 size={16} className="animate-spin" /> : <Heart size={16} />}
              {paying ? L.processing : L.payOnline}
            </button>
            <p className="mt-2 text-center text-[11px] text-ink-soft">{L.payOnlineHint}</p>

            {/* Fallback: direct UPI QR / PhonePe */}
            <div className="my-4 flex items-center gap-3 text-xs text-ink-soft">
              <span className="h-px flex-1 bg-slate-200" />
              {L.or}
              <span className="h-px flex-1 bg-slate-200" />
            </div>
            <button
              type="button"
              onClick={handleUpi}
              disabled={paying}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-primary/30 px-6 py-3 text-sm font-semibold text-primary transition hover:bg-primary-light disabled:opacity-50"
            >
              <QrCode size={16} />
              {L.pay}
            </button>

            <p className="mt-4 text-center text-xs text-ink-soft">{L.note}</p>
            <p className="mt-2 text-center text-xs">
              <Link
                href="/donation"
                onClick={() => setOpen(false)}
                className="text-primary underline-offset-2 hover:underline"
              >
                {L.bankLink}
              </Link>
            </p>
          </form>
        )}

        {/* ---------------- STEP 2: RAZORPAY SUCCESS ---------------- */}
        {step === "success" && (
          <div className="text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-green-600">
              <CheckCircle2 size={30} />
            </span>
            <h2 className="mt-4 font-display text-xl font-bold text-secondary">{L.successTitle}</h2>
            <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-ink-soft">{L.successBody}</p>

            <p className="mt-5 text-sm text-ink-soft">
              {L.payingFor}:{" "}
              <span className="font-display text-lg font-bold text-secondary">
                ₹{amountNum.toLocaleString("en-IN")}
              </span>
            </p>
            <div className="mx-auto mt-3 max-w-xs rounded-xl bg-primary-light/50 px-4 py-2.5 text-left">
              <p className="text-[11px] text-ink-soft">{L.paymentId}</p>
              <p className="truncate text-sm font-semibold text-secondary">{paymentId}</p>
              <p className="mt-2 text-[11px] text-ink-soft">{L.sentTo}</p>
              <p className="truncate text-sm font-semibold text-secondary">{email.trim().toLowerCase()}</p>
            </div>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setAmount("");
                clearDonateHash();
              }}
              className="mt-6 flex w-full items-center justify-center rounded-full bg-primary px-6 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:bg-primary-dark"
            >
              {L.done}
            </button>
          </div>
        )}

        {/* ---------------- STEP 2a: LAPTOP QR (fallback) ---------------- */}
        {step === "qr" && (
          <div className="text-center">
            <h2 className="font-display text-xl font-bold text-secondary">{L.scanTitle}</h2>
            <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-ink-soft">{L.scanBody}</p>

            <div className="mx-auto mt-5 inline-block rounded-2xl border-2 border-primary/15 bg-white p-4">
              <QRCodeSVG value={upiLink} size={220} level="M" marginSize={1} />
            </div>

            <p className="mt-4 text-sm text-ink-soft">
              {L.payingFor}:{" "}
              <span className="font-display text-lg font-bold text-secondary">
                ₹{amountNum.toLocaleString("en-IN")}
              </span>
            </p>

            <div className="mx-auto mt-3 flex max-w-xs items-center justify-between gap-2 rounded-xl bg-primary-light/50 px-4 py-2.5 text-left">
              <div className="min-w-0">
                <p className="text-[11px] text-ink-soft">{L.upiId}</p>
                <p className="truncate text-sm font-semibold text-secondary">{siteInfo.bank.upi}</p>
              </div>
              <button
                type="button"
                onClick={copyUpi}
                className="flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-primary shadow-sm"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? L.copied : L.copy}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setStep("form")}
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
            >
              <ArrowLeft size={15} />
              {L.back}
            </button>
          </div>
        )}

        {/* ---------------- STEP 2b: PHONE (PhonePe opening, fallback) ---------------- */}
        {step === "app" && (
          <div className="text-center">
            <h2 className="font-display text-xl font-bold text-secondary">{L.openingTitle}</h2>
            <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-ink-soft">{L.openingBody}</p>

            <p className="mt-5 text-sm text-ink-soft">
              {L.payingFor}:{" "}
              <span className="font-display text-lg font-bold text-secondary">
                ₹{amountNum.toLocaleString("en-IN")}
              </span>
            </p>

            <a
              href={upiLink}
              className="mt-5 flex w-full items-center justify-center rounded-full bg-primary px-6 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:bg-primary-dark"
            >
              {L.otherApp}
            </a>

            <div className="mx-auto mt-4 flex max-w-xs items-center justify-between gap-2 rounded-xl bg-primary-light/50 px-4 py-2.5 text-left">
              <div className="min-w-0">
                <p className="text-[11px] text-ink-soft">{L.upiId}</p>
                <p className="truncate text-sm font-semibold text-secondary">{siteInfo.bank.upi}</p>
              </div>
              <button
                type="button"
                onClick={copyUpi}
                className="flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-primary shadow-sm"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? L.copied : L.copy}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setStep("form")}
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
            >
              <ArrowLeft size={15} />
              {L.back}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}