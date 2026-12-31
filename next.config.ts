import type { NextConfig } from "next";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));

// Copy figures and catalog packs into public/ before Next collects static assets.
// Cloudflare builds run `opennextjs-cloudflare build`, which invokes `next build`
// without npm lifecycle scripts.
spawnSync(process.execPath, [path.join(ROOT, "scripts/extract-assets.mjs")], {
  cwd: ROOT,
  stdio: "inherit",
});
spawnSync(process.execPath, [path.join(ROOT, "scripts/copy-catalog-assets.mjs")], {
  cwd: ROOT,
  stdio: "inherit",
});

// Sent with every response. Files served straight from public/ get the same set
// from public/_headers.
const SECURITY_HEADERS = [
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      // Next.js starts its pages with inline scripts. The development server also needs eval.
      `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join("; "),
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), browsing-topics=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["pg"],
  // Cache Components hang on the Cloudflare Workers runtime (OpenNext / workerd).
  cacheComponents: false,
  // Keep non-runtime seed material out of the server file trace when possible.
  outputFileTracingExcludes: {
    "*": [
      "./seed/reports/**",
      "./seed/backups/**",
      "./seed/**/*.md",
    ],
  },
  outputFileTracingIncludes: {
    "/api/**/*": ["./seed/catalog/**/*"],
  },
  // seed/ lives outside public/ and must never be HTTP-reachable.
  async headers() {
    return [
      { source: "/((?!api/media/).*)", headers: SECURITY_HEADERS },
      {
        source: "/seed/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
      {
        source: "/__catalog/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/seed/:path*",
        destination: "/404",
        permanent: false,
      },
      {
        source: "/__catalog/:path*",
        destination: "/404",
        permanent: false,
      },
    ];
  },
  // Figures live in public/assets after extract-assets.mjs (static). /api/media
  // remains available for explicit DB-blob fallbacks; do not rewrite /assets or
  // Vercel static CDN serving breaks.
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

import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
initOpenNextCloudflareForDev();

