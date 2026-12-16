import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Angličtina se přestěhovala pod /aj, staré záložky musí fungovat dál.
  async redirects() {
    return ["testy", "slovicka", "prirucka", "pokrok"].map((page) => ({
      source: `/${page}`,
      destination: `/aj/${page}`,
      permanent: false,
    }));
  },
  partialPrefetching: true,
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
