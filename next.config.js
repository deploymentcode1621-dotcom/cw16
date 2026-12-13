/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: __dirname,
  images: {
    remotePatterns: [],
  },

  // pdfkit (receipt + certificate PDFs) must run from node_modules, not be bundled
  serverExternalPackages: ["pdfkit"],

  // Ship the PDF fonts and logos with the verify-payment function on Vercel
  outputFileTracingIncludes: {
    "/api/verify-payment": [
      "./src/lib/donations/fonts/**/*",
      "./public/images/trust_logo.jpeg",
      "./public/images/logo-ss.jpg",
    ],
  },
};

module.exports = nextConfig;
