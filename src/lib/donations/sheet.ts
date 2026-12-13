/* ------------------------------------------------------------------
   Talks to the Google Apps Script web app that is attached to the
   donations Google Sheet (see google-apps-script/Code.gs).

   The script does three things for us:
   - "log":   adds a row for the donation and gives back a receipt number
   - "email": emails the PDFs from the trust's Gmail and ticks the
              "Receipt sent" / "Certificate sent" checkboxes
   - "note":  writes a short message in the row's Notes column

   Env vars (server only):
     DONATIONS_SCRIPT_URL     the web app URL ending in /exec
     DONATIONS_SCRIPT_SECRET  the same secret you saved in the script
------------------------------------------------------------------- */

export function sheetConfigured() {
  return Boolean(process.env.DONATIONS_SCRIPT_URL?.trim() && process.env.DONATIONS_SCRIPT_SECRET?.trim());
}

async function callScript<T>(action: string, payload: Record<string, unknown>): Promise<T> {
  const url = process.env.DONATIONS_SCRIPT_URL?.trim();
  const secret = process.env.DONATIONS_SCRIPT_SECRET?.trim();
  if (!url || !secret) throw new Error("DONATIONS_SCRIPT_URL / DONATIONS_SCRIPT_SECRET not set");

  const res = await fetch(url, {
    method: "POST",
    // text/plain avoids a CORS preflight on Google's side; the body is still JSON
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ secret, action, ...payload }),
    redirect: "follow", // Apps Script answers with a redirect to the result
    signal: AbortSignal.timeout(45000),
    cache: "no-store",
  });

  const text = await res.text();
  let data: ({ ok?: boolean; error?: string } & T) | null = null;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(
      `Apps Script "${action}" did not return JSON (HTTP ${res.status}). ` +
        "Check that the web app is deployed with access set to 'Anyone'. Response starts: " +
        text.slice(0, 200)
    );
  }
  if (!res.ok || !data?.ok) throw new Error(`Apps Script "${action}" failed: ${data?.error ?? `HTTP ${res.status}`}`);
  return data;
}

export type DonationRow = {
  paymentId: string;
  orderId: string;
  timestamp: number; // payment time, ms since epoch (the sheet shows it in IST)
  donorName: string;
  email: string;
  phone: string;
  amount: number; // rupees
  method: string;
  status: string;
  note?: string;
};

export type LogResult = {
  receiptNo: string;
  duplicate: boolean;
  receiptSent: boolean;
  certificateSent: boolean;
};

export function logDonation(row: DonationRow) {
  return callScript<LogResult>("log", { row });
}

export type EmailAttachment = {
  kind: "receipt" | "certificate";
  fileName: string;
  base64: string;
};

export function sendDonationEmail(args: {
  paymentId: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  attachments: EmailAttachment[];
}) {
  return callScript<{ receiptSent: boolean; certificateSent: boolean }>("email", args);
}

export function addDonationNote(paymentId: string, note: string) {
  return callScript<Record<string, never>>("note", { paymentId, note: note.slice(0, 500) });
}
