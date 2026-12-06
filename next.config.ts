import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  output: "export",
  experimental: {
    agentFeedback: true,
    agentUpgrade: "security",
  },
  turbopack: {
    // Paged.js's source build pulls in es5-ext, whose "es5-ext/string/#/contains" imports
    // Turbopack bundles wrongly ("s.call is not a function"); its ES module build has them inlined.
    resolveAlias: {
      pagedjs: "./node_modules/pagedjs/dist/paged.esm.js",
    },
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
