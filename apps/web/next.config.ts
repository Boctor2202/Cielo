import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { slugRedirects } from "./src/content/blog-slugs";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=(self)" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  // No framing, no plugins, no <base> hijack, never plain http. Scripts: this site's own, Google Maps (the time-zone
  // map) and the map's worker; nothing from any other host, no eval, no frames, forms post to this site only. Inline
  // scripts stay allowed: Next.js writes them into every page, and refusing them would need a per-request nonce,
  // which makes every page dynamic.
  {
    key: "Content-Security-Policy",
    value: [
      "frame-ancestors 'none'",
      "object-src 'none'",
      "base-uri 'self'",
      "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: https://maps.googleapis.com https://maps.gstatic.com",
      "worker-src 'self' blob:",
      "frame-src 'none'",
      "form-action 'self'",
      "upgrade-insecure-requests",
    ].join("; "),
  },
];

const config: NextConfig = {
  transpilePackages: ["@cielo/core", "@cielo/export", "@cielo/reference-data", "@cielo/sync", "@cielo/jobs", "@cielo/cv"],
  // short links for bios and posts: one link that opens the App Store of the visitor's country
  async redirects() {
    return [
      ...["/ios", "/download", "/appstore"].map((source) => ({
        source,
        destination: "https://apps.apple.com/app/id6835045024",
        permanent: false,
      })),
      ...slugRedirects(),
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default withNextIntl(config);
