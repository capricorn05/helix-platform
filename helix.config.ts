import type { HelixConfig } from "@helix/compiler";

export default {
  buildId: process.env.BUILD_ID || "dev",
  publicPath: "/",
  staticDir: "public",
  outDir: "dist",
  nodeAdapter: {
    port: 3000,
    trustProxy: true
  },
  edgeAdapter: {
    env: (env) => env,
    cache: (ctx) => ctx.caches?.default
  },
  pgo: {
    enabled: process.env.PGO === "true",
    profilePath: "helix.profile.json"
  },
  chronicle: {
    enabled: process.env.CHRONICLE === "true",
    deterministic: process.env.DETERMINISTIC === "true"
  }
} satisfies HelixConfig;
