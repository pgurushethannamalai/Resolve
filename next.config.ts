import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  turbopack: {
    // Tell Turbopack the workspace root is this Resolve directory
    root: path.resolve(__dirname),
  },
  // Allow HMR/WebSocket connections from the phone's LAN IP
  allowedDevOrigins: ['10.15.165.130'],
};

export default nextConfig;
