# S.S. De-Addiction & Palliative Care Centre, Latur — Website

A production-ready Next.js 15 (App Router) website for **S.S. De-Addiction & Palliative Care Centre, Latur**, run by Kai. Ashwini Anand Bargale Bahuuddeshiya Sevabhavi Sanstha.

Built with Next.js 15, TypeScript, Tailwind CSS, Framer Motion and Lucide icons. Fully bilingual — every page can be viewed in **English or Marathi** using the language toggle in the navbar (top-right, or in the mobile menu). The chosen language is remembered on the visitor's device.

## Getting started

Requires Node.js 18.18+ (Node 20 LTS recommended).

```bash
npm install
npm run dev
```

Open http://localhost:3000 in your browser.

## Build for production

```bash
npm run build
npm run start
```

> Note: `next/font/google` (used for the Poppins, Inter and Noto Sans Devanagari fonts) needs an internet connection at build time to download the font files. This works automatically on Vercel and any normal internet connection — it will only fail in a fully offline/sandboxed build environment.

## Deploying to Vercel

1. Push this project to a GitHub/GitLab/Bitbucket repository.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository.
3. Vercel auto-detects Next.js — no extra configuration is required.
4. Click **Deploy**.

## Project structure

```
src/
  app/                 Next.js App Router pages (one folder per route)
    about/
    services/
    admission/
    rules/
    donation/
    contact/
    gallery/
    layout.tsx         Root layout: fonts, SEO metadata, Navbar/Footer
    page.tsx            Home page
    sitemap.ts          Auto-generated sitemap.xml
    robots.ts           Auto-generated robots.txt
    loading.tsx          Global loading state
    not-found.tsx         Custom 404 page
  components/          Reusable UI components (Navbar, Footer, Hero, etc.)
  context/
    LanguageContext.tsx  English/Marathi language toggle (localStorage-backed)
  lib/
    dictionary.ts        All site text, in English and Marathi
public/
  images/               Logos, banners and gallery photos
```

## Editing content

- **Text (English & Marathi):** everything lives in `src/lib/dictionary.ts`. Find the English (`en`) block and its matching Marathi (`mr`) block and edit both together so the two languages stay in sync.
- **Contact details, bank/UPI info:** the `siteInfo` object at the top of `src/lib/dictionary.ts`.
- **Images:** replace files inside `public/images/` (keep the same filenames, or update the references in the relevant component).
- **Colours:** edit the `primary` / `secondary` / `accent` / `gold` values in `tailwind.config.ts`.

## Before going live

- Replace the placeholder domain `https://ssdpclatur.org` in `src/app/layout.tsx`, `src/app/sitemap.ts` and `src/app/robots.ts` with your real domain once you have one.
- Swap in higher-resolution/original photos in `public/images/` if available, for the sharpest possible display.
- The contact form on the Contact page is currently front-end only (it shows a success message but does not send an email). Connect it to an email service (e.g. Resend, Formspree) or an API route before relying on it.




# Razorpay Standard Checkout for the Donate modal

Stack detected: Next.js App Router + TypeScript + Tailwind, so the backend is two Next.js route handlers (no separate server needed; works on Vercel).

## Files and where they go

| File here | Put it in your project at | New / changed |
|---|---|---|
| `app/api/create-order/route.ts` | `app/api/create-order/route.ts` (or `src/app/...` if you use `src/`) | New |
| `app/api/verify-payment/route.ts` | `app/api/verify-payment/route.ts` | New |
| `components/DonateModal.tsx` | replace your existing `DonateModal.tsx` (same path as now) | Changed |
| `.env.local.example` | copy to `.env.local` in the project root | New |

## Setup

1. Install the SDK: `npm install razorpay`
2. Copy `.env.local.example` to `.env.local` (project root). It contains:
   ```
   RAZORPAY_KEY_ID=rzp_test_...
   RAZORPAY_KEY_SECRET=...
   NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_test_...
   ```
   Check that `.gitignore` has `.env*.local` (Next.js adds it by default). Never commit this file.
3. Copy the three code files into place.
4. Restart `npm run dev` (env vars are read only at startup).
5. On Vercel: add the same three variables under Project Settings > Environment Variables and redeploy.
6. Optional: set `theme.color` in `DonateModal.tsx` to your Tailwind `primary` hex.

## What changed in DonateModal

- Main button is now **Donate online** (Razorpay: UPI, cards, netbanking, wallets). Name and mobile are prefilled in the Razorpay window.
- Flow: validate form > `POST /api/create-order` (amount in paise) > open Razorpay > on success `POST /api/verify-payment` > show a "Thank you" screen with the payment ID.
- Cancel (closing the Razorpay window) and `payment.failed` show a message in the form. Buttons are disabled while a payment is in progress.
- The old UPI QR / PhonePe flow is kept as a secondary **Pay with UPI QR** button. All English/Marathi labels are kept and new ones are added in both languages.
- The secret key is only used in the two API routes. The browser only sees `NEXT_PUBLIC_RAZORPAY_KEY_ID`.

## API behaviour

- `POST /api/create-order` `{ amount, name, phone }` > `{ order_id, amount, currency }`. 400 if amount is not an integer between 100 and 1,00,00,000 paise (₹1 to ₹1,00,000). 401 if Razorpay rejects the keys, 500 on other Razorpay errors. Donor name/phone are stored in the order's `notes`, so they appear in the Razorpay Dashboard.
- `POST /api/verify-payment` `{ razorpay_order_id, razorpay_payment_id, razorpay_signature }` > 200 `{ success: true }` only if HMAC-SHA256(order_id|payment_id, secret) matches (constant-time compare). 400 on missing fields or mismatch.

## How to test (test mode)

1. `npm run dev`, open the site, click any **Donate Now** button.
2. Enter a name, a 10-digit mobile starting 6-9, and an amount, then click **Donate online**.
3. In the Razorpay window pay with a test method, for example:
   - Card `4111 1111 1111 1111` (or `5267 3181 8797 5449`), any future expiry, any CVV, OTP if asked: any value on the test bank page.
   - UPI ID `success@razorpay` (succeeds) or `failure@razorpay` (fails).
   - Netbanking: pick any bank and click Success / Failure.
   Test card numbers change sometimes; the current list is at https://razorpay.com/docs/payments/payments/test-card-details/
4. You should see the "Thank you" screen. Check Razorpay Dashboard (Test mode) > Transactions > Payments for the payment and Orders for the order.
5. Also try: closing the Razorpay window (cancel message), a failing payment (failure message), and an empty amount (validation message).

## Before going live

- Complete KYC on Razorpay, generate **Live** keys, and put them in the production env vars (`rzp_live_...`).
- Recommended: add a Razorpay webhook (`payment.captured`) so donations are recorded even if the donor closes the browser before verification finishes. There is a TODO in `verify-payment/route.ts` where you can save the donation / send a receipt.
- Make sure payments are set to auto-capture (Dashboard > Settings > Payment capture), which is the default.
