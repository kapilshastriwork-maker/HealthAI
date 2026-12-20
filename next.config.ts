import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep the local dev canvas clean; the HealthAI shell provides its own status UI.
  devIndicators: false,
};

export default nextConfig;
