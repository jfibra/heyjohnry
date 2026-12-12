import type { NextConfig } from "next";

// Images uploaded through HeyJohnry Studio are served from Supabase Storage.
const supabaseHost = (() => {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    return url ? new URL(url).hostname : null;
  } catch {
    return null;
  }
})();

const nextConfig: NextConfig = {
  experimental: {
    // Keep visited dynamic pages (HeyJohnry Studio) in the client router cache
    // for 30s, so moving back and forth between screens is instant. Server
    // actions refresh the router, so edits are never hidden by this cache.
    staleTimes: { dynamic: 30 },
  },
  images: {
    qualities: [50, 75, 90, 95],
    remotePatterns: supabaseHost
      ? [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/**" }]
      : [],
  },
};

export default nextConfig;
