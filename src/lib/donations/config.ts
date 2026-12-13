/* ------------------------------------------------------------------
   Trust details printed on the donation receipt and certificate.
   Edit this file to change what appears on the PDFs and in the email.

   The tax details below were copied from the public documents on the
   website (public/documents/trust/12a-certificate.pdf and
   80g-certificate.pdf). PLEASE ask your CA to confirm them and the
   wording in `taxNote` before you go live with real donations.
------------------------------------------------------------------- */

export const TRUST = {
  name: "Kai. Ashwini Anand Bargale Bahuuddeshiya Sevabhavi Sanstha",
  nameMr: "कै. अश्विनी आनंद बरगाले बहुउद्देशीय सेवाभावी संस्था, लातूर",
  centre: "S.S. De-Addiction & Palliative Care Centre, Latur",
  address: "Plot No. 10 & 11, Vishal Nagar East, Near Kashivishweshwar Mandir, Latur - 413512, Maharashtra",
  phone: "8956550539 / 02382-314045",
  email: "ssdpclatur@gmail.com",
  website: "", // e.g. "www.example.org" (leave empty to hide)

  /* ---- Registration and tax details (CONFIRM WITH YOUR CA) ---- */
  regNo: "Latur/0000179/2026", // Public trust registration number
  pan: "AAQAK6260K",
  // 12A-equivalent registration (Form 106, provisional u/s 332(8))
  urn12A: "AAQAK6260KE20261",
  // 80G-equivalent approval (Form 106, provisional u/s 354(4))
  urn80G: "AAQAK6260KF20261",
  taxApprovalValidity: "TY 2026-27 to TY 2028-29",
  // Sentence printed under the tax details on the receipt.
  // TODO: confirm the exact section reference with your CA.
  taxNote:
    "Donations to this trust are eligible for tax deduction as per the provisional approval granted by the Income Tax Department (URN shown above), subject to the conditions of the Income-tax Act.",

  /* ---- Signature block ---- */
  signatoryName: "", // TODO: e.g. "Dr. Anand Bargale" (leave empty to show only the title)
  signatoryTitle: "Authorised Signatory",
  // Optional PNG/JPG of the signature, relative to the project root, e.g. "public/images/signature.png"
  signatureImage: "",

  /* ---- Images (relative to the project root) ---- */
  trustLogo: "public/images/trust_logo.jpeg",
  centreLogo: "public/images/logo-ss.jpg",

  /* ---- Certificate ---- */
  showAmountOnCertificate: true,
} as const;

/* Brand colours (same as tailwind.config.ts) */
export const COLORS = {
  primary: "#0E7490",
  secondary: "#1E3A8A",
  gold: "#C2761C",
  goldLight: "#FBF1E4",
  ink: "#0F2536",
  inkSoft: "#4B6274",
  line: "#D9E2EA",
} as const;
