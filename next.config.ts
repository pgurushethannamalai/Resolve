import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  turbopack: {
    // Tell Turbopack the workspace root is this Resolve directory
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
