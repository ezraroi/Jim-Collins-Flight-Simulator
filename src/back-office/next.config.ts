import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const root = fileURLToPath(new URL("../..", import.meta.url));

const nextConfig: NextConfig = {
  agentRules: false,
  serverExternalPackages: ["@anthropic-ai/claude-agent-sdk"],
  distDir: "../../.next-back-office",
  turbopack: {
    root,
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};

export default nextConfig;
