import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  devIndicators: false,
  serverExternalPackages: ["mongoose", "pino"],
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "recharts",
      "date-fns",
      "date-fns-jalali",
      "@dnd-kit/core",
      "@dnd-kit/sortable",
      "cmdk",
      "sonner",
    ],
  },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        source: "/fonts/(.*)",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
    ];
  },
};

/**
 * next-intl v3 attaches its request-config alias under `experimental.turbo`,
 * which Next.js 15.5+ deprecated in favor of top-level `turbopack`.
 * Lift it cleanly so `next dev --turbopack` runs with zero deprecation warnings.
 */
const resolvedConfig = withNextIntl(nextConfig) as NextConfig & {
  experimental?: Record<string, unknown> & { turbo?: Record<string, unknown> };
  turbopack?: Record<string, unknown>;
};

if (resolvedConfig.experimental?.turbo) {
  resolvedConfig.turbopack = {
    ...resolvedConfig.experimental.turbo,
    ...resolvedConfig.turbopack,
  };
  delete resolvedConfig.experimental.turbo;
}

export default resolvedConfig;
