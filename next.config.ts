import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // GoDaddy's old parked page sent visitors to /lander; phones that remember it land on the home page instead.
  async redirects() {
    return [{ source: "/lander", destination: "/", permanent: false }];
  },
};

export default nextConfig;
