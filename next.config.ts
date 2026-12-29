import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// Next and antd add inline scripts and styles. Allowing them by nonce instead would make every
// page dynamic, so the policy focuses on where code, data and forms may come from or go to.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = {
  "Content-Security-Policy": contentSecurityPolicy,
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  // Browsers ignore this one over plain http.
  ...(isDev ? {} : { "Strict-Transport-Security": "max-age=31536000" }),
};

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Otherwise the dev terminal prints the arguments, including passwords typed at login.
  logging: { serverFunctions: false },
  // The only image the app optimizes, so nobody can make the server resize others.
  images: { localPatterns: [{ pathname: "/medicine-logo.png", search: "" }] },
  headers: () => [
    {
      source: "/:path*",
      headers: Object.entries(securityHeaders).map(([key, value]) => ({ key, value })),
    },
  ],
  cacheComponents: true,
  partialPrefetching: true,
  // Not a page calling redirect(): it renders nothing, which fails instant validation in dev.
  redirects: () => [{ source: "/", destination: "/calendar", permanent: false }],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
